// The shared shapes. A date is a YYYY-MM-DD string; a week starts on a Sunday.
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = Sunday
export type ShiftType = 'opening' | 'mid' | 'closing'

// One shift on one date.
export interface Slot {
  date: string
  shift: ShiftType
}

export interface Assignment extends Slot {
  employeeId: string
  coveredFor?: string // the absent employee, when this shift is a cover
}

export interface Schedule {
  weekStart: string
  status: 'draft' | 'published'
  assignments: Assignment[]
}

export interface Employee {
  id: string
  name: string
  kind: 'regular' | 'on-call'
  keyHolder: boolean
  maxShiftsPerWeek: number
}

// A standing constraint that repeats every week. No `shifts` means the whole day.
export interface StandingRule {
  employeeId: string
  day: Day
  shifts?: ShiftType[]
}

// Approved time off. `from` and `to` are both inclusive.
export interface TimeOff {
  employeeId: string
  from: string
  to: string
  reason?: string
}

// A recorded absence. The cover is recorded on the covering assignment.
// The shift is set only when the person was on a shift that day.
export interface SickCall {
  id: string
  employeeId: string
  date: string
  shift?: ShiftType
  reason?: string
}

// The shifts that run on `date`. An empty list means the store is closed that day.
export interface Holiday {
  date: string
  name: string
  shifts: ShiftType[]
}

// A request from staff. Time off (PTO, paid time off) covers from..to. A sick report covers one date (from === to).
export interface Request {
  id: string
  employeeId: string
  kind: 'pto' | 'sick'
  from: string
  to: string
  note?: string
  status: 'pending' | 'approved' | 'rejected'
}
