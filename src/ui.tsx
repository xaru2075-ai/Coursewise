import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Page } from './data'
import type { NotifKind } from './store'

export type IconName = 'grid' | 'search' | 'calendar' | 'swap' | 'chart' | 'eye' | 'sparkle' | 'user' | 'bell' | 'clock' | 'book' | 'check' | 'arrow' | 'plus' | 'trash' | 'sliders' | 'pin' | 'send' | 'settings' | 'logout' | 'menu' | 'x' | 'warning' | 'layers' | 'graduation' | 'chevron' | 'edit' | 'copy' | 'dots' | 'star' | 'printer'

const iconPaths: Record<IconName, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></>,
  swap: <><path d="M7 7h11l-3-3M17 17H6l3 3M18 7l-3 3M6 17l3-3"/></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
  sparkle: <><path d="m12 3 1.2 4.1L17 9l-3.8 1.9L12 15l-1.2-4.1L7 9l3.8-1.9L12 3ZM19 15l.6 2.1L22 18l-2.4.9L19 21l-.6-2.1L16 18l2.4-.9L19 15ZM5 14l.7 2.3L8 17l-2.3.7L5 20l-.7-2.3L2 17l2.3-.7L5 14Z"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 3.4-6 8-6s7.2 1.8 8 6"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  book: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5v-17Z"/><path d="M4 19a2 2 0 0 1 2-2h14"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  arrow: <path d="m9 18 6-6-6-6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></>,
  sliders: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="11" cy="18" r="2"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  send: <><path d="m3 3 18 9-18 9 3-9-3-9Z"/><path d="M6 12h15"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  warning: <><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17h.01"/></>,
  layers: <path d="m12 2 9 5-9 5-9-5 9-5Zm9 10-9 5-9-5m18 5-9 5-9-5"/>,
  graduation: <><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11.5V16c3 3 9 3 12 0v-4.5M22 9v6"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  dots: <><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></>,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>,
  printer: <><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/></>,
}

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>
}

type BtnProps = { children: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; title?: string; small?: boolean }
export function Button({ children, variant = 'primary', icon, onClick, disabled = false, type = 'button', title, small }: BtnProps) {
  return <button type={type} disabled={disabled} title={title} className={`btn btn-${variant}${small ? ' btn-sm' : ''}`} onClick={onClick}>{icon && <Icon name={icon} size={small ? 15 : 17} />}{children}</button>
}

