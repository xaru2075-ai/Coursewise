-- Demo account for evaluators: y.amrani@aui.ma / coursewise (sample data only).
do $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'y.amrani@aui.ma',
    extensions.crypt('coursewise', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    '{"first_name":"Yasmine","last_name":"Amrani","student_id":"AUI-2024-1847","program":"B.S. Computer Science","year":"Junior","completed_credits":87}',
    now(), now(), '', '', '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', 'y.amrani@aui.ma', 'email_verified', true),
    'email', now(), now(), now());

  update public.profiles set
    phone = '+212 6 12 34 56 78', gpa = 3.62, standing = 'Good standing', advisor = 'Dr. Hicham Berrada',
    goal = 'AI concentration', catalog = '2024 catalog',
    requirements = '[{"name":"Computer Science Core","done":36,"total":42,"color":"#1F4D3A"},{"name":"Mathematics & Science","done":24,"total":24,"color":"#2F6B57"},{"name":"General Education","done":21,"total":36,"color":"#B7791F"},{"name":"Major Electives","done":6,"total":18,"color":"#B5432F"}]'
  where id = uid;

  -- Existing registration; seat counts in the seed already account for these students.
  insert into public.enrollments (user_id, course_code, section_id) values
    (uid, 'CSC 3326', 'CSC3326-01'), (uid, 'CSC 4301', 'CSC4301-02'),
    (uid, 'CSC 3327', 'CSC3327-01'), (uid, 'CSC 3318', 'CSC3318-01');
end $$;
