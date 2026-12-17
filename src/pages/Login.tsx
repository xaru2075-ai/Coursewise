import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { COURSES, PROGRAMS, TERM, YEARS } from '../data'
import { ConfirmEmailNotice, DEMO_EMAIL, DEMO_PASSWORD, authenticate, ensureDemoAccount, isAuiEmail, normalizeEmail, passwordProblem, register } from '../auth'
import { cloud } from '../supabase'
import { Button, Icon, Ridge } from '../ui'

type Mode = 'signin' | 'signup'

export default function Login({ onLogin }: { onLogin: (email: string, remember: boolean) => void }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [notice, setNotice] = useState('')
  useEffect(() => { ensureDemoAccount().catch(() => { /* shown on submit */ }) }, [])

  return <div className="login-page">
    <div className="login-visual">
      <div className="login-logo"><div className="brand-mark"><Icon name="graduation" size={24} /></div><b>CourseWise</b></div>
      <div className="login-message">
        <h1>Plan your semester at Al Akhawayn.</h1>
        <p>Find sections that fit together, see conflicts before they happen, and register with confidence.</p>
        <div className="login-term">
          <div><span>Term</span><b>{TERM.name}</b></div>
          <div><span>Courses offered</span><b>{COURSES.length}</b></div>
          <div><span>Add/drop closes</span><b>{TERM.addDropDeadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</b></div>
        </div>
      </div>
      <div className="login-ridge"><Ridge /></div>
    </div>
    <div className="login-form-wrap">
      {mode === 'signin' ? <SignIn onLogin={onLogin} notice={notice} onSwitch={() => { setNotice(''); setMode('signup') }} /> : <SignUp onLogin={onLogin} onNotice={m => { setNotice(m); setMode('signin') }} onSwitch={() => setMode('signin')} />}
    </div>
  </div>
}

function Header({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return <><div className="mobile-logo"><div className="brand-mark"><Icon name="graduation" /></div><b>CourseWise</b></div>
    <h2>{title}</h2><p>{sub}</p></>
}

function PasswordInput({ value, onChange, autoComplete, placeholder, invalid }: { value: string; onChange: (v: string) => void; autoComplete: string; placeholder: string; invalid?: boolean }) {
  const [show, setShow] = useState(false)
  return <div className={`input-wrap ${invalid ? 'invalid' : ''}`}><Icon name="settings" size={18} /><input type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} required /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name="eye" size={18} /></button></div>
}

function SignIn({ onLogin, onSwitch, notice }: { onLogin: (email: string, remember: boolean) => void; onSwitch: () => void; notice: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [forgot, setForgot] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isAuiEmail(email)) return setError('Use your Al Akhawayn email address (name@aui.ma).')
    if (!password) return setError('Enter your password.')
    setBusy(true); setError('')
    try {
      await ensureDemoAccount()
      const acc = await authenticate(email, password)
      if (!acc) { setError('Incorrect email or password.'); setBusy(false); return }
      onLogin(acc.email, remember)
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return <form className="login-form" onSubmit={submit} noValidate>
    <Header eyebrow="WELCOME BACK" title="Sign in to your account" sub="Use your Al Akhawayn University email." />
    {notice && <div className="form-info ok" role="status">{notice}</div>}
    <label>University email<div className={`input-wrap ${error.includes('email') ? 'invalid' : ''}`}><Icon name="user" size={18} /><input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@aui.ma" required /></div></label>
    <label>Password<PasswordInput value={password} onChange={setPassword} autoComplete="current-password" placeholder="Enter your password" invalid={error.includes('password')} /></label>
    {error && <div className="form-error" role="alert"><Icon name="warning" size={14} /> {error}</div>}
    <div className="form-options">{cloud ? <span /> : <label><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember me</label>}<button type="button" onClick={() => setForgot(f => !f)}>Forgot password?</button></div>
    {forgot && <div className="form-info">{cloud ? 'Password reset by email isn’t enabled yet. Contact the CourseWise team to reset your password.' : 'This demo stores accounts on this device only, so passwords can’t be recovered by email. Create a new account, or use the demo account below.'}</div>}
    <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to CourseWise'}</Button>
    <p className="switch-auth">New to CourseWise? <button type="button" onClick={onSwitch}>Create an account</button></p>
    <button type="button" className="demo-box" onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); setError('') }}><Icon name="sparkle" size={14} /> <span>Use the demo account: <b>{DEMO_EMAIL}</b>, password <b>{DEMO_PASSWORD}</b></span></button>
  </form>
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label>{label}{children}{error && <em className="field-error">{error}</em>}</label>
}

