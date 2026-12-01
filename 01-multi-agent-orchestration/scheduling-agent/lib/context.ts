import { addDays } from './dates'
import type { Repository } from './db/repository'
import type { RuleContext } from './rules'
import type { Schedule } from './types'

// Everything the rules need for one week: the staff, the standing rules, the dated records,
// and the closings at the end of the week before, which bind the first morning of this week.
export async function loadContext(repo: Repository, weekStart: string): Promise<RuleContext> {
  const to = addDays(weekStart, 6)
  const lastDayBefore = addDays(weekStart, -1)
  const [staff, standing, timeOff, sickCalls, holidays, previous] = await Promise.all([
    repo.listStaff(),
    repo.listStanding(),
    repo.listTimeOff(weekStart, to),
    repo.listSickCalls(weekStart, to),
    repo.listHolidays(weekStart, to),
    repo.getSchedule(addDays(weekStart, -7)),
  ])
  const previousClosings = (previous?.assignments ?? [])
    .filter((a) => a.date === lastDayBefore && a.shift === 'closing')
    .map((a) => a.employeeId)
  return { staff, standing, timeOff, sickCalls, holidays, previousClosings }
}

// The saved week, or an empty draft.
export async function loadSchedule(repo: Repository, weekStart: string): Promise<Schedule> {
  return (await repo.getSchedule(weekStart)) ?? { weekStart, status: 'draft', assignments: [] }
}
