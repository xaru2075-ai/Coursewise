// Catalog, term configuration and pure scheduling helpers.
// Replace this file's data with your SIS/API responses when the backend is ready.

export type Page = 'dashboard' | 'explorer' | 'schedule' | 'adddrop' | 'progress' | 'watchlist' | 'assistant' | 'profile'

export interface Meeting { days: number[]; start: number; end: number; room: string } // days: 0=Mon … 4=Fri, times in minutes from midnight
export interface Section { id: string; number: string; instructor: string; meeting: Meeting; seats: number; capacity: number }
export interface Course { code: string; name: string; dept: string; credits: number; prereq: string; eligible: boolean; color: string; description: string; sections: Section[] }
export interface Pick { code: string; sectionId: string }

export let TERM = {
  name: 'Spring 2027',
  addDropDeadline: new Date('2027-01-22T23:59:00'),
  maxCredits: 18,
  minCredits: 12,
}

export const TOTAL_CREDITS = 120

export const PROGRAMS = [
  'B.S. Computer Science',
  'B.S. Engineering & Management Science',
  'B.S. General Engineering',
  'B.B.A. Business Administration',
  'B.A. Communication Studies',
  'B.A. International Studies',
  'B.A. Human Resource Development',
] as const
export const YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior'] as const

export interface Requirement { name: string; done: number | null; total: number; color: string }
export interface StudentRecord {
  id: string
  program: string
  year: string
  catalog: string
  standing: string | null
  advisor: string | null
  gpa: number | null
  completedCredits: number
  goal: string | null
  requirements: Requirement[]
}

const REQ_COLORS = ['#2F6B57', '#3E6A8A', '#7A6A2F', '#A35A3A']
export function requirementsFor(program: string): Requirement[] {
  const groups: [string, number][] = program === 'B.S. Computer Science'
    ? [['Computer Science Core', 42], ['Mathematics & Science', 24], ['General Education', 36], ['Major Electives', 18]]
    : [['Major Core', 45], ['Major Electives', 15], ['General Education', 36], ['Free Electives', 24]]
  // done = null until the transcript is synced from the Registrar
  return groups.map(([name, total], i) => ({ name, done: null, total, color: REQ_COLORS[i] }))
}
export const shortProgram = (program: string) => program.replace(/^B\.[A-Z.]+\s+/, '')

/** Demo student used by the seeded demo account. */
export const DEMO_STUDENT: StudentRecord = {
  id: 'AUI-2024-1847',
  program: 'B.S. Computer Science',
  year: 'Junior',
  catalog: '2024 catalog',
  standing: 'Good standing',
  advisor: 'Dr. Hicham Berrada',
  gpa: 3.62,
  completedCredits: 87,
  goal: 'AI concentration',
  requirements: [
    { name: 'Computer Science Core', done: 36, total: 42, color: '#2F6B57' },
    { name: 'Mathematics & Science', done: 24, total: 24, color: '#3E6A8A' },
    { name: 'General Education', done: 21, total: 36, color: '#7A6A2F' },
    { name: 'Major Electives', done: 6, total: 18, color: '#A35A3A' },
  ],
}

const m = (days: number[], start: string, end: string, room: string): Meeting => ({ days, start: toMin(start), end: toMin(end), room })
function toMin(t: string) { const [h, mm] = t.split(':').map(Number); return h * 60 + mm }

