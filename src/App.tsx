import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TERM, initials, shortProgram, timeAgo, type Page } from './data'
import { getAccount, signOut } from './auth'
import { cloud, supabase } from './supabase'
import { loadCatalog, loadUserState, saveUserState } from './cloud'
import { StoreProvider, useStore, type State } from './store'
import { ASSISTANT_NAME, Icon, Owl, Ridge, UICtx, notifIcon, useUI, type IconName, type ToastAction, type UI } from './ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Explorer from './pages/Explorer'
import ScheduleBuilder from './pages/ScheduleBuilder'
import AddDrop from './pages/AddDrop'
import DegreeProgress from './pages/DegreeProgress'
import Watchlist from './pages/Watchlist'
import Assistant, { ChatThread } from './pages/Assistant'
import Profile from './pages/Profile'

const SESSION_KEY = 'coursewise:session'
const PAGES: Page[] = ['dashboard', 'explorer', 'schedule', 'adddrop', 'progress', 'watchlist', 'assistant', 'profile']

const nav: { id: Page; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'explorer', label: 'Course Explorer', icon: 'search' },
  { id: 'schedule', label: 'Schedule Builder', icon: 'calendar' },
  { id: 'adddrop', label: 'Add / Drop Center', icon: 'swap' },
  { id: 'progress', label: 'Degree Progress', icon: 'chart' },
  { id: 'watchlist', label: 'Watchlist', icon: 'eye' },
  { id: 'assistant', label: `Ask ${ASSISTANT_NAME}`, icon: 'sparkle' },
  { id: 'profile', label: 'Profile & Settings', icon: 'user' },
]

function readSession() {
  try { return localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY) } catch { return null }
}
function pageFromHash(): Page {
  const h = window.location.hash.replace('#/', '') as Page
  return PAGES.includes(h) ? h : 'dashboard'
}

export default function App() {
  return cloud ? <CloudApp /> : <LocalApp />
}

/** Local demo mode: accounts and data in this browser only. */
function LocalApp() {
  const [session, setSession] = useState<string | null>(() => {
    const s = readSession()
    return s && getAccount(s) ? s : null // account deleted or storage cleared: sign in again
  })
  const login = (email: string, remember: boolean) => {
    try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, email) } catch { /* ignore */ }
    setSession(email)
  }
  const logout = () => {
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
    window.history.replaceState(null, '', window.location.pathname) // next user starts on the dashboard
    setSession(null)
  }
  if (!session) return <Login onLogin={login} />
  return <StoreProvider key={session} email={session}><Shell onLogout={logout} /></StoreProvider>
}

/** Supabase mode: real accounts, shared catalog and seats, data synced across devices. */
function CloudApp() {
  const [phase, setPhase] = useState<'loading' | 'signedOut' | 'ready' | 'error'>('loading')
  const [user, setUser] = useState<{ email: string; state: State } | null>(null)
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState(false)

  const enter = useCallback(async () => {
    setPhase('loading')
    try {
      await loadCatalog()
      const { data } = await supabase!.auth.getSession()
      if (!data.session) { setUser(null); setPhase('signedOut'); return }
      const state = await loadUserState()
      setUser({ email: state.profile.email, state })
      setPhase('ready')
    } catch (e) {
      setError((e as Error).message || 'Could not reach the server.')
      setPhase('error')
    }
  }, [])

  useEffect(() => { void enter() }, [enter])

  const persist = useCallback((s: State) => {
    saveUserState(s).then(() => setSaveError(false)).catch(() => setSaveError(true))
  }, [])

  const logout = async () => {
    await signOut()
    window.history.replaceState(null, '', window.location.pathname)
    setUser(null)
    setPhase('signedOut')
  }

  if (phase === 'loading') return <div className="boot"><div className="brand-mark"><Icon name="graduation" size={26} /></div><p>Loading CourseWise…</p></div>
  if (phase === 'error') return <div className="boot"><Icon name="warning" size={30} /><h3>Can’t connect to CourseWise</h3><p>{error}</p><button className="btn btn-primary" onClick={() => void enter()}>Try again</button></div>
  if (phase === 'signedOut' || !user) return <Login onLogin={() => void enter()} />
  return <StoreProvider key={user.email} email={user.email} initial={user.state} persist={persist}>
    <Shell onLogout={() => void logout()} />
    {saveError && <div className="sync-banner"><Icon name="warning" size={14} /> Changes aren’t syncing. Check your connection; they’ll save on your next change.</div>}
  </StoreProvider>
}

