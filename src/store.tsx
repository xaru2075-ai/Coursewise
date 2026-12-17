import { createContext, useContext, useEffect, useReducer, useRef, type ReactNode } from 'react'
import { COURSES, DEMO_STUDENT, TERM, requirementsFor, type Page, type Pick, type StudentRecord } from './data'
import { DEMO_EMAIL, getAccount, stateKey, type NewAccount } from './auth'

export type NotifKind = 'seat' | 'deadline' | 'ai' | 'registration'
export interface Notification { id: string; kind: NotifKind; title: string; body: string; at: string; read: boolean; link?: Page }
export interface Plan { id: string; name: string; picks: Pick[]; savedAt?: string }
export interface ChatMessage { by: 'ai' | 'me'; text: string }

export interface State {
  version: number
  student: StudentRecord
  profile: { firstName: string; lastName: string; email: string; phone: string }
  prefs: { time: 'Morning' | 'Midday' | 'Afternoon'; avoid: string[]; maxConsecutive: number }
  notifSettings: { seat: boolean; deadline: boolean; ai: boolean }
  enrolled: Pick[]
  plans: Plan[]
  activePlanId: string
  currentPlanId: string
  watchlist: { code: string; alerts: boolean }[]
  notifications: Notification[]
  pending: { adds: Pick[]; drops: string[] }
  chat: ChatMessage[]
}

const VERSION = 3
export const uid = () => Math.random().toString(36).slice(2, 10)
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()

/** Seeded data for the demo account. */
export function demoState(): State {
  return {
    version: VERSION,
    student: DEMO_STUDENT,
    profile: { firstName: 'Yasmine', lastName: 'Amrani', email: DEMO_EMAIL, phone: '+212 6 12 34 56 78' },
    prefs: { time: 'Midday', avoid: ['Friday PM'], maxConsecutive: 2 },
    notifSettings: { seat: true, deadline: true, ai: false },
    enrolled: [
      { code: 'CSC 3326', sectionId: 'CSC3326-01' },
      { code: 'CSC 4301', sectionId: 'CSC4301-02' },
      { code: 'CSC 3327', sectionId: 'CSC3327-01' },
      { code: 'CSC 3318', sectionId: 'CSC3318-01' },
    ],
    plans: [
      { id: 'plan-a', name: 'Plan A', picks: [
        { code: 'CSC 3326', sectionId: 'CSC3326-01' },
        { code: 'CSC 3327', sectionId: 'CSC3327-01' },
        { code: 'CSC 3318', sectionId: 'CSC3318-01' },
      ] },
      { id: 'plan-b', name: 'Plan B', picks: [
        { code: 'CSC 3326', sectionId: 'CSC3326-02' },
        { code: 'CSC 4301', sectionId: 'CSC4301-01' },
        { code: 'CSC 3351', sectionId: 'CSC3351-01' },
      ] },
    ],
    activePlanId: 'plan-a',
    currentPlanId: 'plan-a',
    watchlist: [{ code: 'CSC 3327', alerts: true }, { code: 'CSC 4301', alerts: true }],
    notifications: [
      { id: uid(), kind: 'seat', title: 'A seat opened in CSC 4301', body: 'Artificial Intelligence · Section 02 now has 3 open seats.', at: ago(12), read: false, link: 'watchlist' },
      { id: uid(), kind: 'deadline', title: 'Add/drop closes soon', body: 'Confirm your registration changes before the deadline.', at: ago(120), read: false, link: 'adddrop' },
      { id: uid(), kind: 'ai', title: 'New AI recommendation', body: 'A balanced 15-credit plan is ready to review.', at: ago(60 * 26), read: false, link: 'assistant' },
    ],
    pending: { adds: [], drops: [] },
    chat: [],
  }
}

