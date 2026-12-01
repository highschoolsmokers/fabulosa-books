import { notFound } from 'next/navigation'
import { draftAnnouncement } from '@/lib/agents/announcement'
import { reviewFairness } from '@/lib/agents/reviewer'
import { addDays, isWeekStart } from '@/lib/dates'
import { requireManager } from '@/lib/auth'
import { loadContext, loadSchedule } from '@/lib/context'
import { getRepository } from '@/lib/db'
import { fairnessStats } from '@/lib/fairness'

export const dynamic = 'force-dynamic'

// The model reads the counts and drafts the note. Nothing is sent or saved here.
export default async function ReviewPage({ params }: { params: Promise<{ weekStart: string }> }) {
  await requireManager()
  const { weekStart } = await params
  if (!isWeekStart(weekStart)) notFound()

  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  // Only published weeks count as history; a draft is not yet a shift someone worked.
  const history = (await repo.listSchedules(addDays(weekStart, -28), addDays(weekStart, -7)))
    .filter((s) => s.status === 'published')
    .flatMap((s) => s.assignments)

  let review: Awaited<ReturnType<typeof reviewFairness>> | undefined
  let announcement: string | undefined
  let failure: string | null = null
  try {
    ;[review, announcement] = await Promise.all([
      reviewFairness(fairnessStats(schedule.assignments, history, ctx.staff)),
      draftAnnouncement({ weekStart, assignments: schedule.assignments, staff: ctx.staff }),
    ])
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'unknown error'
    failure = `The model call failed: ${detail}. Check the AI Gateway credentials (see Part 3), then reload this page.`
  }

  const name = new Map(ctx.staff.map((e) => [e.id, e.name]))
  return (
    <>
      <h1>Review: week of {weekStart}</h1>
      {failure && <p className="error">{failure}</p>}
      {review && (
        <>
          <h2>Fairness</h2>
          <p>{review.summary}</p>
          <ul>
            {review.findings.map((f, i) => (
              <li key={i}>
                <strong>{f.severity}</strong> {name.get(f.employeeId) ?? f.employeeId}: {f.message}
              </li>
            ))}
          </ul>
        </>
      )}
      {announcement && (
        <>
          <h2>Announcement draft</h2>
          <pre>{announcement}</pre>
          <p>Nothing is sent. Copy the draft into the staff chat yourself.</p>
        </>
      )}
    </>
  )
}
