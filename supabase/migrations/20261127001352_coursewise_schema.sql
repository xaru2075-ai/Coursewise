-- CourseWise schema: catalog, student records, row-level security and server-side registration.
-- Current equivalent of the applied migrations coursewise_schema, registration_checks_eligibility,
-- api_grants, registration_reentrant and harden_and_index (project cbcepfllkcshvgdexuzr).

-- Catalog -----------------------------------------------------------------
create table public.terms (
  id text primary key,
  name text not null,
  add_drop_deadline timestamptz not null,
  min_credits int not null default 12,
  max_credits int not null default 18,
  is_current boolean not null default false
);
create unique index terms_one_current on public.terms (is_current) where is_current;

create table public.courses (
  code text primary key,
  name text not null,
  dept text not null,
  credits int not null check (credits between 0 and 6),
  prereq text not null default 'None',
  eligible boolean not null default true,
  color text not null default '#7267e8',
  description text not null default ''
);

create table public.sections (
  id text primary key,
  course_code text not null references public.courses(code) on delete cascade,
  term_id text not null references public.terms(id) on delete cascade,
  number text not null,
  instructor text not null,
  days int[] not null,
  start_min int not null,
  end_min int not null,
  room text not null,
  seats int not null check (seats >= 0),
  capacity int not null check (capacity > 0),
  check (seats <= capacity),
  check (start_min < end_min)
);
create index sections_course_code_idx on public.sections (course_code);
create index sections_term_id_idx on public.sections (term_id);

-- Students ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  first_name text not null,
  last_name text not null,
  phone text not null default '',
  student_id text not null unique,
  program text not null,
  year text not null,
  completed_credits int not null default 0 check (completed_credits between 0 and 200),
  gpa numeric(3,2),
  standing text,
  advisor text,
  goal text,
  catalog text not null,
  requirements jsonb,
  created_at timestamptz not null default now()
);

-- Plans, watchlist, notifications, preferences, chat (app-managed JSON)
create table public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Official registration (written only through confirm_registration)
create table public.enrollments (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_code text not null references public.courses(code),
  section_id text not null references public.sections(id),
  created_at timestamptz not null default now(),
  primary key (user_id, course_code)
);
create index enrollments_section_id_idx on public.enrollments (section_id);
create index enrollments_course_code_idx on public.enrollments (course_code);

-- Row level security ----------------------------------------------------------
alter table public.terms enable row level security;
alter table public.courses enable row level security;
alter table public.sections enable row level security;
alter table public.profiles enable row level security;
alter table public.user_state enable row level security;
alter table public.enrollments enable row level security;

create policy "catalog readable" on public.terms for select to anon, authenticated using (true);
create policy "catalog readable" on public.courses for select to anon, authenticated using (true);
create policy "catalog readable" on public.sections for select to anon, authenticated using (true);

create policy "own profile read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own state read" on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own state insert" on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own state update" on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own enrollments read" on public.enrollments for select to authenticated using ((select auth.uid()) = user_id);

-- API grants (new Supabase projects do not grant these automatically)
grant usage on schema public to anon, authenticated;
grant select on public.terms, public.courses, public.sections to anon, authenticated;
grant select on public.profiles, public.enrollments, public.user_state to authenticated;
grant insert, update on public.user_state to authenticated;
-- Students may edit only their contact details; academic record fields are set by the university.
revoke update on public.profiles from anon, authenticated;
grant update (first_name, last_name, phone) on public.profiles to authenticated;

