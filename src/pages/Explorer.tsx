import { useEffect, useMemo, useRef, useState } from 'react'
import { COURSES, TERM, bestSection, course as findCourse, meetingLabel, overlaps, section, totalSeats, type Course, type Section } from '../data'
import { activePlan, useStore } from '../store'
import { Button, Icon, Modal, PageHead, useUI } from '../ui'

type Sort = 'match' | 'code' | 'seats' | 'credits'
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function Explorer() {
  const { state, dispatch } = useStore()
  const { notify, go, param } = useUI()
  const [search, setSearch] = useState(param)
  const [dept, setDept] = useState('All departments')
  const [time, setTime] = useState('Any schedule')
  const [instructor, setInstructor] = useState('All instructors')
  const [available, setAvailable] = useState(false)
  const [sort, setSort] = useState<Sort>('match')
  const [detail, setDetail] = useState<Course | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const plan = activePlan(state)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const depts = [...new Set(COURSES.map(c => c.dept))]
  const instructors = [...new Set(COURSES.flatMap(c => c.sections.map(s => s.instructor)))].sort()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = COURSES.filter(c => {
      const text = (c.name + ' ' + c.code + ' ' + c.sections.map(s => s.instructor).join(' ')).toLowerCase()
      const timeOk = time === 'Any schedule' || c.sections.some(s => (time === 'Morning' ? s.meeting.start < 12 * 60 : s.meeting.start >= 12 * 60))
      return (!q || text.includes(q))
        && (dept === 'All departments' || c.dept === dept)
        && (instructor === 'All instructors' || c.sections.some(s => s.instructor === instructor))
        && (!available || totalSeats(c) > 0)
        && timeOk
    })
    const score = (c: Course) => (c.eligible ? 2 : 0) + (totalSeats(c) > 0 ? 1 : 0)
    return [...list].sort((a, b) =>
      sort === 'code' ? a.code.localeCompare(b.code)
        : sort === 'seats' ? totalSeats(b) - totalSeats(a)
          : sort === 'credits' ? b.credits - a.credits
            : score(b) - score(a) || a.code.localeCompare(b.code))
  }, [search, dept, time, instructor, available, sort])

  const inPlan = (code: string) => plan.picks.some(p => p.code === code)
  const watching = (code: string) => state.watchlist.some(w => w.code === code)

  const addToPlan = (c: Course, s?: Section) => {
    const chosen = s ?? bestSection(c, plan.picks)
    const others = plan.picks.filter(p => p.code !== c.code)
    const clash = others.find(p => { const ss = section(p); return ss && overlaps(ss.meeting, chosen.meeting) })
    dispatch({ type: 'plan/add', id: plan.id, pick: { code: c.code, sectionId: chosen.id } })
    if (clash) notify(`${c.code} added to ${plan.name}, but it overlaps ${clash.code}`, { tone: 'warn', action: { label: 'Resolve', run: () => go('schedule') } })
    else notify(`${c.code} · Section ${chosen.number} added to ${plan.name}`, { action: { label: 'View plan', run: () => go('schedule') } })
  }
  const toggleWatch = (c: Course) => {
    const on = watching(c.code)
    dispatch({ type: 'watch/toggle', code: c.code })
    notify(on ? `${c.code} removed from watchlist` : `${c.code} added to watchlist`)
  }
  const resetFilters = () => { setSearch(''); setDept('All departments'); setTime('Any schedule'); setInstructor('All instructors'); setAvailable(false) }

  return <>
    <PageHead eyebrow="COURSE CATALOG" title="Find your next course" description={`Search the ${TERM.name} catalog. Courses you add go to ${plan.name}.`}><Button variant="secondary" icon="eye" onClick={() => go('watchlist')}>My watchlist {state.watchlist.length > 0 && <span className="count">{state.watchlist.length}</span>}</Button></PageHead>
    <div className="card filter-card">
      <div className="search-box"><Icon name="search" /><input ref={searchRef} aria-label="Search courses" placeholder="Search by course, code, or instructor…" value={search} onChange={e => setSearch(e.target.value)} />{search ? <button className="clear-btn" aria-label="Clear search" onClick={() => setSearch('')}><Icon name="x" size={15} /></button> : <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>}</div>
      <div className="filters">
        <label>Department<select value={dept} onChange={e => setDept(e.target.value)}><option>All departments</option>{depts.map(d => <option key={d}>{d}</option>)}</select></label>
        <label>Schedule<select value={time} onChange={e => setTime(e.target.value)}><option>Any schedule</option><option>Morning</option><option>Afternoon</option></select></label>
        <label>Instructor<select value={instructor} onChange={e => setInstructor(e.target.value)}><option>All instructors</option>{instructors.map(i => <option key={i}>{i}</option>)}</select></label>
        <label className="check-filter"><input type="checkbox" checked={available} onChange={e => setAvailable(e.target.checked)} /><span /> Available seats only</label>
      </div>
    </div>
    <div className="results-head"><p><b>{filtered.length} course{filtered.length === 1 ? '' : 's'}</b> match your filters</p><label className="sort-select"><Icon name="sliders" size={16} /> Sort:<select value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="match">Best match</option><option value="code">Course code</option><option value="seats">Most seats</option><option value="credits">Most credits</option></select></label></div>
    <div className="course-list">
      {filtered.map(c => {
        const seats = totalSeats(c)
        const s0 = c.sections[0]
        return <div className="card course-card" key={c.code}>
          <div className="course-color" style={{ background: c.color }} /><div className="course-main"><div className="course-top"><span>{c.code}</span><span className={`status ${c.eligible ? 'eligible' : 'blocked'}`}><Icon name={c.eligible ? 'check' : 'warning'} size={12} />{c.eligible ? 'Eligible' : 'Prerequisite needed'}</span>{inPlan(c.code) && <span className="status in-plan"><Icon name="calendar" size={12} />In {plan.name}</span>}</div><h3>{c.name}</h3><p>{s0.instructor}{c.sections.length > 1 ? ` · ${c.sections.length} sections` : ''}</p><div className="course-meta"><span><Icon name="calendar" size={15} />{c.sections.map(s => meetingLabel(s.meeting)).join(' / ')}</span><span><Icon name="book" size={15} />{c.credits} credits</span><span><Icon name="layers" size={15} />Prereq: {c.prereq}</span></div></div>
          <div className="course-side"><div className={seats ? 'seats open' : 'seats full'}><b>{seats || 'Full'}</b><span>{seats ? 'seats available' : '0 seats available'}</span></div><div>
            <Button variant="ghost" onClick={() => setDetail(c)}>Details</Button>
            {seats && c.eligible
              ? inPlan(c.code) ? <Button variant="secondary" icon="check" onClick={() => go('schedule')}>In plan</Button> : <Button icon="plus" onClick={() => addToPlan(c)}>Add to plan</Button>
              : <Button variant="secondary" icon="eye" onClick={() => toggleWatch(c)}>{watching(c.code) ? 'Watching' : 'Watch'}</Button>}
          </div></div>
        </div>
      })}
      {!filtered.length && <div className="empty card"><Icon name="search" size={34} /><h3>No courses found</h3><p>Try clearing a filter or using a broader search term.</p><div style={{ marginTop: 14 }}><Button variant="secondary" onClick={resetFilters}>Clear all filters</Button></div></div>}
    </div>
    {detail && <CourseDetail c={detail} onClose={() => setDetail(null)} onAdd={s => { addToPlan(detail, s); setDetail(null) }} onWatch={() => toggleWatch(detail)} watching={watching(detail.code)} currentSection={plan.picks.find(p => p.code === detail.code)?.sectionId} planName={plan.name} />}
  </>
}

