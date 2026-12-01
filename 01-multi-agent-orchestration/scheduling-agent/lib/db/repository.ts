import type { Day, Employee, Holiday, Request, Schedule, ShiftType, SickCall, StandingRule, TimeOff } from '../types'

// The app reaches storage only through this interface. Tests use the in-memory version. The app uses Neon when DATABASE_URL is set, and the in-memory version otherwise.
export interface Repository {
  listStaff(): Promise<Employee[]>
  saveEmployee(employee: Employee): Promise<void>
  listStanding(): Promise<StandingRule[]>
  addStanding(rule: StandingRule): Promise<void>
  // Removes the rule for this person, day, and shifts. No shifts means the whole-day rule.
  removeStanding(employeeId: string, day: Day, shifts?: ShiftType[]): Promise<void>
  listHolidays(from: string, to: string): Promise<Holiday[]>
  saveHoliday(holiday: Holiday): Promise<void>
  deleteHoliday(date: string): Promise<void>
  listTimeOff(from: string, to: string): Promise<TimeOff[]>
  addTimeOff(timeOff: TimeOff): Promise<void>
  listSickCalls(from: string, to: string): Promise<SickCall[]>
  addSickCall(sickCall: SickCall): Promise<void>
  listRequests(status?: Request['status']): Promise<Request[]>
  getRequest(id: string): Promise<Request | null>
  saveRequest(request: Request): Promise<void>
  getSchedule(weekStart: string): Promise<Schedule | null>
  saveSchedule(schedule: Schedule): Promise<void>
  listSchedules(from: string, to: string): Promise<Schedule[]>
  // Manager sign-in. Sessions are kept as hashes. Times are milliseconds since the epoch.
  createSession(tokenHash: string, expiresAt: number): Promise<void>
  findSession(tokenHash: string): Promise<number | null>
  deleteSession(tokenHash: string): Promise<void>
  recordFailedLogin(): Promise<void>
  countFailedLogins(since: number): Promise<number>
}

export interface Seed {
  staff: Employee[]
  standing: StandingRule[]
  holidays: Holiday[]
  timeOff: TimeOff[]
  sickCalls: SickCall[]
  requests: Request[]
  schedules: Schedule[]
}

// A standing rule's shifts as one key: "all" for the whole day, otherwise the shifts joined.
export function standingKey(shifts?: ShiftType[]): string {
  return shifts?.length ? shifts.join(',') : 'all'
}

function overlaps(from: string, to: string, start: string, end: string): boolean {
  return start <= to && end >= from
}

export function createMemoryRepository(seed: Partial<Seed> = {}): Repository & { saved: Schedule[] } {
  const staff = new Map((seed.staff ?? []).map((e) => [e.id, e]))
  let standing = [...(seed.standing ?? [])]
  const holidays = new Map((seed.holidays ?? []).map((h) => [h.date, h]))
  const timeOff = [...(seed.timeOff ?? [])]
  const sickCalls = [...(seed.sickCalls ?? [])]
  const requests = new Map((seed.requests ?? []).map((r) => [r.id, r]))
  const schedules = new Map((seed.schedules ?? []).map((s) => [s.weekStart, s]))
  const saved: Schedule[] = []
  const sessions = new Map<string, number>()
  const failedLogins: number[] = []

  return {
    saved,
    async listStaff() {
      return [...staff.values()]
    },
    async saveEmployee(employee) {
      staff.set(employee.id, employee)
    },
    async listStanding() {
      return standing
    },
    async addStanding(rule) {
      standing = [...standing, rule]
    },
    async removeStanding(employeeId, day, shifts) {
      const key = standingKey(shifts)
      standing = standing.filter(
        (r) => !(r.employeeId === employeeId && r.day === day && standingKey(r.shifts) === key),
      )
    },
    async listHolidays(from, to) {
      return [...holidays.values()].filter((h) => h.date >= from && h.date <= to)
    },
    async saveHoliday(holiday) {
      holidays.set(holiday.date, holiday)
    },
    async deleteHoliday(date) {
      holidays.delete(date)
    },
    async listTimeOff(from, to) {
      return timeOff.filter((t) => overlaps(from, to, t.from, t.to))
    },
    async addTimeOff(entry) {
      timeOff.push(entry)
    },
    async listSickCalls(from, to) {
      return sickCalls.filter((s) => s.date >= from && s.date <= to)
    },
    async addSickCall(entry) {
      sickCalls.push(entry)
    },
    async listRequests(status) {
      return [...requests.values()].filter((r) => !status || r.status === status).sort((a, b) => a.from.localeCompare(b.from))
    },
    async getRequest(id) {
      return requests.get(id) ?? null
    },
    async saveRequest(request) {
      requests.set(request.id, request)
    },
    async getSchedule(weekStart) {
      return schedules.get(weekStart) ?? null
    },
    async saveSchedule(schedule) {
      schedules.set(schedule.weekStart, schedule)
      saved.push(schedule)
    },
    async createSession(tokenHash, expiresAt) {
      sessions.set(tokenHash, expiresAt)
    },
    async findSession(tokenHash) {
      return sessions.get(tokenHash) ?? null
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash)
    },
    async recordFailedLogin() {
      failedLogins.push(Date.now())
    },
    async countFailedLogins(since) {
      return failedLogins.filter((t) => t >= since).length
    },
    async listSchedules(from, to) {
      return [...schedules.values()].filter((s) => s.weekStart >= from && s.weekStart <= to)
    },
  }
}