-- New account -> profile + empty state ---------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if lower(new.email) not like '%@aui.ma' then
    raise exception 'Only @aui.ma email addresses can register';
  end if;
  insert into public.profiles (id, email, first_name, last_name, student_id, program, year, completed_credits, catalog)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(meta->>'first_name'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(trim(meta->>'last_name'), ''), ''),
    upper(coalesce(nullif(trim(meta->>'student_id'), ''), left(new.id::text, 8))),
    coalesce(meta->>'program', 'B.S. Computer Science'),
    coalesce(meta->>'year', 'Freshman'),
    least(greatest(coalesce((meta->>'completed_credits')::int, 0), 0), 200),
    extract(year from now())::int || ' catalog'
  );
  insert into public.user_state (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic add/drop: re-checks deadline, prerequisites, seats, credit limit and time conflicts, then updates seats.
create or replace function public.confirm_registration(p_adds jsonb, p_drops text[])
returns setof public.enrollments
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.terms;
  add_rec record;
  total_credits int;
  clash text;
  bad text;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into t from public.terms where is_current;
  if t.id is null then raise exception 'No current term configured'; end if;
  if now() > t.add_drop_deadline then raise exception 'The add/drop period has ended'; end if;
  if jsonb_typeof(coalesce(p_adds, '[]'::jsonb)) <> 'array' then raise exception 'Invalid adds'; end if;

  -- Re-entrant within one transaction
  drop table if exists pg_temp._adds;
  drop table if exists pg_temp._result;
  create temp table _adds on commit drop as
    select a->>'code' as course_code, a->>'sectionId' as section_id
    from jsonb_array_elements(coalesce(p_adds, '[]'::jsonb)) a;

  if exists (select 1 from _adds a left join public.sections s on s.id = a.section_id and s.course_code = a.course_code and s.term_id = t.id where s.id is null) then
    raise exception 'Unknown course section';
  end if;
  if exists (select course_code from _adds group by course_code having count(*) > 1) then
    raise exception 'A course can only be added once';
  end if;
  select a.course_code into bad from _adds a join public.courses c on c.code = a.course_code
   where not c.eligible and not exists (select 1 from public.enrollments e where e.user_id = uid and e.course_code = a.course_code)
   limit 1;
  if bad is not null then raise exception 'Prerequisite not met for %', bad; end if;

  -- Lock every section whose seat count may change.
  perform 1 from public.sections
   where id in (select section_id from _adds)
      or id in (select section_id from public.enrollments where user_id = uid)
   for update;

  -- Seats: a new section needs a free seat (keeping your current section never does).
  for add_rec in
    select a.course_code, a.section_id, s.seats from _adds a join public.sections s on s.id = a.section_id
  loop
    if add_rec.seats <= 0 and not exists (select 1 from public.enrollments e where e.user_id = uid and e.section_id = add_rec.section_id) then
      raise exception '% section is full', add_rec.course_code;
    end if;
  end loop;

  -- Resulting registration
  create temp table _result on commit drop as
    select e.course_code, e.section_id from public.enrollments e
     where e.user_id = uid
       and e.course_code <> all (coalesce(p_drops, '{}'))
       and e.course_code not in (select course_code from _adds)
    union all
    select course_code, section_id from _adds;

  select coalesce(sum(c.credits), 0) into total_credits from _result r join public.courses c on c.code = r.course_code;
  if total_credits > t.max_credits then
    raise exception 'Over the % credit limit (% credits)', t.max_credits, total_credits;
  end if;

  select r1.course_code || ' and ' || r2.course_code into clash
    from _result r1 join public.sections s1 on s1.id = r1.section_id,
         _result r2 join public.sections s2 on s2.id = r2.section_id
   where r1.course_code < r2.course_code
     and s1.days && s2.days and s1.start_min < s2.end_min and s2.start_min < s1.end_min
   limit 1;
  if clash is not null then raise exception 'Schedule conflict: %', clash; end if;

  -- Release seats of enrollments being replaced or dropped
  update public.sections s set seats = s.seats + 1
    from public.enrollments e
   where e.user_id = uid and s.id = e.section_id
     and not exists (select 1 from _result r where r.course_code = e.course_code and r.section_id = e.section_id);
  delete from public.enrollments e
   where e.user_id = uid
     and not exists (select 1 from _result r where r.course_code = e.course_code and r.section_id = e.section_id);

  -- Take seats for new enrollments
  update public.sections s set seats = s.seats - 1
    from _result r
   where s.id = r.section_id
     and not exists (select 1 from public.enrollments e where e.user_id = uid and e.section_id = r.section_id);
  insert into public.enrollments (user_id, course_code, section_id)
    select uid, r.course_code, r.section_id from _result r
    on conflict (user_id, course_code) do nothing;

  return query select * from public.enrollments where user_id = uid;
end;
$$;

-- Account deletion: frees seats, then removes the auth user (cascades to all user data).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.sections s set seats = s.seats + 1
    from public.enrollments e where e.user_id = uid and s.id = e.section_id;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.confirm_registration(jsonb, text[]) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.confirm_registration(jsonb, text[]) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
