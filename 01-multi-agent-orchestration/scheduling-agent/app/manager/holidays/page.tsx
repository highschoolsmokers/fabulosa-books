import { requireManager } from '@/lib/auth'
import { getRepository } from '@/lib/db'
import { addDays, storeToday } from '@/lib/dates'
import { deleteHoliday, saveHoliday } from '../actions'

export const dynamic = 'force-dynamic'

export default async function HolidaysPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  await requireManager()
  const { notice, error } = await searchParams
  const today = storeToday()
  const holidays = await getRepository().listHolidays(addDays(today, -365), addDays(today, 365))
  return (
    <>
      <h1>Holidays</h1>
      <p>Uncheck every shift to close the store that day. Uncheck one to drop that shift.</p>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      <ul>
        {holidays.map((h) => (
          <li key={h.date}>
            {h.date} · {h.name} · {h.shifts.length === 0 ? 'closed' : h.shifts.join(', ')}
            <form action={deleteHoliday}>
              <input type="hidden" name="date" value={h.date} />
              <button type="submit">Remove</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={saveHoliday}>
        <label>
          Date
          <input type="date" name="date" required />
        </label>
        <label>
          Name
          <input name="name" maxLength={60} />
        </label>
        <fieldset>
          <legend>Shifts that run</legend>
          <label>
            <input type="checkbox" name="shift" value="opening" defaultChecked /> Opening
          </label>
          <label>
            <input type="checkbox" name="shift" value="mid" defaultChecked /> Mid
          </label>
          <label>
            <input type="checkbox" name="shift" value="closing" defaultChecked /> Closing
          </label>
        </fieldset>
        <button type="submit">Save holiday</button>
      </form>
    </>
  )
}
