import { dayOfWeek } from './dates'
import type { Assignment, Employee } from './types'

export interface Load {
  shifts: number
  closings: number
  weekendShifts: number
}

export interface FairnessStats {
  employeeId: string
  name: string
  kind: Employee['kind']
  thisWeek: Load
  lastFourWeeks: Load
}

function tally(assignments: Assignment[], employeeId: string): Load {
  const mine = assignments.filter((a) => a.employeeId === employeeId)
  return {
    shifts: mine.length,
    closings: mine.filter((a) => a.shift === 'closing').length,
    weekendShifts: mine.filter((a) => dayOfWeek(a.date) === 0 || dayOfWeek(a.date) === 6).length,
  }
}

// The code counts. The model reads these numbers and judges what they mean.
export function fairnessStats(current: Assignment[], history: Assignment[], staff: Employee[]): FairnessStats[] {
  return staff.map((e) => ({
    employeeId: e.id,
    name: e.name,
    kind: e.kind,
    thisWeek: tally(current, e.id),
    lastFourWeeks: tally(history, e.id),
  }))
}
