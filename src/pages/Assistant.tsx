import { useEffect, useRef, useState } from 'react'
import { COURSES, TOTAL_CREDITS, TERM, conflicts, course, credits, meetingLabel, optimize, section, shortProgram, type Pick } from '../data'
import { activePlan, useStore, type ChatMessage, type State } from '../store'
import { ASSISTANT_NAME, Icon, Owl, PageHead, useUI } from '../ui'
import { supabase } from '../supabase'

type Reply = { text: string; action?: 'schedule' | 'explorer' | 'progress' }

/** Rule-based assistant that answers from the student's real plan data. Swap for an LLM endpoint later. */
function answer(q: string, s: State, nth: number): Reply {
  const t = q.toLowerCase()
  const plan = activePlan(s)
  if (/optimi|conflict|schedule|clash|overlap/.test(t)) {
    const pairs = conflicts(plan.picks)
    if (!plan.picks.length) return { text: `${plan.name} is empty. Add a few courses in the Schedule Builder and I’ll check them for conflicts.`, action: 'schedule' }
    if (!pairs.length) return { text: `${plan.name} has no conflicts: ${plan.picks.length} courses, ${credits(plan.picks)} credits. ${s.prefs.avoid.length ? `I also kept your preference to avoid ${s.prefs.avoid.join(', ')} in mind.` : ''}`, action: 'schedule' }
    const fix = optimize(plan.picks)
    if (!fix) return { text: `${pairs.map(p => p.join(' and ')).join('; ')} overlap, and no other section combination fixes it. Consider removing one of them.`, action: 'schedule' }
    const changes = fix.filter(f => plan.picks.find(p => p.code === f.code)?.sectionId !== f.sectionId).map(f => `${f.code} → Section ${section(f)?.number} (${meetingLabel(section(f)!.meeting)})`)
    return { text: `${pairs.map(p => p.join(' overlaps ')).join('; ')}. Switching ${changes.join(', ')} removes every conflict. Use “Optimize with AI” in the Schedule Builder to apply it.`, action: 'schedule' }
  }
  if (/graduat|early|finish|remaining/.test(t)) {
    const inProg = credits(s.enrolled)
    const left = Math.max(0, TOTAL_CREDITS - s.student.completedCredits - inProg)
    const fast = Math.ceil(left / TERM.maxCredits)
    return { text: `After this term you’ll have ${left} credits left. At the ${TERM.maxCredits}-credit maximum that’s ${fast} more semester${fast > 1 ? 's' : ''}; at 15 credits it’s ${Math.ceil(left / 15)}. A summer session could shorten that, so confirm with ${s.student.advisor ?? 'your academic advisor'}.`, action: 'progress' }
  }
  const taken = new Set([...s.enrolled, ...plan.picks].map(p => p.code))
  const level = (code: string) => Number(code.match(/\d/)?.[0] ?? 0)
  const minLevel = s.student.completedCredits >= 60 ? 3 : s.student.completedCredits >= 30 ? 2 : 1
  const major = shortProgram(s.student.program)
  const open = COURSES.filter(c => c.eligible && !taken.has(c.code) && c.sections.some(x => x.seats > 0))
  // Prefer the student's own department at their level; widen only if nothing fits.
  const ranked = [...open].sort((a, b) => (Number(b.dept === major) - Number(a.dept === major)) || (level(b.code) - level(a.code)))
  const atLevel = ranked.filter(c => level(c.code) >= minLevel && level(c.code) <= minLevel + 1)
  const recs = atLevel.length >= 2 ? atLevel : ranked
  if (recs.length) {
    const pick = recs.slice(nth % recs.length).concat(recs).slice(0, 2)
    return { text: `${s.student.goal ? `For your ${s.student.goal}, ` : ''}I’d look at ${pick.map(c => `${c.code} ${c.name} (${c.credits} cr, ${c.sections.reduce((n, x) => n + x.seats, 0)} seats)`).join(' and ')}. ${plan.name} is at ${credits(plan.picks)} credits, so you have room for ${Math.max(0, TERM.maxCredits - credits(plan.picks))} more.`, action: 'explorer' }
  }
  return { text: 'Your plan already includes every eligible course with open seats. Watch a full course to get alerted when a seat opens.', action: 'explorer' }
}

