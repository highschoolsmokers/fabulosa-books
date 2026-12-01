import { notFound } from 'next/navigation'
import { Calendar } from '@/components/Calendar'
import { loadContext, loadSchedule } from '@/lib/context'
import { sameSlot, slotsForWeek } from '@/lib/calendar'
import { requireManager } from '@/lib/auth'
import { getRepository } from '@/lib/db'
import { isWeekStart } from '@/lib/dates'
import { candidatesFor } from '@/lib/fill'
import { validateSchedule } from '@/lib/rules'
import { fillOpen, publish, setShift } from '../../actions'

export const dynamic = 'force-dynamic'

// The manager's calendar for one week: fill, edit any shift, and publish.
export default async function WeekPage({
  params,
  searchParams,
}: {
  params: Promise<{ weekStart: string }>
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  await requireManager()
  const { weekStart } = await params
  if (!isWeekStart(weekStart)) notFound()
  const { notice, error } = await searchParams

  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const open = slotsForWeek(weekStart, ctx.holidays).filter((s) => !schedule.assignments.some((a) => sameSlot(a, s)))
  const problems = validateSchedule(schedule, ctx)

  return (
    <>
      <h1>
        Week of {weekStart}
        <span className="status">{schedule.status}</span>
      </h1>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}

      <div>
        <form action={fillOpen}>
          <input type="hidden" name="weekStart" value={weekStart} />
          <button type="submit">Fill {open.length} open shift(s)</button>
        </form>
        <form action={publish}>
          <input type="hidden" name="weekStart" value={weekStart} />
          <button type="submit">Publish</button>
        </form>
        <p>
          <a href={`/manager/week/${weekStart}/review`}>Review fairness and draft the announcement</a>
        </p>
        <p>Publishing needs every shift filled and no rule broken. {problems.length > 0 && `${problems.length} problem(s) to fix.`}</p>
      </div>

      <Calendar
        weekStart={weekStart}
        assignments={schedule.assignments}
        staff={ctx.staff}
        holidays={ctx.holidays}
        renderCell={(slot, assignment) => {
          const others = schedule.assignments.filter((a) => !sameSlot(a, slot))
          const options = candidatesFor(slot, others, weekStart, ctx)
          // The current person stays in the list even when a rule would now refuse them, so the select shows them.
          const current = ctx.staff.find((e) => e.id === assignment?.employeeId)
          const choices = current && !options.some((e) => e.id === current.id) ? [current, ...options] : options
          return (
            <form action={setShift}>
              <input type="hidden" name="weekStart" value={weekStart} />
              <input type="hidden" name="date" value={slot.date} />
              <input type="hidden" name="shift" value={slot.shift} />
              <select name="employeeId" defaultValue={assignment?.employeeId ?? ''} aria-label="Person for this shift">
                <option value="">Open</option>
                {choices.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
              <button type="submit">Set</button>
            </form>
          )
        }}
      />
    </>
  )
}