export let COURSES: Course[] = [
  { code: "CSC 1401", name: "Computer Programming", dept: "Computer Science", credits: 3, prereq: "None", eligible: true, color: '#2F6B57',
    description: "Problem solving and programming fundamentals in Python: control flow, functions, data structures and testing.",
    sections: [
      { id: 'CSC1401-01', number: '01', instructor: "Dr. Hamid Ouali", meeting: m([0, 2], '08:30', '09:50', "Building 7 \u00b7 Room 104"), seats: 6, capacity: 35 },
      { id: 'CSC1401-02', number: '02', instructor: "Dr. Hamid Ouali", meeting: m([1, 3], '13:00', '14:20', "Building 7 \u00b7 Room 104"), seats: 12, capacity: 35 },
    ] },
  { code: "CSC 2302", name: "Data Structures", dept: "Computer Science", credits: 3, prereq: "CSC 1401", eligible: true, color: '#3E6A8A',
    description: "Lists, stacks, queues, trees, hash tables and graphs, with complexity analysis and C++ implementations.",
    sections: [
      { id: 'CSC2302-01', number: '01', instructor: "Dr. Nadia Lahlou", meeting: m([0, 2], '11:30', '12:50', "Building 7 \u00b7 Room 210"), seats: 9, capacity: 32 },
    ] },
  { code: "CSC 3326", name: "Database Systems", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#8A5A2B',
    description: "Relational modeling, SQL, normalization, transactions and query processing, with a semester-long database project.",
    sections: [
      { id: 'CSC3326-01', number: '01', instructor: "Dr. Karim El Mansouri", meeting: m([0, 2], '10:00', '11:20', "Building 4 \u00b7 Room 202"), seats: 8, capacity: 35 },
      { id: 'CSC3326-02', number: '02', instructor: "Dr. Karim El Mansouri", meeting: m([1, 3], '16:00', '17:20', "Building 4 \u00b7 Room 105"), seats: 14, capacity: 35 },
    ] },
  { code: "CSC 4301", name: "Artificial Intelligence", dept: "Computer Science", credits: 3, prereq: "CSC 3305", eligible: true, color: '#6A5A8C',
    description: "Search, knowledge representation, probabilistic reasoning and an introduction to machine learning.",
    sections: [
      { id: 'CSC4301-01', number: '01', instructor: "Dr. Sara Benali", meeting: m([1, 3], '10:00', '11:20', "Building 6 \u00b7 Room 301"), seats: 4, capacity: 30 },
      { id: 'CSC4301-02', number: '02', instructor: "Dr. Sara Benali", meeting: m([1, 3], '14:30', '15:50', "Building 6 \u00b7 Room 301"), seats: 3, capacity: 30 },
    ] },
  { code: "CSC 3327", name: "Software Engineering", dept: "Computer Science", credits: 3, prereq: "CSC 2303", eligible: true, color: '#2E7D84',
    description: "Requirements, design, testing and team-based delivery of a software product using agile practices.",
    sections: [
      { id: 'CSC3327-01', number: '01', instructor: "Prof. N. Alami", meeting: m([1, 3], '10:00', '11:20', "Building 5 \u00b7 Room 104"), seats: 0, capacity: 30 },
    ] },
  { code: "CSC 3318", name: "Computer Architecture", dept: "Computer Science", credits: 4, prereq: "CSC 2301", eligible: true, color: '#7A6A2F',
    description: "Instruction sets, pipelining, memory hierarchy and I/O, with weekly hardware labs.",
    sections: [
      { id: 'CSC3318-01', number: '01', instructor: "Dr. Youssef Idrissi", meeting: m([0, 2, 4], '13:00', '13:50', "Building 7 \u00b7 Lab 1"), seats: 12, capacity: 28 },
    ] },
  { code: "CSC 3351", name: "Operating Systems", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#9A3E5C',
    description: "Processes, scheduling, memory management, file systems and shell programming on POSIX systems.",
    sections: [
      { id: 'CSC3351-01', number: '01', instructor: "Dr. Amine Rachidi", meeting: m([0, 2], '14:30', '15:50', "Building 7 \u00b7 Room 210"), seats: 10, capacity: 32 },
    ] },
  { code: "CSC 4308", name: "Computer Networks", dept: "Computer Science", credits: 3, prereq: "CSC 3351", eligible: false, color: '#4F6F3A',
    description: "Layered architectures, TCP/IP, routing, and network programming.",
    sections: [
      { id: 'CSC4308-01', number: '01', instructor: "Dr. Omar Tazi", meeting: m([1, 3], '16:00', '17:20', "Building 7 \u00b7 Lab 3"), seats: 7, capacity: 25 },
    ] },
  { code: "CSC 3315", name: "Languages & Compilers", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#5C6F86',
    description: "Formal languages, parsing, semantic analysis and code generation; students build a small compiler.",
    sections: [
      { id: 'CSC3315-01', number: '01', instructor: "Dr. Rachid Bensaid", meeting: m([1, 3], '08:30', '09:50', "Building 7 \u00b7 Room 106"), seats: 11, capacity: 30 },
    ] },
  { code: "CSC 3323", name: "Analysis of Algorithms", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#A35A3A',
    description: "Divide and conquer, greedy methods, dynamic programming, graph algorithms and NP-completeness.",
    sections: [
      { id: 'CSC3323-01', number: '01', instructor: "Dr. Nadia Lahlou", meeting: m([0, 2], '16:00', '17:20', "Building 7 \u00b7 Room 210"), seats: 5, capacity: 32 },
    ] },
  { code: "CSC 3331", name: "Big Data", dept: "Computer Science", credits: 3, prereq: "CSC 3326", eligible: true, color: '#2F6B57',
    description: "Distributed storage and processing with Hadoop and Spark, data pipelines and large-scale analytics.",
    sections: [
      { id: 'CSC3331-01', number: '01', instructor: "Dr. Salma Kettani", meeting: m([1, 3], '11:30', '12:50', "Building 6 \u00b7 Lab 2"), seats: 8, capacity: 28 },
    ] },
  { code: "CSC 3347", name: "Machine Learning & Data Mining", dept: "Computer Science", credits: 3, prereq: "MTH 3301", eligible: true, color: '#3E6A8A',
    description: "Supervised and unsupervised learning, model evaluation, feature engineering and practical data mining.",
    sections: [
      { id: 'CSC3347-01', number: '01', instructor: "Dr. Sara Benali", meeting: m([0, 2], '13:00', '14:20', "Building 6 \u00b7 Room 301"), seats: 2, capacity: 30 },
    ] },
  { code: "CSC 3348", name: "NLP & Text Mining", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#8A5A2B',
    description: "Text processing, language models, classification and information extraction, including Arabic and French text.",
    sections: [
      { id: 'CSC3348-01', number: '01', instructor: "Dr. Salma Kettani", meeting: m([1, 3], '14:30', '15:50', "Building 6 \u00b7 Lab 2"), seats: 0, capacity: 25 },
    ] },
  { code: "CSC 3374", name: "Advanced & Distributed Programming Paradigms", dept: "Computer Science", credits: 3, prereq: "CSC 2302", eligible: true, color: '#6A5A8C',
    description: "Functional, concurrent and distributed programming models, from threads and actors to message queues.",
    sections: [
      { id: 'CSC3374-01', number: '01', instructor: "Dr. Rachid Bensaid", meeting: m([0, 2], '08:30', '09:50', "Building 7 \u00b7 Room 106"), seats: 13, capacity: 30 },
    ] },
  { code: "MTH 1303", name: "Calculus I", dept: "Mathematics", credits: 3, prereq: "None", eligible: true, color: '#2E7D84',
    description: "Limits, derivatives and integrals of one variable, with applications to science and engineering.",
    sections: [
      { id: 'MTH1303-01', number: '01', instructor: "Dr. Fatima Zahra Alaoui", meeting: m([0, 2, 4], '09:00', '09:50', "Building 2 \u00b7 Room 101"), seats: 20, capacity: 40 },
      { id: 'MTH1303-02', number: '02', instructor: "Dr. Mehdi Tazi", meeting: m([1, 3], '08:30', '09:50', "Building 2 \u00b7 Room 103"), seats: 17, capacity: 40 },
    ] },
  { code: "MTH 2301", name: "Linear Algebra", dept: "Mathematics", credits: 3, prereq: "MTH 1303", eligible: true, color: '#7A6A2F',
    description: "Vectors, matrices, linear systems, eigenvalues and their use in computing and data analysis.",
    sections: [
      { id: 'MTH2301-01', number: '01', instructor: "Dr. Mehdi Tazi", meeting: m([0, 2], '11:30', '12:50', "Building 2 \u00b7 Room 103"), seats: 14, capacity: 40 },
    ] },
  { code: "MTH 3301", name: "Probability & Statistics", dept: "Mathematics", credits: 3, prereq: "MTH 2304", eligible: false, color: '#9A3E5C',
    description: "Probability models, random variables, estimation and hypothesis testing.",
    sections: [
      { id: 'MTH3301-01', number: '01', instructor: "Dr. Laila Chraibi", meeting: m([1, 3], '08:30', '09:50', "Building 2 \u00b7 Room 012"), seats: 5, capacity: 40 },
    ] },
  { code: "PHY 1401", name: "Physics I", dept: "Sciences", credits: 4, prereq: "None", eligible: true, color: '#4F6F3A',
    description: "Mechanics, energy and waves, with a weekly laboratory.",
    sections: [
      { id: 'PHY1401-01', number: '01', instructor: "Dr. Khalid Berrada", meeting: m([0, 2, 4], '10:00', '10:50', "Building 3 \u00b7 Lab 1"), seats: 9, capacity: 24 },
    ] },
  { code: "EGR 4402", name: "Capstone Design", dept: "Engineering", credits: 3, prereq: "Senior standing", eligible: true, color: '#5C6F86',
    description: "Team project from proposal to delivered system, with milestone reviews and a final public defense.",
    sections: [
      { id: 'EGR4402-01', number: '01', instructor: "Dr. Hassan Darhmaoui", meeting: m([4], '14:00', '16:50', "Building 8 \u00b7 Studio"), seats: 18, capacity: 40 },
    ] },
  { code: "FIN 3301", name: "Principles of Finance", dept: "Business", credits: 3, prereq: "None", eligible: true, color: '#A35A3A',
    description: "Time value of money, valuation, risk and return, and corporate financing decisions.",
    sections: [
      { id: 'FIN3301-01', number: '01', instructor: "Dr. Imane Sefrioui", meeting: m([1, 3], '13:00', '14:20', "Building 11 \u00b7 Room 201"), seats: 7, capacity: 40 },
    ] },
  { code: "MGT 4303", name: "Operations Management", dept: "Business", credits: 3, prereq: "None", eligible: true, color: '#2F6B57',
    description: "Process design, capacity, inventory, quality and supply-chain decisions.",
    sections: [
      { id: 'MGT4303-01', number: '01', instructor: "Dr. Youness Fikri", meeting: m([0, 2], '16:00', '17:20', "Building 11 \u00b7 Room 104"), seats: 11, capacity: 40 },
    ] },
  { code: "MKT 3301", name: "Principles of Marketing", dept: "Business", credits: 3, prereq: "None", eligible: true, color: '#3E6A8A',
    description: "Market research, segmentation, positioning and the marketing mix, with Moroccan case studies.",
    sections: [
      { id: 'MKT3301-01', number: '01', instructor: "Dr. Sanaa Ghazi", meeting: m([1, 3], '11:30', '12:50', "Building 11 \u00b7 Room 202"), seats: 3, capacity: 40 },
    ] },
  { code: "ECO 1300", name: "Principles of Economics", dept: "Business", credits: 3, prereq: "None", eligible: true, color: '#8A5A2B',
    description: "Supply and demand, markets, inflation, growth and economic policy.",
    sections: [
      { id: 'ECO1300-01', number: '01', instructor: "Dr. Anas Bennis", meeting: m([0, 2, 4], '11:00', '11:50', "Building 11 \u00b7 Room 001"), seats: 22, capacity: 45 },
    ] },
  { code: "COM 1301", name: "Public Speaking", dept: "Communication", credits: 3, prereq: "None", eligible: true, color: '#6A5A8C',
    description: "Preparing and delivering informative and persuasive presentations.",
    sections: [
      { id: 'COM1301-01', number: '01', instructor: "Ms. Hind Bennani", meeting: m([0, 2, 4], '09:00', '09:50', "Building 1 \u00b7 Room 101"), seats: 9, capacity: 25 },
    ] },
  { code: "HUM 2305", name: "Comparative Religion", dept: "Humanities", credits: 3, prereq: "None", eligible: true, color: '#2E7D84',
    description: "The major world religions compared through their texts, practices and history.",
    sections: [
      { id: 'HUM2305-01', number: '01', instructor: "Dr. Driss Mansouri", meeting: m([1, 3], '16:00', '17:20', "Building 1 \u00b7 Room 204"), seats: 6, capacity: 35 },
    ] },
  { code: "SSC 2311", name: "Civic Engagement", dept: "Humanities", credits: 3, prereq: "None", eligible: true, color: '#7A6A2F',
    description: "Community-based learning: a semester project with a local organization in the Ifrane region.",
    sections: [
      { id: 'SSC2311-01', number: '01', instructor: "Dr. Amal Chakir", meeting: m([2], '14:00', '16:50', "Building 1 \u00b7 Room 110"), seats: 10, capacity: 25 },
    ] },
  { code: "ART 1301", name: "Introduction to Visual Arts", dept: "Arts", credits: 3, prereq: "None", eligible: true, color: '#9A3E5C',
    description: "Drawing, composition and color theory in the studio, with visits to regional art spaces.",
    sections: [
      { id: 'ART1301-01', number: '01', instructor: "Ms. Leila Amrani", meeting: m([1, 3], '13:00', '14:20', "Building 9 \u00b7 Art Studio"), seats: 4, capacity: 20 },
    ] },
]


