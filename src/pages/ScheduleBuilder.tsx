import { useEffect, useRef, useState } from 'react'
import { COURSES, DAYS, TERM, conflictingCodes, conflicts, course, credits, meetingLabel, optimize, overlaps, section, timeAgo } from '../data'
import { activePlan, useStore, type Plan } from '../store'
import { Button, Icon, Modal, PageHead, useUI } from '../ui'

const GRID_START = 8 * 60
const GRID_END = 18 * 60
const HOURS = Array.from({ length: (GRID_END - GRID_START) / 60 }, (_, i) => 8 + i)
const MAX_PLANS = 6

function nextPlanName(plans: Plan[]) {
  for (let i = 0; i < 26; i++) { const n = `Plan ${String.fromCharCode(65 + i)}`; if (!plans.some(p => p.name === n)) return n }
  return `Plan ${plans.length + 1}`
}

export default function ScheduleBuilder() {
  const { state, dispatch } = useStore()
  const { notify, go } = useUI()
  const plan = activePlan(state)
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Plan | null>(null)
  const [alt, setAlt] = useState<string | null>(null)
  const [toAdd, setToAdd] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menu])

  const pairs = conflicts(plan.picks)
  const bad = conflictingCodes(plan.picks)
  const load = credits(plan.picks)
  const addable = COURSES.filter(c => c.eligible && !plan.picks.some(p => p.code === c.code))

  const createPlan = (copy?: Plan) => {
    if (state.plans.length >= MAX_PLANS) return notify(`You can keep up to ${MAX_PLANS} plans. Delete one first.`, { tone: 'warn' })
    const name = copy ? `${copy.name} (copy)` : nextPlanName(state.plans)
    dispatch({ type: 'plan/create', name, picks: copy ? [...copy.picks] : [] })
    notify(copy ? `${name} created` : `${name} created. Add courses to get started.`)
    setMenu(false)
  }
  const doDelete = (p: Plan) => {
    dispatch({ type: 'plan/delete', id: p.id })
    setConfirmDelete(null)
    notify(`${p.name} deleted`)
  }
  const runOptimize = () => {
    if (!plan.picks.length) return notify('Add courses to this plan first', { tone: 'warn' })
    if (!pairs.length) return notify(`${plan.name} has no conflicts`)
    const r = optimize(plan.picks)
    if (!r) return notify('No section combination removes every conflict. Try removing a course.', { tone: 'warn' })
    dispatch({ type: 'plan/setPicks', id: plan.id, picks: r })
    notify(`Resolved ${pairs.length} conflict${pairs.length > 1 ? 's' : ''} by changing sections`)
  }
  const sendToRegistration = () => {
    const enrolled = new Map(state.enrolled.map(p => [p.code, p.sectionId]))
    const adds = plan.picks.filter(p => enrolled.get(p.code) !== p.sectionId)
    const drops = state.enrolled.filter(p => !plan.picks.some(x => x.code === p.code)).map(p => p.code)
    if (!adds.length && !drops.length) return notify(`${plan.name} already matches your registration`)
    dispatch({ type: 'pending/set', pending: { adds, drops } })
    go('adddrop')
    notify('Plan changes loaded. Review them before confirming.')
  }

  return <>
    <PageHead eyebrow="SCHEDULE BUILDER" title="Build a schedule that works" description={`Draft plans for ${TERM.name}. They don’t change your registration until you send one to Add / Drop.`}>
      <Button variant="secondary" icon="sparkle" onClick={runOptimize}>Optimize with AI</Button>
      <Button icon="check" onClick={() => { dispatch({ type: 'plan/save', id: plan.id }); notify(`${plan.name} saved`) }}>Save schedule</Button>
    </PageHead>

    <div className="schedule-toolbar card">
      <div className="plan-tabs" role="tablist">
        {state.plans.map(p => renaming === p.id
          ? <RenameInput key={p.id} initial={p.name} onDone={name => { if (name && name !== p.name) { dispatch({ type: 'plan/rename', id: p.id, name }); notify('Plan renamed') } setRenaming(null) }} />
          : <div key={p.id} className={`plan-tab ${plan.id === p.id ? 'active' : ''}`}>
            <button role="tab" aria-label={state.currentPlanId === p.id ? `${p.name} (current plan)` : p.name} aria-selected={plan.id === p.id} onClick={() => { dispatch({ type: 'plan/select', id: p.id }); setMenu(false) }} onDoubleClick={() => setRenaming(p.id)}>{p.name}{state.currentPlanId === p.id && <span>Current</span>}</button>
            {plan.id === p.id && <div className="tab-menu" ref={menuRef}>
              <button aria-label={`${p.name} options`} aria-expanded={menu} onClick={() => setMenu(m => !m)}><Icon name="dots" size={16} /></button>
              {menu && <div className="dropdown" role="menu">
                <button role="menuitem" onClick={() => { setRenaming(p.id); setMenu(false) }}><Icon name="edit" size={15} /> Rename</button>
                <button role="menuitem" onClick={() => createPlan(p)}><Icon name="copy" size={15} /> Duplicate</button>
                <button role="menuitem" disabled={state.currentPlanId === p.id} onClick={() => { dispatch({ type: 'plan/setCurrent', id: p.id }); setMenu(false); notify(`${p.name} is now your current plan`) }}><Icon name="star" size={15} /> Set as current</button>
                <button role="menuitem" className="danger" disabled={state.plans.length <= 1} title={state.plans.length <= 1 ? 'You need at least one plan' : undefined} onClick={() => { setConfirmDelete(p); setMenu(false) }}><Icon name="trash" size={15} /> Delete plan</button>
              </div>}
            </div>}
          </div>)}
        <button className="add-plan" disabled={state.plans.length >= MAX_PLANS} onClick={() => createPlan()}><Icon name="plus" size={16} /> New plan</button>
      </div>
      <div className="schedule-summary">
        <span><i className="dot indigo-dot" /> {plan.picks.length} course{plan.picks.length === 1 ? '' : 's'}</span>
        <span className={load > TERM.maxCredits ? 'has-conflict' : ''}>{load} credits{load > TERM.maxCredits ? ` (max ${TERM.maxCredits})` : ''}</span>
        <span className={pairs.length ? 'has-conflict' : 'all-clear'}><Icon name={pairs.length ? 'warning' : 'check'} size={15} /> {pairs.length ? `${pairs.length} conflict${pairs.length > 1 ? 's' : ''}` : 'No conflicts'}</span>
      </div>
    </div>

    <div className="builder-layout">
      <div className="card calendar-card">
        <div className="calendar-head"><div />{DAYS.map(d => <b key={d}>{d}</b>)}</div>
        <div className="week-grid">
          <div className="times">{HOURS.map(h => <span key={h}>{h <= 12 ? h : h - 12} {h < 12 ? 'AM' : 'PM'}</span>)}</div>
          {DAYS.map((_, d) => <div className="day-col" key={d}>
            {plan.picks.map(p => ({ p, c: course(p.code), s: section(p) })).filter(x => x.c && x.s && x.s.meeting.days.includes(d)).map(({ p, c, s }) =>
              <button key={p.code} className={`calendar-event ${bad.has(p.code) ? 'conflict' : ''} ${s!.meeting.end - s!.meeting.start < 70 ? 'short' : ''}`} onClick={() => bad.has(p.code) && setAlt(p.code)} title={`${c!.code} · ${meetingLabel(s!.meeting)}`}
                style={{ top: s!.meeting.start - GRID_START, height: s!.meeting.end - s!.meeting.start, background: `${c!.color}1a`, color: c!.color, borderColor: c!.color }}>
                <b>{c!.code}{bad.has(p.code) && ' ⚠'}</b><span>{c!.name}</span><small>{s!.meeting.room}</small>
              </button>)}
          </div>)}
        </div>
        {!plan.picks.length && <div className="calendar-empty"><Icon name="calendar" size={30} /><b>{plan.name} is empty</b><p>Add a course from the panel or browse the catalog.</p></div>}
      </div>

      <aside className="builder-side card">
        <div className="card-head"><div><h3>Courses in {plan.name}</h3><p>{plan.savedAt ? `Saved ${timeAgo(plan.savedAt).toLowerCase()}` : 'Changes are kept automatically'}</p></div></div>
        {plan.picks.map(p => {
          const c = course(p.code)!
          return <div className={`planned-course ${bad.has(p.code) ? 'has-clash' : ''}`} key={p.code}>
            <i style={{ background: c.color }} />
            <div><b>{c.code}{bad.has(p.code) && <Icon name="warning" size={12} className="clash-icon" />}</b><span>{c.name}</span>
              {c.sections.length > 1
                ? <select aria-label={`${c.code} section`} value={p.sectionId} onChange={e => dispatch({ type: 'plan/add', id: plan.id, pick: { code: c.code, sectionId: e.target.value } })}>{c.sections.map(s => <option key={s.id} value={s.id}>Sec {s.number} · {meetingLabel(s.meeting)}{s.seats ? '' : ' (full)'}</option>)}</select>
                : <small className="sec-label">Sec {section(p)?.number} · {section(p) && meetingLabel(section(p)!.meeting)}</small>}
              {bad.has(p.code) && <button className="link-btn" onClick={() => setAlt(p.code)}>Find alternatives</button>}
            </div>
            <small>{c.credits} cr</small>
            <button aria-label={`Remove ${c.code}`} title="Remove from plan" onClick={() => { dispatch({ type: 'plan/remove', id: plan.id, code: c.code }); notify(`${c.code} removed from ${plan.name}`, { action: { label: 'Undo', run: () => dispatch({ type: 'plan/add', id: plan.id, pick: p }) } }) }}><Icon name="trash" size={16} /></button>
          </div>
        })}
        <div className="add-course-panel">
          <h4>Add a course</h4>
          {addable.length ? <div className="add-row">
            <select aria-label="Course to add" value={toAdd} onChange={e => setToAdd(e.target.value)}><option value="">Choose a course…</option>{addable.map(c => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}</select>
            <Button small icon="plus" disabled={!toAdd} onClick={() => {
              const c = course(toAdd)!
              const others = plan.picks
              const s = c.sections.find(x => x.seats > 0 && !others.some(o => section(o) && overlaps(section(o)!.meeting, x.meeting))) ?? c.sections.find(x => x.seats > 0) ?? c.sections[0]
              dispatch({ type: 'plan/add', id: plan.id, pick: { code: c.code, sectionId: s.id } })
              setToAdd('')
              const clash = others.find(o => section(o) && overlaps(section(o)!.meeting, s.meeting))
              notify(clash ? `${c.code} conflicts with ${clash.code}` : `${c.code} added`, clash ? { tone: 'warn', action: { label: 'Find alternatives', run: () => setAlt(c.code) } } : undefined)
            }}>Add</Button>
          </div> : <p>Every eligible course is already in this plan.</p>}
          <button className="link-btn" onClick={() => go('explorer')}>Browse the full catalog</button>
        </div>
        {plan.picks.length > 0 && <div className="side-foot"><Button variant="secondary" icon="swap" onClick={sendToRegistration}>Send to Add / Drop</Button></div>}
      </aside>
    </div>

    {alt && <AlternativesModal code={alt} plan={plan} onClose={() => setAlt(null)} onPick={sectionId => { dispatch({ type: 'plan/add', id: plan.id, pick: { code: alt, sectionId } }); setAlt(null); notify('Section updated') }} onRemove={() => { dispatch({ type: 'plan/remove', id: plan.id, code: alt }); setAlt(null); notify(`${alt} removed from ${plan.name}`) }} />}

    {confirmDelete && <Modal title={`Delete ${confirmDelete.name}?`} icon="warning" onClose={() => setConfirmDelete(null)}>
      <p className="modal-copy">This removes the plan and its {confirmDelete.picks.length} course{confirmDelete.picks.length === 1 ? '' : 's'}. Your official registration is not affected. This can’t be undone.</p>
      {state.currentPlanId === confirmDelete.id && <p className="modal-copy">It’s your current plan, so {state.plans.find(p => p.id !== confirmDelete.id)?.name} will become current.</p>}
      <div className="modal-actions"><Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="danger" icon="trash" onClick={() => doDelete(confirmDelete)}>Delete plan</Button></div>
    </Modal>}
  </>
}

