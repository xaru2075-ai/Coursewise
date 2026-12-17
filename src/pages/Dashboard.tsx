import { TOTAL_CREDITS, TERM, conflicts, course, credits, daysUntil, fmtTime, section, timeAgo, DAYS } from '../data'
import { activePlan, useStore } from '../store'
import { Button, Icon, PageHead, notifIcon, useUI } from '../ui'

function greeting(h = new Date().getHours()) { return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }

export default function Dashboard() {
  const { state, dispatch } = useStore()
  const { go, openNotifications } = useUI()
  const load = credits(state.enrolled)
  const st = state.student
  const pct = Math.min(100, Math.round((st.completedCredits / TOTAL_CREDITS) * 100))
  const left = daysUntil(TERM.addDropDeadline)
  const plan = activePlan(state)
  const planConflicts = conflicts(plan.picks)

  // Today's classes, or the next weekday that has classes.
  const now = new Date()
  const todayIdx = (now.getDay() + 6) % 7 // Mon=0
  const classesOn = (d: number) => state.enrolled.map(p => ({ p, c: course(p.code)!, s: section(p)! })).filter(x => x.c && x.s && x.s.meeting.days.includes(d)).sort((a, b) => a.s.meeting.start - b.s.meeting.start)
  const order = todayIdx < 5 ? [0, 1, 2, 3, 4].map(k => (todayIdx + k) % 5) : [0, 1, 2, 3, 4]
  const dayIdx = order.find(d => classesOn(d).length) ?? order[0]
  const isToday = dayIdx === todayIdx
  const day = classesOn(dayIdx)
  const recent = state.notifications.slice(0, 3)

  return <>
    <PageHead eyebrow={TERM.name.toUpperCase()} title={`${greeting()}, ${state.profile.firstName}`} description="Here’s what’s happening with your academic plan today."><Button variant="secondary" icon="calendar" onClick={() => go('schedule')}>View my schedule</Button></PageHead>
    <section className="stats-grid">
      <div className="stat-card"><div className="stat-icon indigo"><Icon name="book" /></div><div><span>Enrolled credits</span><b>{load} <small>/ {TERM.maxCredits} max</small></b><div className="mini-progress"><i style={{ width: `${Math.min(100, (load / TERM.maxCredits) * 100)}%` }} /></div></div></div>
      <div className="stat-card"><div className="stat-icon green"><Icon name="graduation" /></div><div><span>Degree progress</span><b>{pct}%</b><div className="mini-progress green-bar"><i style={{ width: `${pct}%` }} /></div></div></div>
      <div className="stat-card deadline"><div className="stat-icon coral"><Icon name="clock" /></div><div><span>Add/drop deadline</span><b>{left > 0 ? `${left} day${left === 1 ? '' : 's'}` : 'Closed'}</b><small>{TERM.addDropDeadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div></div>
      <div className="stat-card"><div className="stat-icon lavender"><Icon name="chart" /></div><div><span>Cumulative GPA</span><b>{st.gpa != null ? st.gpa.toFixed(2) : '—'}</b><small>{st.gpa != null ? st.standing ?? '' : 'Available after your first term'}</small></div></div>
    </section>
    <section className="dashboard-grid">
      <div className="card schedule-card">
        <div className="card-head"><div><h3>{isToday ? 'Today’s schedule' : 'Upcoming classes'}</h3><p>{isToday ? now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : `Next class day: ${DAYS[dayIdx]}`}</p></div><button className="text-btn" onClick={() => go('schedule')}>Full schedule <Icon name="arrow" size={14} /></button></div>
        <div className="timeline">
          {day.map((x, i) => {
            const next = day[i + 1]
            const gap = next ? next.s.meeting.start - x.s.meeting.end : 0
            return <div key={x.p.code} style={{ display: 'contents' }}>
              <div className="time">{fmtTime(x.s.meeting.start)}<div className="line" /></div>
              <div className="class-row" style={{ background: `${x.c.color}14`, borderColor: x.c.color }}><div><span style={{ color: x.c.color }}>{x.c.code}</span><h4>{x.c.name}</h4><p><Icon name="pin" size={13} /> {x.s.meeting.room}</p></div><b>{fmtTime(x.s.meeting.start)}–{fmtTime(x.s.meeting.end)}</b></div>
              {gap >= 60 && <><div className="time">{fmtTime(x.s.meeting.end)}<div className="line" /></div><div className="free-slot"><span>{Math.floor(gap / 60)}h{gap % 60 ? ` ${gap % 60}m` : ''} free</span><button onClick={() => go('assistant')}>Ask AI how to use this time</button></div></>}
            </div>
          })}
          {!day.length && <p className="empty-line">No classes scheduled. Add courses in the Add / Drop Center.</p>}
        </div>
      </div>
      <div className="card activity-card">
        <div className="card-head"><div><h3>Updates for you</h3><p>Important registration activity</p></div><button className="text-btn" onClick={openNotifications}>View all <Icon name="arrow" size={14} /></button></div>
        {recent.map(n => <div className="update" key={n.id}><div className={`update-icon ${notifIcon[n.kind].cls}`}><Icon name={notifIcon[n.kind].icon} /></div><div><b>{!n.read && <i className="unread-dot" />}{n.title}</b><p>{n.body}</p><span>{timeAgo(n.at)}</span></div>{n.link && <button onClick={() => { dispatch({ type: 'notif/read', id: n.id }); go(n.link!) }}>View</button>}</div>)}
        {!recent.length && <div className="no-changes"><Icon name="bell" size={28} /><h4>You’re all caught up</h4><p>New seat alerts and deadlines will show up here.</p></div>}
      </div>
    </section>
    <section className="card quick-plan"><div>
      {planConflicts.length
        ? <><h2>Your draft {plan.name} has {planConflicts.length} scheduling conflict{planConflicts.length > 1 ? 's' : ''}.</h2><p>{planConflicts.map(([a, b]) => `${a} overlaps ${b}`).join(' · ')}. Let CourseWise find a section that fits. Your official registration isn’t affected.</p><Button variant="secondary" onClick={() => go('schedule')}>Resolve conflicts</Button></>
        : !plan.picks.length
          ? <><h2>Start planning your {TERM.name} semester.</h2><p>Add courses to {plan.name}, and CourseWise will check conflicts and credit limits as you go.</p><Button variant="secondary" onClick={() => go('explorer')}>Browse courses</Button></>
          : <><h2>Your draft {plan.name} is conflict-free.</h2><p>Draft: {plan.picks.length} courses · {credits(plan.picks)} credits. Registered now: {state.enrolled.length} courses · {load} credits. Send the draft to Add / Drop when you’re ready to register it.</p><Button variant="secondary" onClick={() => go('assistant')}>Get recommendations</Button></>}
    </div></section>
  </>
}
