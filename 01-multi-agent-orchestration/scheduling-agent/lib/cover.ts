import { type RuleContext, validateSchedule } from './rules'
import type { Assignment, Day, Employee, Schedule, ShiftType } from './types'

export interface Slot {
  day: Day
  shift: ShiftType
}

const sameSlot = (a: Slot, b: Slot) => a.day === b.day && a.shift === b.shift

// Who can take the shift that `out` held? Put each person in that slot and run
// the same rules. Anyone who leaves the week with no violations can cover.
export function coverCandidates(schedule: Schedule, out: Assignment, ctx: RuleContext): Employee[] {
  const rest = schedule.assignments.filter((a) => !sameSlot(a, out))
  const eligible = ctx.staff.filter((e) => {
    if (e.id === out.employeeId) return false
    const trial = { ...schedule, assignments: [...rest, { ...out, employeeId: e.id }] }
    return validateSchedule(trial, ctx).length === 0
  })
  // Fewest shifts first, so the extra hours spread across the team.
  const load = (id: string) => rest.filter((a) => a.employeeId === id).length
  return eligible.sort((a, b) => load(a.id) - load(b.id) || a.name.localeCompare(b.name))
}

// A trade: the two people swap the shifts they hold. Nobody else changes.
// The rules decide whether the swapped week is allowed.
export function swapShifts(schedule: Schedule, first: Slot, second: Slot): Schedule {
  const holder = (slot: Slot) => schedule.assignments.find((a) => sameSlot(a, slot))?.employeeId ?? ''
  const a = holder(first)
  const b = holder(second)
  return {
    ...schedule,
    assignments: schedule.assignments.map((x) => {
      if (sameSlot(x, first)) return { ...x, employeeId: b }
      if (sameSlot(x, second)) return { ...x, employeeId: a }
      return x
    }),
  }
}