/** Everything the model may rely on. It is told to use only this for facts about the student. */
function buildContext(s: State) {
  const plan = activePlan(s)
  const line = (p: Pick) => { const c = course(p.code), sec = section(p); return c && sec ? `${c.code} ${c.name} (${c.credits} cr), Sec ${sec.number}, ${meetingLabel(sec.meeting)}, ${sec.meeting.room}, ${sec.instructor}` : p.code }
  return [
    `Today: ${new Date().toDateString()}. Term: ${TERM.name}. Add/drop deadline: ${TERM.addDropDeadline.toDateString()}. Credit limits: min ${TERM.minCredits} (full-time), max ${TERM.maxCredits}.`,
    `Student: ${s.profile.firstName} ${s.profile.lastName}, ${s.student.program} (${s.student.catalog}), ${s.student.year}, standing ${s.student.standing ?? 'unknown'}, GPA ${s.student.gpa ?? 'not available yet'}, advisor ${s.student.advisor ?? 'not assigned yet'}. Goal: ${s.student.goal ?? 'not set'}.`,
    `Degree: ${s.student.completedCredits}/${TOTAL_CREDITS} credits completed. Requirement groups: ${s.student.requirements.map(r => `${r.name} ${r.done ?? 'unknown'}/${r.total}`).join('; ')}.`,
    `Preferences: ${s.prefs.time} classes; avoid ${s.prefs.avoid.join(', ') || 'nothing'}; max ${s.prefs.maxConsecutive} consecutive classes.`,
    `Enrolled: official registration (${credits(s.enrolled)} cr):\n${s.enrolled.map(p => '- ' + line(p)).join('\n') || '- none'}`,
    `Active DRAFT plan "${plan.name}" (a what-if schedule, NOT the official registration; when the student asks what they are taking, use Enrolled) (${credits(plan.picks)} cr${conflicts(plan.picks).length ? `, CONFLICTS: ${conflicts(plan.picks).map(c => c.join(' vs ')).join(', ')}` : ', no conflicts'}):\n${plan.picks.map(p => '- ' + line(p)).join('\n') || '- empty'}`,
    `Other plans: ${s.plans.filter(p => p.id !== plan.id).map(p => `${p.name} (${p.picks.map(x => x.code).join(', ') || 'empty'})`).join('; ') || 'none'}.`,
    `Watchlist: ${s.watchlist.map(w => w.code).join(', ') || 'empty'}.`,
    `Course catalog for ${TERM.name} (complete list; no other courses exist in CourseWise):\n${COURSES.map(c => `- ${c.code} ${c.name}, ${c.dept}, ${c.credits} cr, prereq ${c.prereq}, ${c.eligible ? 'student is eligible' : 'student NOT eligible (prerequisite missing)'}. ${c.description} Sections: ${c.sections.map(x => `Sec ${x.number} ${meetingLabel(x.meeting)} ${x.instructor} ${x.seats}/${x.capacity} seats open`).join('; ')}`).join('\n')}`,
  ].join('\n\n')
}

async function askAI(history: ChatMessage[], s: State): Promise<string> {
  const payload = { context: buildContext(s), messages: history.map(m => ({ role: m.by === 'me' ? 'user' : 'assistant', text: m.text })) }
  if (supabase) {
    // Cloud mode: Supabase Edge Function "chat" (Gemini key stored as a Supabase secret).
    const { data, error } = await supabase.functions.invoke('chat', { body: payload })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const status = ctx?.status
      const msg = await ctx?.json?.().then((j: { error?: string }) => j.error).catch(() => undefined)
      throw Object.assign(new Error(msg ?? error.message), { status })
    }
    if (!data?.reply) throw Object.assign(new Error('Empty reply'), { status: 502 })
    return data.reply as string
  }
  // Local mode: the Vite dev server / Netlify / Vercel route.
  const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const data = await res.json().catch(() => ({})) as { reply?: string; error?: string }
  if (!res.ok || !data.reply) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status })
  return data.reply
}