function SignUp({ onLogin, onSwitch, onNotice }: { onLogin: (email: string, remember: boolean) => void; onSwitch: () => void; onNotice: (m: string) => void }) {
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', studentId: '', program: 'B.S. Computer Science', year: 'Freshman', completedCredits: '0', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF(prev => ({ ...prev, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!f.firstName.trim()) er.firstName = 'Required'
    if (!f.lastName.trim()) er.lastName = 'Required'
    if (!isAuiEmail(f.email)) er.email = 'Use your @aui.ma email'
    if (!/^[A-Za-z0-9-]{4,15}$/.test(f.studentId.trim())) er.studentId = '4–15 letters, digits or dashes'
    const cr = Number(f.completedCredits)
    if (!Number.isInteger(cr) || cr < 0 || cr > 150) er.completedCredits = 'Whole number from 0 to 150'
    const pw = passwordProblem(f.password)
    if (pw) er.password = pw
    else if (f.password !== f.confirm) er.confirm = 'Passwords don’t match'
    setErrors(er); setFormError('')
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      const acc = await register({ firstName: f.firstName, lastName: f.lastName, email: normalizeEmail(f.email), studentId: f.studentId, program: f.program, year: f.year, completedCredits: cr }, f.password)
      onLogin(acc.email, true)
    } catch (err) {
      if (err instanceof ConfirmEmailNotice) return onNotice(err.message)
      setFormError((err as Error).message); setBusy(false)
    }
  }

  return <form className="login-form signup-form" onSubmit={submit} noValidate>
    <Header eyebrow="GET STARTED" title="Create your account" sub="Set up CourseWise with your AUI student details." />
    <div className="signup-grid">
      <Field label="First name" error={errors.firstName}><input className="plain-input" autoComplete="given-name" value={f.firstName} onChange={e => set('firstName')(e.target.value)} aria-invalid={!!errors.firstName} /></Field>
      <Field label="Last name" error={errors.lastName}><input className="plain-input" autoComplete="family-name" value={f.lastName} onChange={e => set('lastName')(e.target.value)} aria-invalid={!!errors.lastName} /></Field>
      <Field label="University email" error={errors.email}><input className="plain-input" type="email" autoComplete="email" placeholder="name@aui.ma" value={f.email} onChange={e => set('email')(e.target.value)} aria-invalid={!!errors.email} /></Field>
      <Field label="Student ID" error={errors.studentId}><input className="plain-input" placeholder="e.g. 112233" value={f.studentId} onChange={e => set('studentId')(e.target.value)} aria-invalid={!!errors.studentId} /></Field>
      <Field label="Program"><select className="plain-input" value={f.program} onChange={e => set('program')(e.target.value)}>{PROGRAMS.map(p => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Year"><select className="plain-input" value={f.year} onChange={e => set('year')(e.target.value)}>{YEARS.map(y => <option key={y}>{y}</option>)}</select></Field>
      <Field label="Credits completed so far" error={errors.completedCredits}><input className="plain-input" type="number" min={0} max={150} value={f.completedCredits} onChange={e => set('completedCredits')(e.target.value)} aria-invalid={!!errors.completedCredits} /></Field>
      <span />
      <Field label="Password" error={errors.password}><PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" placeholder="8+ characters, letters and numbers" invalid={!!errors.password} /></Field>
      <Field label="Confirm password" error={errors.confirm}><PasswordInput value={f.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder="Repeat your password" invalid={!!errors.confirm} /></Field>
    </div>
    {formError && <div className="form-error" role="alert"><Icon name="warning" size={14} /> {formError}</div>}
    <div style={{ height: 16 }} />
    <Button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</Button>
    <p className="switch-auth">Already have an account? <button type="button" onClick={onSwitch}>Sign in</button></p>
  </form>
}
