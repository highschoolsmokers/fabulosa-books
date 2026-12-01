import { notFound } from 'next/navigation'
import { Calendar } from '@/components/Calendar'
import { getRepository } from '@/lib/db'
import { addDays, isWeekStart } from '@/lib/dates'

export const dynamic = 'force-dynamic'

// The staff view of one week. Read-only, and only once the manager has published it.
export default async function PublishedWeek({ params }: { params: Promise<{ weekStart: string }> }) {
  const { weekStart } = await params
  if (!isWeekStart(weekStart)) notFound()
  const repo = getRepository()
  const schedule = await repo.getSchedule(weekStart)
  if (!schedule || schedule.status !== 'published') notFound()
  const [staff, holidays] = await Promise.all([repo.listStaff(), repo.listHolidays(weekStart, addDays(weekStart, 6))])
  return (
    <>
      <h1>Week of {weekStart}</h1>
      <Calendar weekStart={weekStart} assignments={schedule.assignments} staff={staff} holidays={holidays} />
    </>
  )
}