/** The conversation itself; used on the Assistant page and in the floating chat bubble. History is shared via the store. */
export function ChatThread({ compact = false, onClose }: { compact?: boolean; onClose?: () => void }) {
  const { state, dispatch } = useStore()
  const { go } = useUI()
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [lastAction, setLastAction] = useState<Reply['action']>()
  const [nth, setNth] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'ai' | 'offline' | 'unknown'>('unknown')
  const intro = { by: 'ai' as const, text: `Hi ${state.profile.firstName}, I’m ${ASSISTANT_NAME}, your AI assistant. I know your degree progress and your plans for ${TERM.name}. Ask me about courses, your schedule, or how to study for them.` }
  const messages = [intro, ...state.chat]

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [messages.length, typing])
  useEffect(() => { if (compact) inputRef.current?.focus() }, [compact])

  const send = async (text = input) => {
    const q = text.trim()
    if (!q || typing) return
    const history = [...state.chat, { by: 'me' as const, text: q }]
    dispatch({ type: 'chat/push', messages: [{ by: 'me', text: q }] })
    setInput('')
    setTyping(true)
    try {
      const reply = await askAI(history, state)
      setMode('ai')
      setLastAction(undefined)
      dispatch({ type: 'chat/push', messages: [{ by: 'ai', text: reply }] })
    } catch (e) {
      const status = (e as { status?: number }).status
      // Limits or rejected keys: say so. Network/missing backend: fall back to the built-in planner.
      if (status === 429) {
        dispatch({ type: 'chat/push', messages: [{ by: 'ai', text: (e as Error).message }] })
      } else {
        setMode('offline')
        const r = answer(q, state, nth)
        setNth(n => n + 1)
        setLastAction(r.action)
        dispatch({ type: 'chat/push', messages: [{ by: 'ai', text: r.text }] })
        if (status && status !== 404) console.warn('CourseWise AI unavailable:', (e as Error).message)
      }
    } finally {
      setTyping(false)
    }
  }
  const actionLabel = { schedule: 'Open Schedule Builder', explorer: 'Browse these courses', progress: 'View degree progress' }
  const prompts = compact
    ? ['What should I take next?', 'Study tips for finals']
    : ['Optimize my schedule', 'What should I take next?', 'Can I graduate early?', 'Study tips for finals']
  const promptText: Record<string, string> = { 'Study tips for finals': 'How should I prepare for my final exams?' }

  return <div className={`card chat ${compact ? 'chat-compact' : ''}`}>
    <div className="chat-head">
      <div className="owl-avatar"><Owl size={compact ? 36 : 40} /></div>
      <div><b>{ASSISTANT_NAME}</b><span>{mode === 'offline' ? <><i className="off" /> {compact ? 'Basic mode' : 'Basic mode · AI service unreachable'}</> : <><i /> Your AI assistant</>}</span></div>
      {state.chat.length > 0 && <button className="text-btn" onClick={() => { dispatch({ type: 'chat/clear' }); setLastAction(undefined) }}>Clear</button>}
      {compact && <button className="chat-expand" aria-label="Open full assistant page" title="Open full page" onClick={() => { onClose?.(); go('assistant') }}><Icon name="layers" size={17} /></button>}
      {onClose && <button className="chat-close" aria-label="Close chat" onClick={onClose}><Icon name="x" size={18} /></button>}
    </div>
    <div className="messages" aria-live="polite">{messages.map((m, i) => <div key={i} className={`message ${m.by}`}>{m.by === 'ai' && <div className="owl-avatar small"><Owl size={26} /></div>}<div>{m.text}{m.by === 'ai' && i === messages.length - 1 && i > 0 && !typing && lastAction && <div className="message-actions"><button onClick={() => { onClose?.(); go(lastAction) }}>{actionLabel[lastAction]}</button><button onClick={() => void send('Show me another option')}>Another option</button></div>}</div></div>)}
      {typing && <div className="message ai"><div className="owl-avatar small"><Owl size={26} blink /></div><div className="typing" aria-label={`${ASSISTANT_NAME} is typing`}><i /><i /><i /></div></div>}
      <div ref={end} /></div>
    {state.chat.length === 0 && <div className="prompts">{prompts.map(p => <button key={p} onClick={() => void send(promptText[p] ?? p)}>{p}</button>)}</div>}
    <form className="chat-input" onSubmit={e => { e.preventDefault(); void send() }}><input ref={inputRef} aria-label={`Message ${ASSISTANT_NAME}`} value={input} onChange={e => setInput(e.target.value)} placeholder={compact ? `Ask ${ASSISTANT_NAME}…` : 'Ask about courses, schedules, study tips, or degree planning…'} /><button aria-label="Send" disabled={!input.trim() || typing}><Icon name="send" size={18} /></button></form>
    <p className="chat-note">{ASSISTANT_NAME} can make mistakes. Check important details with your advisor or the Registrar.</p>
  </div>
}

export default function Assistant() {
  const { state } = useStore()
  const { go } = useUI()
  return <div className="assistant-page"><PageHead title={`Ask ${ASSISTANT_NAME}`} description="Your AI assistant for course planning, study methods and degree questions, grounded in your own plan." />
    <div className="assistant-layout"><aside className="card ai-context"><Owl size={64} className="owl-hero" /><h3>What {ASSISTANT_NAME} knows</h3><p>These details shape every answer.</p><div className="context-item"><span>Program</span><b>{shortProgram(state.student.program)}</b></div><div className="context-item"><span>Year</span><b>{state.student.year} · {state.student.completedCredits} credits</b></div><div className="context-item"><span>Goal</span><b>{state.student.goal ?? 'Not set yet'}</b></div><div className="context-item"><span>Preferences</span><b>{prefSummary(state)}</b></div><button onClick={() => go('profile', { query: 'Schedule preferences' })}><Icon name="settings" size={16} /> Update preferences</button></aside>
      <ChatThread /></div>
  </div>
}

function prefSummary(st: State) {
  const parts = [`${st.prefs.time} classes`, ...st.prefs.avoid.map(a => `no ${a}`)]
  return parts.join(' · ')
}
