import type { Employee, Holiday, StandingRule } from './types'

// The real Fabulosa crew, by first name. Availability, limits, and holidays are examples.
export const STAFF: Employee[] = [
  { id: 'alvin', name: 'Alvin', kind: 'regular', keyHolder: true, maxShiftsPerWeek: 5 },
  { id: 'marcus', name: 'Marcus', kind: 'regular', keyHolder: true, maxShiftsPerWeek: 5 },
  { id: 'dylan', name: 'Dylan', kind: 'regular', keyHolder: true, maxShiftsPerWeek: 5 },
  { id: 'joel', name: 'Joel', kind: 'regular', keyHolder: true, maxShiftsPerWeek: 4 },
  { id: 'violet', name: 'Violet', kind: 'regular', keyHolder: false, maxShiftsPerWeek: 5 },
  { id: 'johnny', name: 'Johnny', kind: 'regular', keyHolder: false, maxShiftsPerWeek: 4 },
  { id: 'melissa', name: 'Melissa', kind: 'on-call', keyHolder: false, maxShiftsPerWeek: 2 },
  { id: 'billy', name: 'Billy', kind: 'on-call', keyHolder: true, maxShiftsPerWeek: 2 },
]

export const STANDING: StandingRule[] = [
  { employeeId: 'marcus', day: 0 }, // Sundays off
  { employeeId: 'joel', day: 4 }, // Out on Thursdays
  { employeeId: 'dylan', day: 2, shifts: ['closing'] }, // Out for Tuesday closing
  { employeeId: 'violet', day: 1 }, // Mondays off
  { employeeId: 'johnny', day: 5, shifts: ['mid', 'closing'] },
  { employeeId: 'johnny', day: 6, shifts: ['mid', 'closing'] },
]

// Holidays: an empty list closes the store. A list names the shifts that still run.
export const HOLIDAYS: Holiday[] = [
  { date: '2026-11-26', name: 'Thanksgiving', shifts: [] },
  { date: '2026-12-24', name: 'Christmas Eve', shifts: ['opening', 'mid'] },
  { date: '2026-12-25', name: 'Christmas', shifts: [] },
]