// eyebrow is kept in the signature for existing callers but no longer rendered (titles stand on their own).
export function PageHead({ title, description, children }: { eyebrow?: string; title: string; description: string; children?: ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1><p>{description}</p></div>{children && <div className="page-actions">{children}</div>}</div>
}

/** Middle Atlas ridge with Atlas cedars, the visual signature of Ifrane. Colors come from CSS (currentColor = back ridge). */
export function Ridge({ className = '' }: { className?: string }) {
  const cedar = (x: number, y: number, s: number) => {
    // Atlas cedars grow in flat, layered tiers.
    const tiers = [0, 1, 2, 3].map(i => {
      const w = (4 + i * 3.2) * s, top = y - (17 - i * 4.2) * s
      return `M${x - w},${top + 3.2 * s} L${x},${top} L${x + w},${top + 3.2 * s} Z`
    }).join(' ')
    return <g key={`${x}-${y}`}><path d={tiers} /><rect x={x - 0.7 * s} y={y - 3 * s} width={1.4 * s} height={4 * s} /></g>
  }
  return <svg className={className} viewBox="0 0 300 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path fill="currentColor" d="M0 70 L38 48 L62 58 L104 30 L140 52 L172 40 L214 62 L250 44 L300 60 L300 120 L0 120 Z" opacity=".55" />
    <path fill="currentColor" d="M0 88 L46 72 L92 84 L136 66 L188 82 L232 70 L300 84 L300 120 L0 120 Z" />
    <g fill="var(--cedar-deep, #163A2B)">
      <path d="M0 102 L60 94 L130 100 L200 92 L300 100 L300 120 L0 120 Z" />
      {cedar(30, 98, 1.25)}{cedar(52, 96, 0.9)}{cedar(168, 95, 1.1)}{cedar(232, 97, 1.35)}{cedar(258, 99, 0.85)}
    </g>
  </svg>
}

export function Modal({ title, icon, onClose, children }: { title: string; icon?: IconName; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="modal-head"><div>{icon && <span className={`modal-icon ${icon}`}><Icon name={icon} /></span>}<h2>{title}</h2></div><button aria-label="Close" onClick={onClose}><Icon name="x" /></button></div>
      {children}
    </div>
  </div>
}

export interface ToastAction { label: string; run: () => void }
export interface UI {
  notify: (text: string, opts?: { action?: ToastAction; tone?: 'ok' | 'warn' }) => void
  go: (p: Page, opts?: { query?: string }) => void
  openNotifications: () => void
  /** Optional value passed with go(), e.g. an Explorer search or a Profile tab. */
  param: string
}
export const UICtx = createContext<UI | null>(null)
export function useUI() {
  const c = useContext(UICtx)
  if (!c) throw new Error('useUI must be used inside UICtx')
  return c
}

export const notifIcon: Record<NotifKind, { icon: IconName; cls: string }> = {
  seat: { icon: 'check', cls: 'green' },
  deadline: { icon: 'clock', cls: 'coral' },
  ai: { icon: 'sparkle', cls: 'purple' },
  registration: { icon: 'swap', cls: 'purple' },
}

/** Bouma, the CourseWise owl: an original mascot (cedar plumage, amber eyes, graduation cap). */
export function Owl({ size = 40, blink = false, className = '' }: { size?: number; blink?: boolean; className?: string }) {
  return <svg className={`owl ${blink ? 'owl-blink' : ''} ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    {/* ear tufts + body */}
    <path d="M17 18 L14 7 L24 14 Z M47 18 L50 7 L40 14 Z" fill="#163A2B" />
    <path d="M32 11c11.5 0 19 8.5 19 21.5C51 47 43 57 32 57S13 47 13 32.5C13 19.5 20.5 11 32 11Z" fill="#1F4D3A" />
    {/* belly with feather chevrons */}
    <path d="M32 33c7.5 0 12 6 12 12.5C44 52 38.5 56 32 56s-12-4-12-10.5C20 39 24.5 33 32 33Z" fill="#2F6B57" />
    <path d="M26 42l3 2.2 3-2.2 3 2.2 3-2.2M27 48l2.5 1.8L32 48l2.5 1.8L37 48" fill="none" stroke="#9DC0AE" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    {/* face discs */}
    <circle cx="24.5" cy="27" r="8.2" fill="#F5F7F6" /><circle cx="39.5" cy="27" r="8.2" fill="#F5F7F6" />
    {/* eyes */}
    <g className="owl-eyes">
      <circle cx="24.5" cy="27" r="4.6" fill="#C98A1B" /><circle cx="39.5" cy="27" r="4.6" fill="#C98A1B" />
      <circle cx="24.5" cy="27.4" r="2.4" fill="#18212A" /><circle cx="39.5" cy="27.4" r="2.4" fill="#18212A" />
      <circle cx="25.6" cy="26" r=".9" fill="#fff" /><circle cx="40.6" cy="26" r=".9" fill="#fff" />
    </g>
    {/* beak */}
    <path d="M32 31l-2.6 3.2L32 38l2.6-3.8Z" fill="#C98A1B" />
    {/* feet */}
    <path d="M26 56.5h4M34 56.5h4" stroke="#C98A1B" strokeWidth="2" strokeLinecap="round" />
    {/* mortarboard */}
    <path d="M18 12.5 32 6.5l14 6-14 6Z" fill="#24303A" />
    <path d="M24.5 15.4v3.2c4.5 2.6 10.5 2.6 15 0v-3.2L32 18.6Z" fill="#24303A" />
    <path d="M44 13.4v6.3" stroke="#C98A1B" strokeWidth="1.2" /><circle cx="44" cy="20.6" r="1.4" fill="#C98A1B" />
  </svg>
}
export const ASSISTANT_NAME = 'Bouma'
