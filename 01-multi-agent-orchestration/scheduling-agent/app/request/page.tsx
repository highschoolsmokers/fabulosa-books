import { getRepository } from '@/lib/db'
import { submitRequest } from '../actions'

export const dynamic = 'force-dynamic'

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>
}) {
  const { sent, error } = await searchParams
  const staff = await getRepository().listStaff()
  return (
    <>
      <h1>Request time off</h1>
      <p>Choose your name and the dates. A sick report covers one day. The manager approves every request.</p>
      {sent && <p className="notice">Request sent. The manager will review it.</p>}
      {error && <p className="error">{error}</p>}
      <form action={submitRequest}>
        <label>
          Name
          <select name="employeeId" required defaultValue="">
            <option value="" disabled>
              Choose
            </option>
            {staff.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Kind</legend>
          <label>
            <input type="radio" name="kind" value="pto" defaultChecked /> Time off
          </label>
          <label>
            <input type="radio" name="kind" value="sick" /> Sick
          </label>
        </fieldset>
        <label>
          First day
          <input type="date" name="from" required />
        </label>
        <label>
          Last day (time off only)
          <input type="date" name="to" />
        </label>
        <label>
          Note
          <input name="note" maxLength={200} />
        </label>
        <button type="submit">Send request</button>
      </form>
    </>
  )
}
