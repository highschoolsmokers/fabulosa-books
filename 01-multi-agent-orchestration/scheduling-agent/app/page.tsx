import Link from 'next/link'
import { getRepository } from '@/lib/db'
import { addDays, storeToday } from '@/lib/dates'

export const dynamic = 'force-dynamic'

// The staff view: every published week, from four weeks back to four weeks ahead.
export default async function Home() {
  const today = storeToday()
  const weeks = await getRepository().listSchedules(addDays(today, -28), addDays(today, 28))
  const published = weeks.filter((s) => s.status === 'published')
  return (
    <>
      <h1>Published schedules</h1>
      {published.length === 0 && <p>Nothing is published yet.</p>}
      <ul>
        {published.map((s) => (
          <li key={s.weekStart}>
            <Link href={`/published/${s.weekStart}`}>Week of {s.weekStart}</Link>
          </li>
        ))}
      </ul>
      <p>
        Need time off or a sick day? <Link href="/request">Send a request</Link>.
      </p>
    </>
  )
}
