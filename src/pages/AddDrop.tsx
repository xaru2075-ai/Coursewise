import { useState } from 'react'
import { COURSES, TERM, conflicts, course, credits, daysUntil, meetingLabel, overlaps, section, type Pick } from '../data'
import { useStore } from '../store'
import { cloud } from '../supabase'
import { confirmRegistration, loadCatalog } from '../cloud'
import { Button, Icon, Modal, PageHead, useUI } from '../ui'

export default function AddDrop() {
  const { state, dispatch } = useStore()
  const { notify, go } = useUI()
  const [confirm, setConfirm] = useState(false)
  const [ack, setAck] = useState(false)
  const [adding, setAdding] = useState(false)
  const { adds, drops } = state.pending

  const open = daysUntil(TERM.addDropDeadline) > 0
  const current = credits(state.enrolled)
  const changed = new Set([...drops, ...adds.map(a => a.code)])
  const result: Pick[] = [...state.enrolled.filter(p => !changed.has(p.code)), ...adds]
  const newLoad = credits(result)
  const resultConflicts = conflicts(result)
  const fullAdds = adds.filter(a => (section(a)?.seats ?? 0) === 0)
  const hasChanges = adds.length > 0 || drops.length > 0
  const checks = [
    { ok: newLoad <= TERM.maxCredits, text: newLoad <= TERM.maxCredits ? 'Within credit limit' : `Over the ${TERM.maxCredits}-credit limit` },
    { ok: !resultConflicts.length, text: resultConflicts.length ? `${resultConflicts.map(c => c.join(' ↔ ')).join(', ')} overlap` : 'No schedule conflicts' },
    { ok: newLoad >= TERM.minCredits, text: newLoad >= TERM.minCredits ? 'Minimum full-time load maintained' : `Below the ${TERM.minCredits}-credit full-time minimum` },
    { ok: !fullAdds.length, text: fullAdds.length ? `${fullAdds.map(a => a.code).join(', ')} has no open seats` : 'Seats available for new courses' },
  ]
  const blocking = !open || !checks[0].ok || !checks[1].ok || !checks[3].ok // the minimum load is a warning only

  const [submitting, setSubmitting] = useState(false)
  const submit = async () => {
    if (!cloud) {
      dispatch({ type: 'registration/confirm' })
      setConfirm(false); setAck(false)
      return notify('Registration changes confirmed')
    }
    setSubmitting(true)
    try {
      // The server re-checks deadline, seats, prerequisites, credit limit and conflicts, then updates seat counts.
      const enrolled = await confirmRegistration(adds, drops)
      dispatch({ type: 'registration/confirm' })
      dispatch({ type: 'registration/set', enrolled })
      setConfirm(false); setAck(false)
      notify('Registration changes confirmed')
    } catch (e) {
      notify((e as Error).message, { tone: 'warn' })
    } finally {
      setSubmitting(false)
      await loadCatalog().catch(() => { /* keep showing the last catalog */ })
      dispatch({ type: 'catalog/refreshed' })
    }
  }

  return <>
    <PageHead eyebrow="REGISTRATION" title="Add / Drop Center" description="Review eligibility and preview every change before you confirm."><div className={`deadline-pill ${open ? '' : 'closed'}`}><Icon name="clock" size={17} /><div><span>{open ? 'Deadline' : 'Add/drop closed'}</span><b>{TERM.addDropDeadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · 11:59 PM</b></div></div></PageHead>
    {open
      ? <div className="registration-banner"><div><Icon name="check" /><div><b>You’re eligible to make registration changes</b><p>No holds on your account · Maximum {TERM.maxCredits} credits</p></div></div><span>{current} / {TERM.maxCredits} credits</span></div>
      : <div className="registration-banner closed"><div><Icon name="warning" /><div><b>The add/drop period has ended</b><p>Contact the Registrar’s Office for late changes.</p></div></div><span>{current} / {TERM.maxCredits} credits</span></div>}
    <div className="adddrop-layout">
      <div><div className="section-title"><div><h3>Currently enrolled</h3><p>{state.enrolled.length} course{state.enrolled.length === 1 ? '' : 's'} · {current} credits</p></div><Button variant="secondary" icon="plus" disabled={!open} onClick={() => setAdding(true)}>Add a course</Button></div>
        <div className="enrolled-list">
          {state.enrolled.map(p => {
            const c = course(p.code)!, s = section(p)!, dropping = drops.includes(c.code)
            const swap = adds.find(a => a.code === c.code)
            return <div className={`card enrolled-row ${dropping ? 'dropping' : ''}`} key={c.code}><i style={{ background: c.color }} /><div className="enrolled-name"><span>{c.code} · Sec {s.number}</span><b>{c.name}</b><small>{s.instructor}</small></div><div className="enrolled-time"><span><Icon name="calendar" size={15} />{meetingLabel(s.meeting)}</span><small>{c.credits} credits</small></div>{swap ? <span className="check-ok warn-text"><Icon name="swap" size={14} /> Switching to Sec {section(swap)?.number}</span> : <span className="check-ok"><Icon name="check" size={14} /> Requirements met</span>}<Button variant={dropping ? 'secondary' : 'ghost'} disabled={!open} icon={dropping ? 'plus' : 'trash'} onClick={() => dispatch({ type: 'pending/toggleDrop', code: c.code })}>{dropping ? 'Keep' : 'Drop'}</Button></div>
          })}
          {!state.enrolled.length && <div className="empty card"><Icon name="book" size={30} /><h3>You’re not enrolled in any course</h3><p>Use “Add a course” to start your registration.</p></div>}
        </div></div>
      <aside className="card change-summary"><div className="card-head"><div><h3>Change summary</h3><p>Preview your registration</p></div>{hasChanges && <button className="text-btn" onClick={() => dispatch({ type: 'pending/set', pending: { adds: [], drops: [] } })}>Discard</button>}</div>
        {hasChanges ? <>
          {adds.map(a => { const enrolledAlready = state.enrolled.some(e => e.code === a.code); return <div className="change-item" key={'a' + a.code}><span className={enrolledAlready ? 'swap-label' : 'add-label'}>{enrolledAlready ? 'SWITCH' : 'ADD'}</span><div><b>{a.code} · Sec {section(a)?.number}</b><p>{course(a.code)?.name}</p></div><button aria-label={`Remove ${a.code} from changes`} onClick={() => dispatch({ type: 'pending/removeAdd', code: a.code })}><Icon name="x" size={16} /></button></div> })}
          {drops.filter(d => !adds.some(a => a.code === d)).map(code => <div className="change-item" key={'d' + code}><span className="drop-label">DROP</span><div><b>{code}</b><p>{course(code)?.name}</p></div><button aria-label={`Keep ${code}`} onClick={() => dispatch({ type: 'pending/toggleDrop', code })}><Icon name="x" size={16} /></button></div>)}
          <div className="credit-change"><span>Current load<b>{current} credits</b></span><Icon name="arrow" /><span>New load<b>{newLoad} credits</b></span></div>
          <div className="checklist">{checks.map(c => <p key={c.text} className={c.ok ? '' : 'bad'}><Icon name={c.ok ? 'check' : 'warning'} /> {c.text}</p>)}</div>
          <Button disabled={blocking} title={blocking ? 'Fix the issues above first' : undefined} onClick={() => setConfirm(true)}>Preview & confirm</Button>
        </> : <div className="no-changes"><Icon name="layers" size={32} /><h4>No pending changes</h4><p>Add or drop a course, or send a plan from the Schedule Builder.</p><button className="link-btn" onClick={() => go('schedule')}>Open Schedule Builder</button></div>}
      </aside>
    </div>
    {adding && <AddCourseModal enrolled={result} onClose={() => setAdding(false)} onAdd={p => { dispatch({ type: 'pending/add', pick: p }); setAdding(false); notify(`${p.code} added to pending changes`) }} />}
    {confirm && <Modal title="Confirm registration changes" onClose={() => setConfirm(false)}>
      <p className="modal-copy">Please review your changes. This will update your official {TERM.name} registration.</p>
      {adds.map(a => <div className="confirm-row" key={'a' + a.code}><span className="add-label">{state.enrolled.some(e => e.code === a.code) ? 'SWITCH' : 'ADD'}</span><b>{a.code} · {course(a.code)?.name} · Sec {section(a)?.number}</b></div>)}
      {drops.filter(d => !adds.some(a => a.code === d)).map(code => <div className="confirm-row" key={code}><span>DROP</span><b>{code} · {course(code)?.name}</b></div>)}
      {newLoad < TERM.minCredits && <div className="form-error"><Icon name="warning" size={14} /> Your load will be {newLoad} credits, below full-time status ({TERM.minCredits}).</div>}
      <label className="ack"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} /> I understand this will update my official schedule.</label>
      <div className="modal-actions"><Button variant="ghost" onClick={() => setConfirm(false)}>Go back</Button><Button variant="danger" disabled={!ack || submitting} onClick={() => void submit()}>{submitting ? 'Confirming…' : 'Confirm changes'}</Button></div>
    </Modal>}
  </>
}

