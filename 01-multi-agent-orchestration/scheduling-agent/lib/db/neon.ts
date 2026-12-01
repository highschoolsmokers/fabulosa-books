import { randomUUID } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import type { Assignment, Day, Employee, Holiday, Request, Schedule, ShiftType, SickCall, StandingRule, TimeOff } from '../types'
import { standingKey, type Repository } from './repository'

// Dates are selected as text, so the driver never builds a JavaScript Date in the server's time zone.
export function createNeonRepository(databaseUrl = process.env.DATABASE_URL): Repository {
  if (!databaseUrl) throw new Error('DATABASE_URL is not set. Add the pooled connection string from Neon to .env.local.')
  const sql = neon(databaseUrl)

  return {
    async listStaff() {
      const rows = (await sql`SELECT id, name, kind, key_holder, max_shifts FROM employees ORDER BY name`) as {
        id: string
        name: string
        kind: Employee['kind']
        key_holder: boolean
        max_shifts: number
      }[]
      return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, keyHolder: r.key_holder, maxShiftsPerWeek: r.max_shifts }))
    },

    async saveEmployee(e) {
      await sql`
        INSERT INTO employees (id, name, kind, key_holder, max_shifts)
        VALUES (${e.id}, ${e.name}, ${e.kind}, ${e.keyHolder}, ${e.maxShiftsPerWeek})
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind,
          key_holder = EXCLUDED.key_holder, max_shifts = EXCLUDED.max_shifts`
    },

    async listStanding() {
      const rows = (await sql`SELECT employee_id, weekday, shifts FROM standing_rules`) as {
        employee_id: string
        weekday: number
        shifts: ShiftType[] | null
      }[]
      return rows.map(
        (r): StandingRule => ({
          employeeId: r.employee_id,
          day: r.weekday as Day,
          ...(r.shifts ? { shifts: r.shifts } : {}),
        }),
      )
    },

    async addStanding(rule) {
      await sql`INSERT INTO standing_rules (employee_id, weekday, shifts) VALUES (${rule.employeeId}, ${rule.day}, ${rule.shifts ?? null})`
    },

    async removeStanding(employeeId, day, shifts) {
      await sql`
        DELETE FROM standing_rules
        WHERE employee_id = ${employeeId} AND weekday = ${day}
          AND COALESCE(array_to_string(shifts, ','), 'all') = ${standingKey(shifts)}`
    },

    async listHolidays(from, to) {
      const rows = (await sql`SELECT date::text AS date, name, shifts FROM holidays WHERE date BETWEEN ${from} AND ${to}`) as {
        date: string
        name: string
        shifts: ShiftType[]
      }[]
      return rows.map((r): Holiday => ({ date: r.date, name: r.name, shifts: r.shifts }))
    },

    async saveHoliday(h) {
      await sql`
        INSERT INTO holidays (date, name, shifts) VALUES (${h.date}, ${h.name}, ${h.shifts})
        ON CONFLICT (date) DO UPDATE SET name = EXCLUDED.name, shifts = EXCLUDED.shifts`
    },

    async deleteHoliday(date) {
      await sql`DELETE FROM holidays WHERE date = ${date}`
    },

    async listTimeOff(from, to) {
      const rows = (await sql`
        SELECT employee_id, from_date::text AS from_date, to_date::text AS to_date, reason
        FROM time_off WHERE to_date >= ${from} AND from_date <= ${to}`) as {
        employee_id: string
        from_date: string
        to_date: string
        reason: string | null
      }[]
      return rows.map(
        (r): TimeOff => ({
          employeeId: r.employee_id,
          from: r.from_date,
          to: r.to_date,
          ...(r.reason ? { reason: r.reason } : {}),
        }),
      )
    },

    // Each leave gets its own id, so two leaves that start on the same day are both kept.
    async addTimeOff(t) {
      await sql`
        INSERT INTO time_off (id, employee_id, from_date, to_date, reason)
        VALUES (${randomUUID()}, ${t.employeeId}, ${t.from}, ${t.to}, ${t.reason ?? null})`
    },

    // Oldest first: the latest absence on a shift is the one that opened it.
    async listSickCalls(from, to) {
      const rows = (await sql`
        SELECT id, employee_id, date::text AS date, shift, reason FROM sick_calls
        WHERE date BETWEEN ${from} AND ${to}
        ORDER BY recorded_at`) as {
        id: string
        employee_id: string
        date: string
        shift: ShiftType | null
        reason: string | null
      }[]
      return rows.map(
        (r): SickCall => ({
          id: r.id,
          employeeId: r.employee_id,
          date: r.date,
          ...(r.shift ? { shift: r.shift } : {}),
          ...(r.reason ? { reason: r.reason } : {}),
        }),
      )
    },

    async addSickCall(s) {
      await sql`
        INSERT INTO sick_calls (id, employee_id, date, shift, reason)
        VALUES (${s.id}, ${s.employeeId}, ${s.date}, ${s.shift ?? null}, ${s.reason ?? null})
        ON CONFLICT (id) DO NOTHING`
    },

    async listRequests(status) {
      const rows = status
        ? await sql`
            SELECT id, employee_id, kind, from_date::text AS from_date, to_date::text AS to_date, note, status
            FROM requests WHERE status = ${status} ORDER BY from_date`
        : await sql`
            SELECT id, employee_id, kind, from_date::text AS from_date, to_date::text AS to_date, note, status
            FROM requests ORDER BY from_date`
      return (rows as RequestRow[]).map(toRequest)
    },

    async getRequest(id) {
      const [row] = (await sql`
        SELECT id, employee_id, kind, from_date::text AS from_date, to_date::text AS to_date, note, status
        FROM requests WHERE id = ${id}`) as RequestRow[]
      return row ? toRequest(row) : null
    },

    async saveRequest(r) {
      await sql`
        INSERT INTO requests (id, employee_id, kind, from_date, to_date, note, status)
        VALUES (${r.id}, ${r.employeeId}, ${r.kind}, ${r.from}, ${r.to}, ${r.note ?? null}, ${r.status})
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status`
    },

    async getSchedule(weekStart) {
      const [header] = (await sql`SELECT status FROM schedules WHERE week_start = ${weekStart}`) as { status: Schedule['status'] }[]
      const rows = (await sql`
        SELECT date::text AS date, shift, employee_id, covered_for FROM assignments
        WHERE date >= ${weekStart} AND date < (${weekStart}::date + 7)`) as {
        date: string
        shift: ShiftType
        employee_id: string
        covered_for: string | null
      }[]
      if (!header && rows.length === 0) return null
      const assignments: Assignment[] = rows.map((r) => ({
        date: r.date,
        shift: r.shift,
        employeeId: r.employee_id,
        ...(r.covered_for ? { coveredFor: r.covered_for } : {}),
      }))
      return { weekStart, status: header?.status ?? 'draft', assignments }
    },

    // Replace the whole week in one transaction, so a failed save never leaves half a week behind.
    async saveSchedule(schedule) {
      const { weekStart, status, assignments } = schedule
      await sql.transaction([
        sql`DELETE FROM assignments WHERE date >= ${weekStart} AND date < (${weekStart}::date + 7)`,
        ...assignments.map(
          (a) => sql`
            INSERT INTO assignments (date, shift, employee_id, covered_for)
            VALUES (${a.date}, ${a.shift}, ${a.employeeId}, ${a.coveredFor ?? null})`,
        ),
        sql`
          INSERT INTO schedules (week_start, status) VALUES (${weekStart}, ${status})
          ON CONFLICT (week_start) DO UPDATE SET status = EXCLUDED.status`,
      ])
    },

    async createSession(tokenHash, expiresAt) {
      await sql`DELETE FROM manager_sessions WHERE expires_at < now()`
      await sql`
        INSERT INTO manager_sessions (token_hash, expires_at)
        VALUES (${tokenHash}, to_timestamp(${expiresAt}::float8 / 1000.0))`
    },

    async findSession(tokenHash) {
      const rows = (await sql`
        SELECT (extract(epoch FROM expires_at) * 1000)::float8 AS expires_ms
        FROM manager_sessions WHERE token_hash = ${tokenHash}`) as { expires_ms: number }[]
      return rows[0] ? Number(rows[0].expires_ms) : null
    },

    async deleteSession(tokenHash) {
      await sql`DELETE FROM manager_sessions WHERE token_hash = ${tokenHash}`
    },

    async recordFailedLogin() {
      await sql`INSERT INTO login_attempts DEFAULT VALUES`
    },

    async countFailedLogins(since) {
      const rows = (await sql`
        SELECT COUNT(*)::int AS n FROM login_attempts
        WHERE attempted_at > to_timestamp(${since}::float8 / 1000.0)`) as { n: number }[]
      return rows[0].n
    },

    async listSchedules(from, to) {
      const weeks = (await sql`SELECT week_start::text AS week_start FROM schedules WHERE week_start BETWEEN ${from} AND ${to} ORDER BY week_start`) as {
        week_start: string
      }[]
      const found: Schedule[] = []
      for (const w of weeks) {
        const schedule = await this.getSchedule(w.week_start)
        if (schedule) found.push(schedule)
      }
      return found
    },
  }
}

interface RequestRow {
  id: string
  employee_id: string
  kind: Request['kind']
  from_date: string
  to_date: string
  note: string | null
  status: Request['status']
}

function toRequest(r: RequestRow): Request {
  return {
    id: r.id,
    employeeId: r.employee_id,
    kind: r.kind,
    from: r.from_date,
    to: r.to_date,
    ...(r.note ? { note: r.note } : {}),
    status: r.status,
  }
}