export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const DAY_SHORT = ['M', 'T', 'W', 'Th', 'F']

export const course = (code: string) => COURSES.find(c => c.code === code)
export const section = (p: Pick) => course(p.code)?.sections.find(s => s.id === p.sectionId)
export const credits = (picks: Pick[]) => picks.reduce((n, p) => n + (course(p.code)?.credits ?? 0), 0)
export const totalSeats = (c: Course) => c.sections.reduce((n, s) => n + s.seats, 0)

export function fmtTime(min: number) { return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` }
export function meetingLabel(mt: Meeting) { return `${mt.days.map(d => DAY_SHORT[d]).join('')} ${fmtTime(mt.start)}–${fmtTime(mt.end)}` }

export function overlaps(a: Meeting, b: Meeting) {
  return a.days.some(d => b.days.includes(d)) && a.start < b.end && b.start < a.end
}

/** Returns every conflicting pair of course codes in a set of picks. */
export function conflicts(picks: Pick[]): [string, string][] {
  const out: [string, string][] = []
  for (let i = 0; i < picks.length; i++) for (let j = i + 1; j < picks.length; j++) {
    const a = section(picks[i]), b = section(picks[j])
    if (a && b && overlaps(a.meeting, b.meeting)) out.push([picks[i].code, picks[j].code])
  }
  return out
}
export const conflictingCodes = (picks: Pick[]) => new Set(conflicts(picks).flat())

/** Best section for a course given the other picks: open + no conflict, then open, then first. */
export function bestSection(c: Course, others: Pick[]) {
  const fits = (s: Section) => !others.some(p => p.code !== c.code && section(p) && overlaps(section(p)!.meeting, s.meeting))
  return c.sections.find(s => s.seats > 0 && fits(s)) ?? c.sections.find(s => s.seats > 0) ?? c.sections[0]
}

export function daysUntil(date: Date, now = new Date()) { return Math.ceil((date.getTime() - now.getTime()) / 86400000) }

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'Just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  const d = Math.floor(s / 86400)
  return d === 1 ? 'Yesterday' : `${d} days ago`
}

export function initials(first: string, last: string) { return ((first[0] ?? '') + (last[0] ?? '')).toUpperCase() || '?' }

/** Try every section combination for conflicting courses and return the first conflict-free one. */
export function optimize(picks: Pick[]): Pick[] | null {
  const bad = [...conflictingCodes(picks)]
  if (!bad.length) return picks
  const fixed = picks.filter(p => !bad.includes(p.code))
  const search = (i: number, acc: Pick[]): Pick[] | null => {
    if (i === bad.length) return conflicts(acc).length ? null : acc
    const c = course(bad[i])!
    const options = [...c.sections].sort((a, b) => Number(b.seats > 0) - Number(a.seats > 0))
    for (const s of options) { const r = search(i + 1, [...acc, { code: c.code, sectionId: s.id }]); if (r) return r }
    return null
  }
  const found = search(0, fixed)
  return found ? picks.map(p => found.find(f => f.code === p.code)!) : null
}


/** Replaces the built-in sample catalog with data loaded from the backend (ES module live bindings update every importer). */
export function setCatalog(courses: Course[], term: typeof TERM) {
  COURSES = courses
  TERM = term
}