function RenameInput({ initial, onDone }: { initial: string; onDone: (name: string) => void }) {
  const [v, setV] = useState(initial)
  return <input className="rename-input" autoFocus maxLength={24} value={v} aria-label="Plan name" onChange={e => setV(e.target.value)} onFocus={e => e.target.select()}
    onBlur={() => onDone(v.trim())} onKeyDown={e => { if (e.key === 'Enter') onDone(v.trim()); if (e.key === 'Escape') onDone(initial) }} />
}

function AlternativesModal({ code, plan, onClose, onPick, onRemove }: { code: string; plan: Plan; onClose: () => void; onPick: (id: string) => void; onRemove: () => void }) {
  const c = course(code)!
  const current = plan.picks.find(p => p.code === code)
  const others = plan.picks.filter(p => p.code !== code)
  const clashesFor = (sid: string) => others.filter(o => { const s = section(o), me = c.sections.find(x => x.id === sid); return s && me && overlaps(s.meeting, me.meeting) }).map(o => o.code)
  const currentClash = current ? clashesFor(current.sectionId) : []
  const options = c.sections.filter(s => s.id !== current?.sectionId)
  return <Modal title={currentClash.length ? 'Scheduling conflict detected' : `Sections for ${c.code}`} icon={currentClash.length ? 'warning' : 'sparkle'} onClose={onClose}>
    {currentClash.length > 0 && <div className="conflict-banner"><Icon name="warning" /><div><b>{c.code} overlaps with {currentClash.join(', ')}</b><p>Section {section(current!)?.number} meets {meetingLabel(section(current!)!.meeting)}.</p></div></div>}
    <h4 className="modal-sub">Other sections</h4>
    {options.length ? options.map(s => {
      const cl = clashesFor(s.id)
      const ok = !cl.length && s.seats > 0
      return <div className={`alternative-card ${ok ? '' : 'muted'}`} key={s.id}>
        {ok && <div className="recommend-label"><Icon name="check" size={13} /> Fits your plan</div>}
        <div><span>{c.code} · Section {s.number}</span><h3>{c.name}</h3><p>{s.instructor}</p></div>
        <div className="alternative-info"><span><Icon name="calendar" size={16} /> {meetingLabel(s.meeting)}</span><span><Icon name="pin" size={16} /> {s.meeting.room}</span><span className={s.seats ? 'seat-open' : 'seat-full'}><Icon name={s.seats ? 'check' : 'x'} size={16} /> {s.seats ? `${s.seats} seats open` : 'Full'}</span>{cl.length > 0 && <span className="seat-full"><Icon name="warning" size={16} /> Overlaps {cl.join(', ')}</span>}</div>
        <div className="alt-action"><Button small disabled={!s.seats} onClick={() => onPick(s.id)}>Use this section</Button></div>
      </div>
    }) : <p className="modal-copy">{c.code} has only one section this term. Remove it or change the other course’s section to fix the conflict.</p>}
    <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Not now</Button><Button variant="secondary" icon="trash" onClick={onRemove}>Remove {c.code}</Button></div>
  </Modal>
}