function AddCourseModal({ enrolled, onClose, onAdd }: { enrolled: Pick[]; onClose: () => void; onAdd: (p: Pick) => void }) {
  const options = COURSES.filter(c => c.eligible && !enrolled.some(e => e.code === c.code))
  const [code, setCode] = useState(options[0]?.code ?? '')
  const c = course(code)
  const [sid, setSid] = useState(c?.sections.find(s => s.seats > 0)?.id ?? c?.sections[0]?.id ?? '')
  const s = c?.sections.find(x => x.id === sid)
  const clash = s ? enrolled.filter(e => { const es = section(e); return es && overlaps(es.meeting, s.meeting) }).map(e => e.code) : []
  return <Modal title="Add a course" onClose={onClose}>
    {options.length ? <>
      <div className="form-grid modal-form">
        <label>Course<select value={code} onChange={e => { setCode(e.target.value); const nc = course(e.target.value); setSid(nc?.sections.find(x => x.seats > 0)?.id ?? nc?.sections[0]?.id ?? '') }}>{options.map(o => <option key={o.code} value={o.code}>{o.code} · {o.name}</option>)}</select></label>
        <label>Section<select value={sid} onChange={e => setSid(e.target.value)}>{c?.sections.map(x => <option key={x.id} value={x.id}>Sec {x.number} · {meetingLabel(x.meeting)} · {x.seats ? `${x.seats} open` : 'Full'}</option>)}</select></label>
      </div>
      {s && <div className="detail-grid"><div><span>Instructor</span><b>{s.instructor}</b></div><div><span>Room</span><b>{s.meeting.room}</b></div><div><span>Credits</span><b>{c!.credits}</b></div><div><span>Seats</span><b className={s.seats ? 'good' : 'bad'}>{s.seats ? `${s.seats} of ${s.capacity} open` : 'Full: join the watchlist'}</b></div></div>}
      {clash.length > 0 && <div className="form-error"><Icon name="warning" size={14} /> Overlaps {clash.join(', ')}. Drop it or choose another section.</div>}
    </> : <p className="modal-copy">You’re already enrolled in every course you’re eligible for this term.</p>}
    <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button icon="plus" disabled={!s || !s.seats} onClick={() => s && onAdd({ code, sectionId: s.id })}>Add to changes</Button></div>
  </Modal>
}
