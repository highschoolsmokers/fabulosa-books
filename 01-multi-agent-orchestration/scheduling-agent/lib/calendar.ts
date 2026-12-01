import { dayOfWeek, weekDates } from './dates'
import { DAY_NAMES, SHIFT_TYPES } from './store'
import type { Holiday, ShiftType, Slot } from './types'

// The shifts that run on a date: every shift, unless a holiday says otherwise.
export function shiftsOn(date: string, holidays: Holiday[]): ShiftType[] {
  const holiday = holidays.find((h) => h.date === date)
  return holiday ? SHIFT_TYPES.filter((s) => holiday.shifts.includes(s)) : SHIFT_TYPES
}

// Every slot the store runs in a week, in date order, then shift order.
export function slotsForWeek(weekStart: string, holidays: Holiday[]): Slot[] {
  return weekDates(weekStart).flatMap((date) => shiftsOn(date, holidays).map((shift) => ({ date, shift })))
}

export function sameSlot(a: Slot, b: Slot): boolean {
  return a.date === b.date && a.shift === b.shift
}

export function slotLabel(slot: Slot): string {
  return `${DAY_NAMES[dayOfWeek(slot.date)]} ${slot.date} ${slot.shift}`
}