function CourseDetail({ c, onClose, onAdd, onWatch, watching, currentSection, planName }: { c: Course; onClose: () => void; onAdd: (s: Section) => void; onWatch: () => void; watching: boolean; currentSection?: string; planName: string }) {
  const { state } = useStore()
  const plan = activePlan(state)
  return <Modal title={`${c.code} · ${c.name}`} onClose={onClose}>
    <p className="modal-copy">{c.description}</p>
    <div className="detail-grid"><div><span>Department</span><b>{c.dept}</b></div><div><span>Credits</span><b>{c.credits} credits</b></div><div><span>Prerequisite</span><b>{c.prereq}</b></div><div><span>Eligibility</span><b className={c.eligible ? 'good' : 'bad'}>{c.eligible ? 'Requirements met' : 'Prerequisite not completed'}</b></div></div>
    <h4 className="modal-sub">Sections</h4>
    <div className="section-list">{c.sections.map(s => {
      const clash = plan.picks.filter(p => p.code !== c.code).map(p => ({ p, ss: section(p) })).find(x => x.ss && overlaps(x.ss.meeting, s.meeting))
      const chosen = currentSection === s.id
      return <div className="section-row" key={s.id}>
        <div><b>Section {s.number}</b><span>{meetingLabel(s.meeting)} · {s.meeting.room}</span><span>{s.instructor}</span></div>
        <div className="section-flags"><em className={s.seats ? 'ok' : 'bad'}>{s.seats ? `${s.seats}/${s.capacity} open` : 'Full'}</em>{clash && <em className="warn">Overlaps {findCourse(clash.p.code)?.code}</em>}</div>
        {chosen ? <span className="chosen"><Icon name="check" size={14} /> In {planName}</span> : <Button small disabled={!s.seats || !c.eligible} onClick={() => onAdd(s)}>{currentSection ? 'Switch' : 'Add'}</Button>}
      </div>
    })}</div>
    <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="secondary" icon="eye" onClick={onWatch}>{watching ? 'Stop watching' : 'Watch course'}</Button></div>
  </Modal>
}
