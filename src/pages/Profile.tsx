import { useState } from 'react'
import { initials } from '../data'
import { changePassword, deleteAccount, updateAccountName } from '../auth'
import { freshStateFor, useStore, type State } from '../store'
import { cloud } from '../supabase'
import { resetStateFrom, saveProfileDetails } from '../cloud'
import { Button, Modal, PageHead, useUI } from '../ui'

const TABS = ['Profile', 'Schedule preferences', 'Notifications'] as const
type Tab = typeof TABS[number]
const AVOID = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday PM']
const NOTIF: { key: keyof State['notifSettings']; label: string; help: string }[] = [
  { key: 'seat', label: 'Watchlist seat alerts', help: 'Get notified immediately when a seat opens.' },
  { key: 'deadline', label: 'Registration deadline reminders', help: 'Receive reminders before important dates.' },
  { key: 'ai', label: 'AI planning recommendations', help: 'Weekly personalized course and schedule tips.' },
]

export default function Profile() {
  const { state, dispatch } = useStore()
  const { notify, param } = useUI()
  const [tab, setTab] = useState<Tab>((TABS as readonly string[]).includes(param) ? (param as Tab) : 'Profile')
  const [form, setForm] = useState(state.profile)
  const [prefs, setPrefs] = useState(state.prefs)
  const [toggles, setToggles] = useState(state.notifSettings)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [resetting, setResetting] = useState(false)

  const profileDirty = JSON.stringify(form) !== JSON.stringify(state.profile)
  const prefsDirty = JSON.stringify(prefs) !== JSON.stringify(state.prefs)
  const notifDirty = JSON.stringify(toggles) !== JSON.stringify(state.notifSettings)

  const saveProfile = async () => {
    const e: Record<string, string> = {}
    if (!form.firstName.trim()) e.firstName = 'First name is required'
    if (!form.lastName.trim()) e.lastName = 'Last name is required'
    if (form.phone && !/^\+?[\d\s()-]{8,20}$/.test(form.phone)) e.phone = 'Enter a valid phone number'
    setErrors(e)
    if (Object.keys(e).length) return
    const clean = { ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() }
    if (cloud) {
      try { await saveProfileDetails(clean.firstName, clean.lastName, clean.phone) }
      catch (err) { return notify(`Couldn’t save: ${(err as Error).message}`, { tone: 'warn' }) }
    } else updateAccountName(clean.email, clean.firstName, clean.lastName)
    setForm(clean)
    dispatch({ type: 'profile', profile: clean })
    notify('Profile changes saved')
  }

  const { firstName, lastName, email } = state.profile
  return <><PageHead eyebrow="ACCOUNT" title="Profile & settings" description="Manage your information, planning preferences, and alerts." />
    <div className="settings-tabs" role="tablist">{TABS.map(t => <button role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)} key={t}>{t}</button>)}</div>
    {tab === 'Profile' && <div className="settings-grid"><div className="card profile-overview"><div className="big-avatar">{initials(firstName, lastName)}</div><h2>{firstName} {lastName}</h2><p>{email}</p><span>STUDENT ID · {state.student.id}</span><div className="profile-facts"><div><span>Program</span><b>{state.student.program}</b></div><div><span>Year</span><b>{state.student.year} · {state.student.completedCredits} credits completed</b></div><div><span>Academic standing</span><b className={state.student.standing ? 'good' : ''}>{state.student.standing ?? 'Available after your first term'}</b></div><div><span>Advisor</span><b>{state.student.advisor ?? 'Not assigned yet'}</b></div></div></div>
      <div className="card details-form"><div className="card-head"><div><h3>Personal information</h3><p>Synced with your university account</p></div></div>
        <div className="form-grid">
          <label>First name<input value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} aria-invalid={!!errors.firstName} />{errors.firstName && <em className="field-error">{errors.firstName}</em>}</label>
          <label>Last name<input value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} aria-invalid={!!errors.lastName} />{errors.lastName && <em className="field-error">{errors.lastName}</em>}</label>
          <label>University email<input value={form.email} disabled /></label>
          <label>Phone number<input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} aria-invalid={!!errors.phone} />{errors.phone && <em className="field-error">{errors.phone}</em>}</label>
        </div>
        <div className="form-buttons"><Button disabled={!profileDirty} onClick={() => void saveProfile()}>Save changes</Button>{profileDirty && <Button variant="ghost" onClick={() => { setForm(state.profile); setErrors({}) }}>Cancel</Button>}</div>
      </div><Security email={email} /></div>}
    {tab === 'Schedule preferences' && <div className="card preference-card"><div className="card-head"><div><h3>Scheduling preferences</h3><p>CourseWise uses these to recommend better plans.</p></div></div>
      <div className="preference-row"><div><b>Preferred class time</b><p>When do you learn best?</p></div><div className="choice-pills" role="radiogroup">{(['Morning', 'Midday', 'Afternoon'] as const).map(t => <button key={t} role="radio" aria-checked={prefs.time === t} className={prefs.time === t ? 'active' : ''} onClick={() => setPrefs({ ...prefs, time: t })}>{t}</button>)}</div></div>
      <div className="preference-row"><div><b>Avoid class on</b><p>Mark times you prefer to keep open.</p></div><div className="choice-pills">{AVOID.map(d => { const on = prefs.avoid.includes(d); return <button key={d} aria-pressed={on} className={on ? 'active' : ''} onClick={() => setPrefs({ ...prefs, avoid: on ? prefs.avoid.filter(x => x !== d) : [...prefs.avoid, d] })}>{d}</button> })}</div></div>
      <div className="preference-row"><div><b>Maximum consecutive classes</b><p>We’ll include breaks where possible.</p></div><select value={prefs.maxConsecutive} onChange={e => setPrefs({ ...prefs, maxConsecutive: Number(e.target.value) })}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option><option value={4}>4</option></select></div>
      <div className="form-buttons pad"><Button disabled={!prefsDirty} onClick={() => { dispatch({ type: 'prefs', prefs }); notify('Schedule preferences updated') }}>Save preferences</Button>{prefsDirty && <Button variant="ghost" onClick={() => setPrefs(state.prefs)}>Cancel</Button>}</div></div>}
    {tab === 'Notifications' && <><div className="card preference-card"><div className="card-head"><div><h3>Notification settings</h3><p>Choose how CourseWise keeps you informed.</p></div></div>
      {NOTIF.map(n => <div className="preference-row" key={n.key}><div><b>{n.label}</b><p>{n.help}</p></div><label className="alert-toggle solo"><input type="checkbox" aria-label={n.label} checked={toggles[n.key]} onChange={() => setToggles({ ...toggles, [n.key]: !toggles[n.key] })} /><i /></label></div>)}
      <div className="form-buttons pad"><Button disabled={!notifDirty} onClick={() => { dispatch({ type: 'notifSettings', settings: toggles }); notify('Notification settings saved') }}>Save settings</Button>{notifDirty && <Button variant="ghost" onClick={() => setToggles(state.notifSettings)}>Cancel</Button>}</div></div>
      <div className="card preference-card danger-zone"><div className="preference-row"><div><b>Reset app data</b><p>Restore your plans, watchlist, registration and notifications to how they were when your account was created.</p></div><Button variant="secondary" onClick={() => setResetting(true)}>Reset data</Button></div></div></>}
    {resetting && <Modal title="Reset all app data?" icon="warning" onClose={() => setResetting(false)}><p className="modal-copy">Your plans, watchlist, registration changes, chat and notifications on this device will return to their defaults. This can’t be undone.</p><div className="modal-actions"><Button variant="ghost" onClick={() => setResetting(false)}>Cancel</Button><Button variant="danger" onClick={() => { const fresh = cloud ? resetStateFrom(state) : freshStateFor(state.profile.email); dispatch({ type: 'reset', state: fresh }); setForm(fresh.profile); setPrefs(fresh.prefs); setToggles(fresh.notifSettings); setResetting(false); notify('App data reset') }}>Reset data</Button></div></Modal>}
  </>
}

