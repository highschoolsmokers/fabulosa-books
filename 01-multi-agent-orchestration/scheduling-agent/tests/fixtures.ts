import { addDays } from '@/lib/dates'
import type { RuleContext } from '@/lib/rules'
import { STAFF, STANDING } from '@/lib/seed'
import type { Assignment, Schedule, ShiftType } from '@/lib/types'

// The week of Sunday 2026-11-22. No holidays here, so the week has 21 slots.
export const WEEK = '2026-11-22'

// A complete, legal week under the seed staff. One row per day, Sunday first.
const GRID: string[][] = [
  ['alvin', 'johnny', 'dylan'], // Sun
  ['marcus', 'johnny', 'alvin'], // Mon
  ['dylan', 'violet', 'marcus'], // Tue
  ['joel', 'violet', 'dylan'], // Wed
  ['alvin', 'violet', 'marcus'], // Thu
  ['dylan', 'melissa', 'joel'], // Fri
  ['alvin', 'violet', 'billy'], // Sat
]
const SHIFTS: ShiftType[] = ['opening', 'mid', 'closing']

export function validSchedule(): Schedule {
  const assignments: Assignment[] = GRID.flatMap((ids, i) =>
    ids.map((employeeId, s) => ({ date: addDays(WEEK, i), shift: SHIFTS[s], employeeId })),
  )
  return { weekStart: WEEK, status: 'draft', assignments }
}

// The only item in a list, which must have exactly one.
export function onlyOne<O>(items: O[]): O {
  if (items.length !== 1) throw new Error(`expected one item, found ${items.length}`)
  return items[0]
}

export function withAssignment(schedule: Schedule, date: string, shift: ShiftType, employeeId: string): Schedule {
  return {
    ...schedule,
    assignments: schedule.assignments.map((a) => (a.date === date && a.shift === shift ? { ...a, employeeId } : a)),
  }
}

export const ctx: RuleContext = {
  staff: STAFF,
  standing: STANDING,
  timeOff: [],
  sickCalls: [],
  holidays: [],
  previousClosings: [],
}