/** A brand-new student: no registration, one empty plan, a welcome notification. */
export function newUserState(acc: NewAccount): State {
  return {
    version: VERSION,
    student: {
      id: acc.studentId, program: acc.program, year: acc.year, catalog: `${new Date().getFullYear()} catalog`,
      standing: null, advisor: null, gpa: null, completedCredits: acc.completedCredits, goal: null, requirements: requirementsFor(acc.program),
    },
    profile: { firstName: acc.firstName, lastName: acc.lastName, email: acc.email, phone: '' },
    prefs: { time: 'Midday', avoid: [], maxConsecutive: 2 },
    notifSettings: { seat: true, deadline: true, ai: true },
    enrolled: [],
    plans: [{ id: 'plan-a', name: 'Plan A', picks: [] }],
    activePlanId: 'plan-a',
    currentPlanId: 'plan-a',
    watchlist: [],
    notifications: [
      { id: uid(), kind: 'ai', title: `Welcome to CourseWise, ${acc.firstName}!`, body: 'Start by adding courses to Plan A in the Schedule Builder.', at: new Date().toISOString(), read: false, link: 'schedule' },
      { id: uid(), kind: 'deadline', title: `${TERM.name} add/drop deadline`, body: `Registration changes close on ${TERM.addDropDeadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`, at: new Date().toISOString(), read: false, link: 'adddrop' },
    ],
    pending: { adds: [], drops: [] },
    chat: [],
  }
}

export function freshStateFor(email: string): State {
  if (email === DEMO_EMAIL) return demoState()
  const acc = getAccount(email)
  return acc ? newUserState(acc) : demoState()
}

