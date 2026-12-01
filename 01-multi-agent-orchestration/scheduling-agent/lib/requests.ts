import type { Assignment, Request, SickCall, TimeOff } from './types'

// Approving approved PTO: the person's shifts in those dates are removed, so the slots open.
export interface PtoResult {
  timeOff: TimeOff
  removed: Assignment[]
  kept: Assignment[]
}

export function approvePto(req: Request, assignments: Assignment[]): PtoResult {
  const mine = (a: Assignment) => a.employeeId === req.employeeId && a.date >= req.from && a.date <= req.to
  return {
    timeOff: { employeeId: req.employeeId, from: req.from, to: req.to, reason: req.note },
    removed: assignments.filter(mine),
    kept: assignments.filter((a) => !mine(a)),
  }
}

// Approving a sick report: the day is recorded, and the person's shifts that day are removed.
export interface SickResult {
  sickCall: SickCall
  removed: Assignment[]
  kept: Assignment[]
}

export function approveSick(req: Request, assignments: Assignment[]): SickResult {
  const mine = (a: Assignment) => a.employeeId === req.employeeId && a.date === req.from
  const mineToday = assignments.filter(mine)
  return {
    sickCall: {
      id: req.id,
      employeeId: req.employeeId,
      date: req.from,
      shift: mineToday[0]?.shift,
      reason: req.note,
    },
    removed: assignments.filter(mine),
    kept: assignments.filter((a) => !mine(a)),
  }
}
