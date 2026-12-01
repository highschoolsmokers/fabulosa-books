import Link from 'next/link'
import { requireManager } from '@/lib/auth'
import { logout } from '../actions'
import { getRepository } from '@/lib/db'
import { addDays, storeToday, weekStartFor } from '@/lib/dates'

export const dynamic = 'force-dynamic'

export default async function ManagerHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireManager()
  const { error } = await searchParams
  const thisWeek = weekStartFor(storeToday())
  const pending = await getRepository().listRequests('pending')
  return (
    <>
      <h1>Manager</h1>
      {error && <p role="alert">{error}</p>}
      <ul>
        <li>
          <Link href={`/manager/week/${thisWeek}`}>This week</Link>
        </li>
        <li>
          <Link href={`/manager/week/${addDays(thisWeek, 7)}`}>Next week</Link>
        </li>
        <li>
          <Link href="/manager/requests">Requests waiting: {pending.length}</Link>
        </li>
        <li>
          <Link href="/manager/staff">Staff and standing rules</Link>
        </li>
        <li>
          <Link href="/manager/holidays">Holidays</Link>
        </li>
      </ul>
      <form action={logout}>
        <button type="submit">Sign out</button>
      </form>
    </>
  )
}