function load(email: string): State {
  try {
    const raw = localStorage.getItem(stateKey(email))
    if (raw) {
      const s = JSON.parse(raw) as State
      const codes = new Set(COURSES.map(c => c.code))
      if (s.version === VERSION && s.plans?.length && s.student && s.enrolled.every(p => codes.has(p.code))) return s
    }
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return freshStateFor(email)
}

export type Action =
  | { type: 'profile'; profile: State['profile'] }
  | { type: 'prefs'; prefs: State['prefs'] }
  | { type: 'notifSettings'; settings: State['notifSettings'] }
  | { type: 'plan/select'; id: string }
  | { type: 'plan/create'; name: string; picks?: Pick[] }
  | { type: 'plan/rename'; id: string; name: string }
  | { type: 'plan/delete'; id: string }
  | { type: 'plan/setCurrent'; id: string }
  | { type: 'plan/save'; id: string }
  | { type: 'plan/add'; id: string; pick: Pick }
  | { type: 'plan/remove'; id: string; code: string }
  | { type: 'plan/setPicks'; id: string; picks: Pick[] }
  | { type: 'watch/toggle'; code: string }
  | { type: 'watch/alerts'; code: string; on: boolean }
  | { type: 'notif/add'; n: Omit<Notification, 'id' | 'at' | 'read'> }
  | { type: 'notif/read'; id: string }
  | { type: 'notif/readAll' }
  | { type: 'notif/dismiss'; id: string }
  | { type: 'notif/clear' }
  | { type: 'pending/set'; pending: State['pending'] }
  | { type: 'pending/toggleDrop'; code: string }
  | { type: 'pending/add'; pick: Pick }
  | { type: 'pending/removeAdd'; code: string }
  | { type: 'registration/confirm' }
  | { type: 'chat/push'; messages: ChatMessage[] }
  | { type: 'chat/clear' }
  | { type: 'reset'; state: State }
  | { type: 'registration/set'; enrolled: Pick[] }
  | { type: 'catalog/refreshed' }

const mapPlan = (s: State, id: string, f: (p: Plan) => Plan): State => ({ ...s, plans: s.plans.map(p => (p.id === id ? f(p) : p)) })

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'profile': return { ...s, profile: a.profile }
    case 'prefs': return { ...s, prefs: a.prefs }
    case 'notifSettings': return { ...s, notifSettings: a.settings }
    case 'plan/select': return { ...s, activePlanId: a.id }
    case 'plan/create': {
      const plan: Plan = { id: uid(), name: a.name, picks: a.picks ?? [] }
      return { ...s, plans: [...s.plans, plan], activePlanId: plan.id }
    }
    case 'plan/rename': return mapPlan(s, a.id, p => ({ ...p, name: a.name }))
    case 'plan/delete': {
      if (s.plans.length <= 1) return s
      const plans = s.plans.filter(p => p.id !== a.id)
      return {
        ...s, plans,
        activePlanId: s.activePlanId === a.id ? plans[0].id : s.activePlanId,
        currentPlanId: s.currentPlanId === a.id ? plans[0].id : s.currentPlanId,
      }
    }
    case 'plan/setCurrent': return { ...s, currentPlanId: a.id }
    case 'plan/save': return mapPlan(s, a.id, p => ({ ...p, savedAt: new Date().toISOString() }))
    case 'plan/add': return mapPlan(s, a.id, p => ({ ...p, picks: [...p.picks.filter(x => x.code !== a.pick.code), a.pick] }))
    case 'plan/remove': return mapPlan(s, a.id, p => ({ ...p, picks: p.picks.filter(x => x.code !== a.code) }))
    case 'plan/setPicks': return mapPlan(s, a.id, p => ({ ...p, picks: a.picks }))
    case 'watch/toggle': return s.watchlist.some(w => w.code === a.code)
      ? { ...s, watchlist: s.watchlist.filter(w => w.code !== a.code) }
      : { ...s, watchlist: [...s.watchlist, { code: a.code, alerts: s.notifSettings.seat }] }
    case 'watch/alerts': return { ...s, watchlist: s.watchlist.map(w => (w.code === a.code ? { ...w, alerts: a.on } : w)) }
    case 'notif/add': {
      const allowed = a.n.kind === 'registration' || s.notifSettings[a.n.kind]
      if (!allowed) return s
      return { ...s, notifications: [{ ...a.n, id: uid(), at: new Date().toISOString(), read: false }, ...s.notifications].slice(0, 50) }
    }
    case 'notif/read': return { ...s, notifications: s.notifications.map(n => (n.id === a.id ? { ...n, read: true } : n)) }
    case 'notif/readAll': return { ...s, notifications: s.notifications.map(n => ({ ...n, read: true })) }
    case 'notif/dismiss': return { ...s, notifications: s.notifications.filter(n => n.id !== a.id) }
    case 'notif/clear': return { ...s, notifications: [] }
    case 'pending/set': return { ...s, pending: a.pending }
    case 'pending/toggleDrop': {
      const drops = s.pending.drops.includes(a.code) ? s.pending.drops.filter(c => c !== a.code) : [...s.pending.drops, a.code]
      return { ...s, pending: { ...s.pending, drops } }
    }
    case 'pending/add': return { ...s, pending: { ...s.pending, adds: [...s.pending.adds.filter(p => p.code !== a.pick.code), a.pick] } }
    case 'pending/removeAdd': return { ...s, pending: { ...s.pending, adds: s.pending.adds.filter(p => p.code !== a.code) } }
    case 'registration/confirm': {
      const { adds, drops } = s.pending
      const changed = new Set([...drops, ...adds.map(p => p.code)])
      const enrolled = [...s.enrolled.filter(p => !changed.has(p.code)), ...adds]
      const enrolledCodes = new Set(s.enrolled.map(p => p.code))
      const added = adds.filter(p => !enrolledCodes.has(p.code)).length
      const switched = adds.length - added
      const dropped = drops.filter(d => !adds.some(x => x.code === d)).length
      const parts = [added && `${added} added`, dropped && `${dropped} dropped`, switched && `${switched} section change${switched > 1 ? 's' : ''}`].filter(Boolean).join(', ')
      const n: Notification = { id: uid(), kind: 'registration', title: 'Registration updated', body: `Your official schedule changed: ${parts}.`, at: new Date().toISOString(), read: false, link: 'adddrop' }
      return { ...s, enrolled, pending: { adds: [], drops: [] }, notifications: [n, ...s.notifications] }
    }
    case 'chat/push': return { ...s, chat: [...s.chat, ...a.messages].slice(-60) }
    case 'chat/clear': return { ...s, chat: [] }
    case 'reset': return a.state
    case 'registration/set': return { ...s, enrolled: a.enrolled }
    case 'catalog/refreshed': return { ...s }
  }
}

const Ctx = createContext<{ state: State; dispatch: (a: Action) => void } | null>(null)

/** One store per signed-in student; mount with key={email} so switching users reloads their data.
 *  Local mode persists to localStorage. Cloud mode passes `initial` (loaded from Supabase) and `persist`. */
export function StoreProvider({ email, initial, persist, children }: { email: string; initial?: State; persist?: (s: State) => void; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, email, e => initial ?? load(e))
  const first = useRef(true)
  useEffect(() => {
    if (persist) {
      if (first.current) { first.current = false; return } // nothing changed yet
      const t = window.setTimeout(() => persist(state), 800) // debounce network writes
      return () => window.clearTimeout(t)
    }
    try { localStorage.setItem(stateKey(email), JSON.stringify(state)) } catch { /* quota or private mode */ }
  }, [email, state, persist])
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore must be used inside StoreProvider')
  return c
}

export const activePlan = (s: State) => s.plans.find(p => p.id === s.activePlanId) ?? s.plans[0]
