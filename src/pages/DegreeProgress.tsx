import { useState } from 'react'
import { COURSES, TOTAL_CREDITS, credits, shortProgram } from '../data'
import { useStore } from '../store'
import { Button, Icon, Modal, PageHead, useUI } from '../ui'

const CIRC = 2 * Math.PI * 50

export default function DegreeProgress() {
  const { state } = useStore()
  const { go } = useUI()
  const [audit, setAudit] = useState(false)
  const st = state.student
  const done = st.completedCredits
  const synced = st.requirements.every(r => r.done != null)
  const inProgress = credits(state.enrolled)
  const remaining = Math.max(0, TOTAL_CREDITS - done - inProgress)
  const pct = Math.min(100, Math.round((done / TOTAL_CREDITS) * 100))
  const semestersLeft = 1 + Math.ceil(remaining / 15) // current term + future terms at 15 cr
  const recs = COURSES.filter(c => c.eligible && !state.enrolled.some(e => e.code === c.code)).slice(0, 3)

  return <><PageHead eyebrow={st.program.toUpperCase()} title="Your degree progress" description={`${shortProgram(st.program)} · ${st.catalog} · ${st.year}`}><Button variant="secondary" icon="book" onClick={() => setAudit(true)}>View degree audit</Button></PageHead>
    <div className="progress-hero card"><div className="progress-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" /><circle className="ring-fill" cx="60" cy="60" r="50" style={{ strokeDasharray: CIRC, strokeDashoffset: CIRC * (1 - Math.min(1, done / TOTAL_CREDITS)) }} /></svg><div><b>{pct}%</b><span>complete</span></div></div>
      <div><h2>{done} of {TOTAL_CREDITS} credits completed</h2><p>You have {Math.max(0, TOTAL_CREDITS - done)} credits to go, {inProgress} of them in progress this term. At 15 credits per term you’ll finish in {semestersLeft} semester{semestersLeft > 1 ? 's' : ''}, including this one.</p><div className="progress-facts"><span><b>{done}</b>Completed</span><span><b>{inProgress}</b>In progress</span><span><b>{remaining}</b>Remaining</span></div></div>
      <div className="graduation-card"><Icon name="graduation" size={28} /><span>Semesters remaining</span><b>{semestersLeft}</b><small>Including the current term</small></div></div>
    <div className="progress-layout"><div className="card requirements"><div className="card-head"><div><h3>Requirement groups</h3><p>Progress toward your degree</p></div></div>{st.requirements.map(r => { const p = r.done == null ? 0 : Math.round((r.done / r.total) * 100); return <div className="requirement" key={r.name}><div><b>{r.name}</b><span>{r.done == null ? `${r.total} credits required` : `${r.done} of ${r.total} credits`}</span></div><div className="req-bar"><i style={{ width: `${p}%`, background: r.color }} /></div><strong style={{ color: r.color }}>{r.done == null ? '—' : `${p}%`}</strong></div> })}{!synced && <p className="sync-note"><Icon name="clock" size={14} /> Group progress appears once your transcript is synced from the Registrar.</p>}</div>
      <div className="card recommendations"><div className="card-head"><div><h3>Recommended next</h3><p>Eligible courses you’re not enrolled in</p></div></div>{recs.map((c, i) => <div className="rec-course" key={c.code}><span>{i + 1}</span><div><small>{c.code}</small><b>{c.name}</b><p>{c.code === 'CSC 4301' && st.goal === 'AI concentration' ? 'Required for AI concentration' : c.dept === 'Computer Science' ? 'Counts toward CS core or electives' : 'Counts toward general education'}</p></div><button aria-label={`Find ${c.code} in the catalog`} onClick={() => go('explorer', { query: c.code })}><Icon name="arrow" size={17} /></button></div>)}{!recs.length && <p className="empty-line">You’re enrolled in every eligible course this term.</p>}</div></div>
    {audit && <Modal title="Degree audit" icon="book" onClose={() => setAudit(false)}>
      <p className="modal-copy">{state.profile.firstName} {state.profile.lastName} · {st.id} · {st.program} ({st.catalog})</p>
      <table className="audit-table"><thead><tr><th>Requirement</th><th>Done</th><th>Required</th><th>Status</th></tr></thead><tbody>
        {st.requirements.map(r => <tr key={r.name}><td>{r.name}</td><td>{r.done ?? '—'}</td><td>{r.total}</td><td className={r.done != null && r.done >= r.total ? 'good' : ''}>{r.done == null ? 'Not synced' : r.done >= r.total ? 'Complete' : `${r.total - r.done} cr left`}</td></tr>)}
        <tr className="total"><td>Total</td><td>{done}</td><td>{TOTAL_CREDITS}</td><td>{inProgress} cr in progress</td></tr>
      </tbody></table>
      <p className="modal-copy fine">Unofficial audit for planning only. Your official audit is issued by the Registrar.</p>
      <div className="modal-actions"><Button variant="ghost" onClick={() => setAudit(false)}>Close</Button><Button variant="secondary" icon="printer" onClick={() => window.print()}>Print</Button></div>
    </Modal>}
  </>
}
