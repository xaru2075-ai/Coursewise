// Accounts. With Supabase configured (cloud mode) this uses Supabase Auth.
// Without it (local demo mode) accounts live in this browser's localStorage, with salted SHA-256 password hashes.
import { supabase } from './supabase'

export interface Account {
  email: string
  firstName: string
  lastName: string
  studentId: string
  program: string
  year: string
  completedCredits: number
  salt: string
  hash: string
  createdAt: string
}
export type NewAccount = Omit<Account, 'salt' | 'hash' | 'createdAt'>

const ACCOUNTS_KEY = 'coursewise:accounts'
export const DEMO_EMAIL = 'y.amrani@aui.ma'
export const DEMO_PASSWORD = 'coursewise'
export const stateKey = (email: string) => `coursewise:state:${email}`

export const normalizeEmail = (e: string) => e.trim().toLowerCase()
export const isAuiEmail = (e: string) => /^[a-z0-9._%+-]+@aui\.ma$/.test(normalizeEmail(e))

export function passwordProblem(pw: string) {
  if (pw.length < 8) return 'Password must be at least 8 characters.'
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must contain letters and numbers.'
  return ''
}

function read(): Account[] {
  try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '[]') as Account[] } catch { return [] }
}
function write(list: Account[]) { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)) }

async function hashPassword(password: string, salt: string) {
  if (!globalThis.crypto?.subtle) throw new Error('Accounts need a secure connection (https or localhost).')
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${password}`))
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const newSalt = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')

export const getAccount = (email: string) => read().find(a => a.email === normalizeEmail(email))

/** Makes sure the demo account exists so the prototype can always be shown. */
async function local_ensureDemoAccount() {
  if (getAccount(DEMO_EMAIL)) return
  const salt = newSalt()
  write([...read(), {
    email: DEMO_EMAIL, firstName: 'Yasmine', lastName: 'Amrani', studentId: 'AUI-2024-1847', program: 'B.S. Computer Science',
    year: 'Junior', completedCredits: 87, salt, hash: await hashPassword(DEMO_PASSWORD, salt), createdAt: new Date().toISOString(),
  }])
}

async function local_register(data: NewAccount, password: string): Promise<Account> {
  const email = normalizeEmail(data.email)
  if (!isAuiEmail(email)) throw new Error('Use your Al Akhawayn email address (name@aui.ma).')
  if (getAccount(email)) throw new Error('An account with this email already exists. Sign in instead.')
  if (read().some(a => a.studentId.toLowerCase() === data.studentId.trim().toLowerCase())) throw new Error('This student ID is already registered.')
  const problem = passwordProblem(password)
  if (problem) throw new Error(problem)
  const salt = newSalt()
  const account: Account = { ...data, email, firstName: data.firstName.trim(), lastName: data.lastName.trim(), studentId: data.studentId.trim().toUpperCase(), salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() }
  write([...read(), account])
  return account
}

async function local_authenticate(email: string, password: string): Promise<Account | null> {
  const acc = getAccount(email)
  if (!acc) return null
  return (await hashPassword(password, acc.salt)) === acc.hash ? acc : null
}

async function local_changePassword(email: string, current: string, next: string) {
  if (!(await authenticate(email, current))) throw new Error('Current password is incorrect.')
  const problem = passwordProblem(next)
  if (problem) throw new Error(problem)
  const salt = newSalt()
  const hash = await hashPassword(next, salt)
  write(read().map(a => (a.email === normalizeEmail(email) ? { ...a, salt, hash } : a)))
}

function local_updateAccountName(email: string, firstName: string, lastName: string) {
  write(read().map(a => (a.email === normalizeEmail(email) ? { ...a, firstName, lastName } : a)))
}

async function local_deleteAccount(email: string, password: string) {
  if (!(await authenticate(email, password))) throw new Error('Password is incorrect.')
  write(read().filter(a => a.email !== normalizeEmail(email)))
  try { localStorage.removeItem(stateKey(normalizeEmail(email))) } catch { /* ignore */ }
}

/** Raised when sign-up worked but Supabase requires the email to be confirmed first. */
export class ConfirmEmailNotice extends Error {}

const authMessage = (m: string) =>
  /invalid login credentials/i.test(m) ? '' :
  /email not confirmed/i.test(m) ? 'Please confirm your email first: check your inbox for the link from CourseWise.' :
  /already registered|already been registered/i.test(m) ? 'An account with this email already exists. Sign in instead.' :
  /database error saving new user/i.test(m) ? 'This student ID is already registered.' :
  /rate limit/i.test(m) ? 'Too many attempts. Please wait a few minutes and try again.' : m

export async function ensureDemoAccount() {
  if (!supabase) return local_ensureDemoAccount()
}

export async function register(data: NewAccount, password: string): Promise<{ email: string }> {
  if (!supabase) return local_register(data, password)
  const email = normalizeEmail(data.email)
  if (!isAuiEmail(email)) throw new Error('Use your Al Akhawayn email address (name@aui.ma).')
  const problem = passwordProblem(password)
  if (problem) throw new Error(problem)
  const { data: res, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { first_name: data.firstName.trim(), last_name: data.lastName.trim(), student_id: data.studentId.trim(), program: data.program, year: data.year, completed_credits: data.completedCredits } },
  })
  if (error) throw new Error(authMessage(error.message) || error.message)
  // With email confirmation on, Supabase returns no session (and hides whether the email already existed).
  if (!res.session) throw new ConfirmEmailNotice(`Account created. We sent a confirmation link to ${email}; open it, then sign in.`)
  return { email }
}

/** Returns the signed-in email, or null for a wrong email/password. */
export async function authenticate(email: string, password: string): Promise<{ email: string } | null> {
  if (!supabase) return local_authenticate(email, password)
  const { data, error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password })
  if (error) {
    const msg = authMessage(error.message)
    if (!msg) return null
    throw new Error(msg)
  }
  return { email: data.user.email ?? normalizeEmail(email) }
}

export async function changePassword(email: string, current: string, next: string) {
  if (!supabase) return local_changePassword(email, current, next)
  const problem = passwordProblem(next)
  if (problem) throw new Error(problem)
  if (!(await authenticate(email, current))) throw new Error('Current password is incorrect.')
  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) throw new Error(error.message)
}

export async function deleteAccount(email: string, password: string) {
  if (!supabase) return local_deleteAccount(email, password)
  if (!(await authenticate(email, password))) throw new Error('Password is incorrect.')
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw new Error(error.message)
  await supabase.auth.signOut().catch(() => { /* user already removed */ })
}

export function updateAccountName(email: string, firstName: string, lastName: string) {
  if (!supabase) local_updateAccountName(email, firstName, lastName)
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut()
}