function Shell({ onLogout }: { onLogout: () => void }) {
  const { state } = useStore()
  const [page, setPage] = useState<Page>(pageFromHash)
  const [param, setParam] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [toast, setToast] = useState<{ text: string; action?: ToastAction; tone: 'ok' | 'warn'; key: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const onHash = () => setPage(pageFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const notify = useCallback<UI['notify']>((text, opts) => {
    window.clearTimeout(timer.current)
    setToast({ text, action: opts?.action, tone: opts?.tone ?? 'ok', key: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), opts?.action ? 5000 : 2800)
  }, [])

  const go = useCallback<UI['go']>((p, opts) => {
    setParam(opts?.query ?? '')
    setPage(p)
    if (window.location.hash !== `#/${p}`) window.history.pushState(null, '', `#/${p}`)
    setMobileOpen(false)
    setPanelOpen(false)
    window.scrollTo({ top: 0 })
  }, [])

  const ui = useMemo<UI>(() => ({ notify, go, openNotifications: () => setPanelOpen(true), param }), [notify, go, param])

  const logout = () => { setPanelOpen(false); onLogout() }

  const { firstName, lastName } = state.profile
  const unread = state.notifications.filter(n => !n.read).length
  const watchCount = state.watchlist.length

  return <UICtx.Provider value={ui}>
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Icon name="graduation" size={24} /></div><div><b>CourseWise</b><span>AUI planning assistant</span></div></div>
        <nav>
          {nav.map(item => <button key={item.id} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined} onClick={() => go(item.id)}><Icon name={item.icon} size={19} /><span>{item.label}</span>{item.id === 'watchlist' && watchCount > 0 && <em>{watchCount}</em>}</button>)}
        </nav>
        <div className="sidebar-ridge"><button className="ask" onClick={() => go('assistant')}>Ask {ASSISTANT_NAME}, your AI assistant</button><Ridge /></div>
        <div className="student-mini"><div className="avatar">{initials(firstName, lastName)}</div><div><b>{firstName} {lastName}</b><span>{shortProgram(state.student.program)} · {state.student.year}</span></div><button aria-label="Log out" title="Log out" onClick={logout}><Icon name="logout" size={18} /></button></div>
      </aside>
      {mobileOpen && <button className="sidebar-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      <main>
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button>
          <div className="term-select"><span>Current semester</span><b>{TERM.name}</b></div>
          <div className="top-actions">
            <div className="notif-wrap">
              <button className={`icon-btn ${panelOpen ? 'on' : ''}`} onClick={() => setPanelOpen(o => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={panelOpen}><Icon name="bell" size={20} />{unread > 0 && <i>{unread > 9 ? '9+' : unread}</i>}</button>
              {panelOpen && <NotificationPanel onClose={() => setPanelOpen(false)} />}
            </div>
            <button className="profile-chip" onClick={() => go('profile')}><div className="avatar">{initials(firstName, lastName)}</div><span>{firstName}</span><Icon name="chevron" size={14} /></button>
          </div>
        </header>
        <div className="content">
          {page === 'dashboard' && <Dashboard />}
          {page === 'explorer' && <Explorer key={param} />}
          {page === 'schedule' && <ScheduleBuilder />}
          {page === 'adddrop' && <AddDrop />}
          {page === 'progress' && <DegreeProgress />}
          {page === 'watchlist' && <Watchlist />}
          {page === 'assistant' && <Assistant />}
          {page === 'profile' && <Profile key={param} />}
        </div>
      </main>
      {page !== 'assistant' && <ChatBubble />}
      {toast && <div className={`toast ${toast.tone}`} key={toast.key} role="status"><span><Icon name={toast.tone === 'warn' ? 'warning' : 'check'} size={16} /></span>{toast.text}{toast.action && <button onClick={() => { toast.action!.run(); setToast(null) }}>{toast.action.label}</button>}</div>}
    </div>
  </UICtx.Provider>
}

function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useStore()
  const { go } = useUI()
  const ref = useRef<HTMLDivElement>(null)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const wrap = ref.current?.parentElement
      if (wrap && !wrap.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const list = state.notifications.filter(n => filter === 'all' || !n.read)
  const unread = state.notifications.filter(n => !n.read).length

  return <div className="notif-panel" ref={ref} role="dialog" aria-label="Notifications">
    <div className="notif-head">
      <div><b>Notifications</b><span>{unread ? `${unread} unread` : 'All caught up'}</span></div>
      <button className="text-btn" disabled={!unread} onClick={() => dispatch({ type: 'notif/readAll' })}>Mark all read</button>
    </div>
    <div className="notif-tabs">
      {(['all', 'unread'] as const).map(f => <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : `Unread${unread ? ` (${unread})` : ''}`}</button>)}
    </div>
    <div className="notif-list">
      {list.map(n => <div key={n.id} className={`notif-item ${n.read ? '' : 'unread'}`}>
        <button className="notif-body" onClick={() => { dispatch({ type: 'notif/read', id: n.id }); if (n.link) go(n.link) }}>
          <div className={`update-icon ${notifIcon[n.kind].cls}`}><Icon name={notifIcon[n.kind].icon} /></div>
          <div><b>{n.title}</b><p>{n.body}</p><span>{timeAgo(n.at)}</span></div>
        </button>
        <div className="notif-actions">
          {!n.read && <button title="Mark as read" aria-label="Mark as read" onClick={() => dispatch({ type: 'notif/read', id: n.id })}><Icon name="check" size={14} /></button>}
          <button title="Dismiss" aria-label="Dismiss notification" onClick={() => dispatch({ type: 'notif/dismiss', id: n.id })}><Icon name="x" size={14} /></button>
        </div>
      </div>)}
      {!list.length && <div className="notif-empty"><Icon name="bell" size={28} /><b>{filter === 'unread' ? 'No unread notifications' : 'No notifications'}</b><p>Seat alerts, deadlines and registration updates appear here.</p></div>}
    </div>
    {state.notifications.length > 0 && <div className="notif-foot"><button onClick={() => dispatch({ type: 'notif/clear' })}>Clear all</button><button onClick={() => go('profile', { query: 'Notifications' })}>Notification settings</button></div>}
  </div>
}


const HINT_KEY = 'coursewise:owl-hint-seen'

/** Floating owl button + compact chat panel, available on every page except the full Assistant page. */
function ChatBubble() {
  const { state } = useStore()
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(false)

  useEffect(() => {
    let seen = true
    try { seen = localStorage.getItem(HINT_KEY) === '1' } catch { /* ignore */ }
    if (seen) return
    const t = window.setTimeout(() => setHint(true), 1500)
    return () => window.clearTimeout(t)
  }, [])
  const dismissHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, '1') } catch { /* ignore */ } }
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return <>
    {open && <div className="chat-pop" role="dialog" aria-label={`Chat with ${ASSISTANT_NAME}`}><ChatThread compact onClose={() => setOpen(false)} /></div>}
    {hint && !open && <div className="owl-hint" role="status"><button aria-label="Dismiss" onClick={dismissHint}><Icon name="x" size={13} /></button><b>Hi {state.profile.firstName}, I’m {ASSISTANT_NAME}, your AI assistant.</b><span>Ask me about your courses, schedule or study plan.</span></div>}
    <button className={`owl-fab ${open ? 'open' : ''}`} aria-label={open ? `Close chat with ${ASSISTANT_NAME}` : `Chat with ${ASSISTANT_NAME}`} aria-expanded={open} onClick={() => { setOpen(o => !o); dismissHint() }}>
      {open ? <Icon name="chevron" size={24} /> : <Owl size={44} blink />}
    </button>
  </>
}
