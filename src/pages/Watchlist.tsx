import { bestSection, course, meetingLabel, totalSeats } from '../data'
import { activePlan, useStore } from '../store'
import { Button, Icon, PageHead, useUI } from '../ui'

export default function Watchlist() {
  const { state, dispatch } = useStore()
  const { notify, go } = useUI()
  const plan = activePlan(state)
  const items = state.watchlist.map(w => ({ w, c: course(w.code)! })).filter(x => x.c)

  return <><PageHead eyebrow="SEAT MONITOR" title="Your course watchlist" description="Get notified when a seat opens in a course you’re watching."><Button variant="secondary" icon="search" onClick={() => go('explorer')}>Browse courses</Button></PageHead>
    <div className="watch-summary card"><div className="pulse-dot" /><div><b>Seat monitoring is active</b><p>Alerts follow your notification settings.</p></div><span>{items.length} course{items.length === 1 ? '' : 's'} monitored</span></div>
    <div className="watch-grid">{items.map(({ w, c }) => {
      const seats = totalSeats(c)
      const cap = c.sections.reduce((n, s) => n + s.capacity, 0)
      const planned = plan.picks.some(p => p.code === c.code)
      return <div className="card watch-card" key={c.code}>
        <div className="watch-top"><div className="course-icon" style={{ background: c.color }}><Icon name="book" /></div><button aria-label={`Stop watching ${c.code}`} title="Remove from watchlist" onClick={() => { dispatch({ type: 'watch/toggle', code: c.code }); notify(`${c.code} removed from watchlist`, { action: { label: 'Undo', run: () => dispatch({ type: 'watch/toggle', code: c.code }) } }) }}><Icon name="trash" size={18} /></button></div>
        <span>{c.code}</span><h3>{c.name}</h3><p>{c.sections[0].instructor}</p>
        <div className="watch-details"><span><Icon name="calendar" size={16} />{c.sections.map(s => meetingLabel(s.meeting)).join(' / ')}</span><span><Icon name="user" size={16} />{seats ? `${seats} seats open` : 'Course is full'}</span></div>
        <div className={`seat-meter ${seats ? 'available' : ''}`}><div><b>{seats ? 'Seat available now' : `0 of ${cap} seats`}</b><span>{seats ? `${seats} seat${seats > 1 ? 's' : ''} remain${seats > 1 ? '' : 's'}` : 'You’ll be alerted when one opens'}</span></div>
          {seats > 0 && c.eligible && (planned ? <Button variant="secondary" icon="check" onClick={() => go('schedule')}>In {plan.name}</Button> : <Button onClick={() => { const s = bestSection(c, plan.picks); dispatch({ type: 'plan/add', id: plan.id, pick: { code: c.code, sectionId: s.id } }); notify(`${c.code} added to ${plan.name}`, { action: { label: 'View plan', run: () => go('schedule') } }) }}>Add to plan</Button>)}</div>
        <label className="alert-toggle"><span><Icon name="bell" size={17} />Seat availability alerts</span><input type="checkbox" checked={w.alerts} onChange={e => { dispatch({ type: 'watch/alerts', code: c.code, on: e.target.checked }); notify(e.target.checked ? `Alerts on for ${c.code}` : `Alerts paused for ${c.code}`) }} /><i /></label>
        {w.alerts && !state.notifSettings.seat && <p className="hint">Seat alerts are off in your notification settings.</p>}
      </div>
    })}</div>
    {!items.length && <div className="empty card"><Icon name="eye" size={36} /><h3>Your watchlist is empty</h3><p>Browse the catalog and watch a full course to receive alerts.</p><div style={{ marginTop: 14 }}><Button variant="secondary" icon="search" onClick={() => go('explorer')}>Browse courses</Button></div></div>}
  </>
}
