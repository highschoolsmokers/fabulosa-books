import { addDays, dayOfWeek } from './dates'
import { slotLabel, sameSlot, slotsForWeek } from './calendar'
import { needsKeyHolder } from './store'
import type { Employee, Holiday, Schedule, ShiftType, SickCall, Slot, StandingRule, TimeOff } from './types'

// Every hard rule the store has. The fill and the manager's edits both go through here.
export type Rule =
  | 'closed-slot'
  | 'unfilled'
  | 'double-filled'
  | 'unknown-employee'
  | 'double-booked'
  | 'unavailable'
  | 'time-off'
  | 'sick'
  | 'over-max'
  | 'needs-key-holder'
  | 'rest-after-closing'

export interface Violation {
  rule: Rule
  message: string
  employeeId?: string
  date?: string
  shift?: ShiftType
}

export interface RuleContext {
  staff: Employee[]
  standing: StandingRule[]
  timeOff: TimeOff[]
  sickCalls: SickCall[]
  holidays: Holiday[]
  // Who closed the last day of the week before. They can't open the first day of this week.
  previousClosings: string[]
}

export interface CheckOptions {
  // When false, empty slots are allowed. The fill uses this while a week is being built.
  complete?: boolean
}

function at(slot: Slot): Slot {
  return { date: slot.date, shift: slot.shift }
}

export function validateSchedule(
  schedule: Schedule,
  ctx: RuleContext,
  { complete = true }: CheckOptions = {},
): Violation[] {
  const violations: Violation[] = []
  const { assignments, weekStart } = schedule
  const slots = slotsForWeek(weekStart, ctx.holidays)
  const staffById = new Map(ctx.staff.map((e) => [e.id, e]))

  // Coverage: each slot the store runs has exactly one person.
  for (const slot of slots) {
    const holders = assignments.filter((a) => sameSlot(a, slot))
    const label = slotLabel(slot)
    if (holders.length > 1) {
      violations.push({
        rule: 'double-filled',
        ...at(slot),
        message: `${label} has ${holders.length} people assigned; it needs exactly one.`,
      })
    }
    if (holders.length === 0 && complete) {
      violations.push({ rule: 'unfilled', ...at(slot), message: `${label} has no one assigned.` })
    }
  }

  // Each assignment, checked against the person it names.
  for (const a of assignments) {
    const label = slotLabel(a)
    if (!slots.some((s) => sameSlot(s, a))) {
      violations.push({
        rule: 'closed-slot',
        ...at(a),
        employeeId: a.employeeId,
        message: `${label} is not a shift the store runs.`,
      })
      continue
    }
    const employee = staffById.get(a.employeeId)
    if (!employee) {
      violations.push({
        rule: 'unknown-employee',
        ...at(a),
        message: `${label}: no employee has the id "${a.employeeId}".`,
      })
      continue
    }
    const name = employee.name
    const day = dayOfWeek(a.date)
    const yesterday = addDays(a.date, -1)

    if (assignments.some((b) => b !== a && b.employeeId === a.employeeId && b.date === a.date)) {
      violations.push({
        rule: 'double-booked',
        ...at(a),
        employeeId: a.employeeId,
        message: `${name} has more than one shift on ${a.date}.`,
      })
    }
    if (ctx.standing.some((r) => r.employeeId === a.employeeId && r.day === day && (!r.shifts || r.shifts.includes(a.shift)))) {
      violations.push({
        rule: 'unavailable',
        ...at(a),
        employeeId: a.employeeId,
        message: `${name} is not available for ${label}.`,
      })
    }
    if (ctx.timeOff.some((t) => t.employeeId === a.employeeId && t.from <= a.date && a.date <= t.to)) {
      violations.push({
        rule: 'time-off',
        ...at(a),
        employeeId: a.employeeId,
        message: `${name} is on approved time off on ${a.date}.`,
      })
    }
    if (ctx.sickCalls.some((s) => s.employeeId === a.employeeId && s.date === a.date)) {
      violations.push({
        rule: 'sick',
        ...at(a),
        employeeId: a.employeeId,
        message: `${name} was out sick on ${a.date}.`,
      })
    }
    if (needsKeyHolder(a.shift) && !employee.keyHolder) {
      violations.push({
        rule: 'needs-key-holder',
        ...at(a),
        employeeId: a.employeeId,
        message: `${label} needs a key holder; ${name} is not one.`,
      })
    }
    const closedYesterday =
      assignments.some((b) => b.employeeId === a.employeeId && b.shift === 'closing' && b.date === yesterday) ||
      (a.date === weekStart && ctx.previousClosings.includes(a.employeeId))
    if (a.shift === 'opening' && closedYesterday) {
      violations.push({
        rule: 'rest-after-closing',
        ...at(a),
        employeeId: a.employeeId,
        message: `${name} closed ${yesterday} and cannot open ${a.date}.`,
      })
    }
  }

  // Weekly limits.
  for (const employee of ctx.staff) {
    const count = assignments.filter((a) => a.employeeId === employee.id).length
    if (count > employee.maxShiftsPerWeek) {
      violations.push({
        rule: 'over-max',
        employeeId: employee.id,
        message: `${employee.name} has ${count} shifts; the limit is ${employee.maxShiftsPerWeek}.`,
      })
    }
  }

  return violations
}