function Security({ email }: { email: string }) {
  const { notify } = useUI()
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [delPw, setDelPw] = useState('')
  const [delError, setDelError] = useState('')

  const save = async () => {
    if (pw.next !== pw.confirm) return setError('New passwords don’t match.')
    setBusy(true); setError('')
    try { await changePassword(email, pw.current, pw.next); setPw({ current: '', next: '', confirm: '' }); notify('Password changed') }
    catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  const remove = async () => {
    setDelError('')
    try {
      await deleteAccount(email, delPw)
      try { localStorage.removeItem('coursewise:session'); sessionStorage.removeItem('coursewise:session') } catch { /* ignore */ }
      window.location.hash = ''
      window.location.reload()
    } catch (e) { setDelError((e as Error).message) }
  }

  return <div className="card details-form security-card"><div className="card-head"><div><h3>Password & account</h3><p>Change your password or delete your account</p></div></div>
    <div className="form-grid">
      <label>Current password<input type="password" autoComplete="current-password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} /></label><span />
      <label>New password<input type="password" autoComplete="new-password" placeholder="8+ characters, letters and numbers" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></label>
      <label>Confirm new password<input type="password" autoComplete="new-password" value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} /></label>
    </div>
    {error && <div className="form-error inset" role="alert">{error}</div>}
    <div className="form-buttons"><Button disabled={busy || !pw.current || !pw.next} onClick={save}>Change password</Button><Button variant="ghost" icon="trash" onClick={() => setDeleting(true)}>Delete account</Button></div>
    {deleting && <Modal title="Delete your account?" icon="warning" onClose={() => { setDeleting(false); setDelPw(''); setDelError('') }}>
      <p className="modal-copy">This permanently removes your account, plans, watchlist and chat history from this device. This can’t be undone.</p>
      <div className="form-grid modal-form"><label>Enter your password to confirm<input type="password" autoComplete="current-password" value={delPw} onChange={e => setDelPw(e.target.value)} /></label></div>
      {delError && <div className="form-error" role="alert">{delError}</div>}
      <div className="modal-actions"><Button variant="ghost" onClick={() => setDeleting(false)}>Cancel</Button><Button variant="danger" icon="trash" disabled={!delPw} onClick={remove}>Delete account</Button></div>
    </Modal>}
  </div>
}
