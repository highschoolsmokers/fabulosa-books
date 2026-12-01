import { addDays } from './dates'
import type { Repository } from './db/repository'
import type { RuleContext } from './rules'
import type { Schedule } from './types'

// Everything the rules need for one week: the staff, the standing rules, and the dated records.
export async function loadContext(repo: Repository, weekStart: string): Promise<RuleContext> {
  const to = addDays(weekStart, 6)
  const [staff, standing, timeOff, sickCalls, holidays] = await Promise.all([
    repo.listStaff(),
    repo.listStanding(),
    repo.listTimeOff(weekStart, to),
    repo.listSickCalls(weekStart, to),
    repo.listHolidays(weekStart, to),
  ])
  return { staff, standing, timeOff, sickCalls, holidays }
}

// The saved week, or an empty draft.
export async function loadSchedule(repo: Repository, weekStart: string): Promise<Schedule> {
  return (await repo.getSchedule(weekStart)) ?? { weekStart, status: 'draft', assignments: [] }
}
