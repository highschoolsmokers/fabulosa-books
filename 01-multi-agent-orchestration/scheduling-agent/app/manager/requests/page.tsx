import { requireManager } from '@/lib/auth'
import { getRepository } from '@/lib/db'
import { decideRequest } from '../actions'

export const dynamic = 'force-dynamic'

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  await requireManager()
  const { notice, error } = await searchParams
  const repo = getRepository()
  const [pending, staff] = await Promise.all([repo.listRequests('pending'), repo.listStaff()])
  const name = new Map(staff.map((e) => [e.id, e.name]))
  return (
    <>
      <h1>Requests</h1>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {pending.length === 0 && <p>No requests are waiting.</p>}
      <ul>
        {pending.map((r) => (
          <li key={r.id}>
            <strong>{name.get(r.employeeId)}</strong>: {r.kind === 'sick' ? 'sick on' : 'time off'} {r.from}
            {r.kind === 'pto' && r.to !== r.from ? ` to ${r.to}` : ''}
            {r.note ? ` (${r.note})` : ''}
            <form action={decideRequest}>
              <input type="hidden" name="id" value={r.id} />
              <button type="submit" name="decision" value="approve">
                Approve
              </button>
              <button type="submit" name="decision" value="reject">
                Reject
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  )
}
