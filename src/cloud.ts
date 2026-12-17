// Supabase data access: catalog, the signed-in student's record, synced app state, registration.
import { supabase } from './supabase'
import { setCatalog, type Course, type Pick, type Requirement, type StudentRecord } from './data'
import { DEMO_EMAIL } from './auth'
import { demoState, newUserState, type State } from './store'

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

interface SectionRow { id: string; course_code: string; number: string; instructor: string; days: number[]; start_min: number; end_min: number; room: string; seats: number; capacity: number }
interface CourseRow { code: string; name: string; dept: string; credits: number; prereq: string; eligible: boolean; color: string; description: string }

/** Loads the current term and its catalog into data.ts (COURSES / TERM). */
export async function loadCatalog() {
  const { data: term, error: e1 } = await db().from('terms').select('*').eq('is_current', true).maybeSingle()
  if (e1) throw e1
  if (!term) throw new Error('No current term is configured in the database.')
  const [{ data: courses, error: e2 }, { data: sections, error: e3 }] = await Promise.all([
    db().from('courses').select('*').order('code'),
    db().from('sections').select('*').eq('term_id', term.id).order('id'),
  ])
  if (e2) throw e2
  if (e3) throw e3
  const list: Course[] = (courses as CourseRow[]).map(c => ({
    ...c,
    sections: (sections as SectionRow[]).filter(s => s.course_code === c.code).map(s => ({
      id: s.id, number: s.number, instructor: s.instructor, seats: s.seats, capacity: s.capacity,
      meeting: { days: s.days, start: s.start_min, end: s.end_min, room: s.room },
    })),
  })).filter(c => c.sections.length)
  setCatalog(list, {
    name: term.name, addDropDeadline: new Date(term.add_drop_deadline), maxCredits: term.max_credits, minCredits: term.min_credits,
  })
}

interface ProfileRow { id: string; email: string; first_name: string; last_name: string; phone: string; student_id: string; program: string; year: string; completed_credits: number; gpa: number | string | null; standing: string | null; advisor: string | null; goal: string | null; catalog: string; requirements: Requirement[] | null }

function toStudent(p: ProfileRow, fallback: StudentRecord): StudentRecord {
  return {
    id: p.student_id, program: p.program, year: p.year, catalog: p.catalog, standing: p.standing, advisor: p.advisor,
    gpa: p.gpa == null ? null : Number(p.gpa), completedCredits: p.completed_credits, goal: p.goal,
    requirements: p.requirements ?? fallback.requirements,
  }
}

/** Builds the app state for the signed-in user from their profile, enrollments and saved state. */
export async function loadUserState(): Promise<State> {
  const { data: auth } = await db().auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('Not signed in')
  const [{ data: profile, error: e1 }, { data: saved, error: e2 }, { data: enr, error: e3 }] = await Promise.all([
    db().from('profiles').select('*').eq('id', uid).single(),
    db().from('user_state').select('data').eq('user_id', uid).maybeSingle(),
    db().from('enrollments').select('course_code, section_id').eq('user_id', uid),
  ])
  if (e1) throw e1
  if (e2) throw e2
  if (e3) throw e3
  const p = profile as ProfileRow
  const base = baseStateFor(p)
  const stored = (saved?.data ?? {}) as Partial<State>
  const hasStored = Array.isArray(stored.plans) && stored.plans.length > 0
  return {
    ...base,
    ...(hasStored ? stored : {}),
    version: base.version,
    student: toStudent(p, base.student),
    profile: { firstName: p.first_name, lastName: p.last_name, email: p.email, phone: p.phone },
    enrolled: (enr ?? []).map(e => ({ code: e.course_code, sectionId: e.section_id })),
  }
}

function baseStateFor(p: ProfileRow): State {
  if (p.email === DEMO_EMAIL) return demoState()
  return newUserState({ email: p.email, firstName: p.first_name, lastName: p.last_name, studentId: p.student_id, program: p.program, year: p.year, completedCredits: p.completed_credits })
}

/** Fresh plans/notifications for "Reset data", keeping the official record and registration. */
export function resetStateFrom(current: State): State {
  const base = current.profile.email === DEMO_EMAIL ? demoState() : newUserState({
    email: current.profile.email, firstName: current.profile.firstName, lastName: current.profile.lastName,
    studentId: current.student.id, program: current.student.program, year: current.student.year, completedCredits: current.student.completedCredits,
  })
  return { ...base, student: current.student, profile: current.profile, enrolled: current.enrolled }
}

/** Saves plans, watchlist, notifications, preferences and chat. Record and registration live in their own tables. */
export async function saveUserState(s: State) {
  const { data: auth } = await db().auth.getSession()
  const uid = auth.session?.user.id
  if (!uid) return
  const data: Partial<State> = { ...s }
  delete data.student
  delete data.enrolled
  const { error } = await db().from('user_state').upsert({ user_id: uid, data, updated_at: new Date().toISOString() })
  if (error) throw error
}

export async function saveProfileDetails(firstName: string, lastName: string, phone: string) {
  const { data: auth } = await db().auth.getSession()
  const uid = auth.session?.user.id
  if (!uid) throw new Error('Not signed in')
  const { error } = await db().from('profiles').update({ first_name: firstName, last_name: lastName, phone }).eq('id', uid)
  if (error) throw error
}

/** Server-validated add/drop (deadline, seats, prerequisites, credit limit, conflicts). Returns the new registration. */
export async function confirmRegistration(adds: Pick[], drops: string[]): Promise<Pick[]> {
  const { data, error } = await db().rpc('confirm_registration', { p_adds: adds, p_drops: drops })
  if (error) throw new Error(error.message)
  return (data as { course_code: string; section_id: string }[]).map(e => ({ code: e.course_code, sectionId: e.section_id }))
}
