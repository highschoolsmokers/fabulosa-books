import { requireManager } from '@/lib/auth'
import { getRepository, standingKey } from '@/lib/db'
import { DAY_NAMES } from '@/lib/store'
import { addStanding, removeStanding, saveEmployee } from '../actions'

export const dynamic = 'force-dynamic'

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  await requireManager()
  const { notice, error } = await searchParams
  const repo = getRepository()
  const [staff, standing] = await Promise.all([repo.listStaff(), repo.listStanding()])
  const name = new Map(staff.map((e) => [e.id, e.name]))
  return (
    <>
      <h1>Staff and constraints</h1>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}

      <h2>Limits</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Weekly limit</th>
            <th scope="col">Key holder</th>
            <th scope="col"></th>
          </tr>
        </thead>
        <tbody>
          {staff.map((e) => (
            <tr key={e.id}>
              <td>{e.name}</td>
              <td colSpan={3}>
                <form action={saveEmployee}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="number" name="maxShifts" min={0} max={7} defaultValue={e.maxShiftsPerWeek} aria-label={`Weekly limit for ${e.name}`} />
                  <label>
                    <input type="checkbox" name="keyHolder" defaultChecked={e.keyHolder} /> Key holder
                  </label>
                  <button type="submit">Save</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Standing rules</h2>
      <p>A standing rule repeats every week. Add one for each day a person can’t work.</p>
      <ul>
        {standing.map((r) => (
          <li key={`${r.employeeId}-${r.day}-${standingKey(r.shifts)}`}>
            {name.get(r.employeeId)} · {DAY_NAMES[r.day]} · {r.shifts ? r.shifts.join(', ') : 'all day'}
            <form action={removeStanding}>
              <input type="hidden" name="employeeId" value={r.employeeId} />
              <input type="hidden" name="day" value={r.day} />
              <input type="hidden" name="shifts" value={standingKey(r.shifts)} />
              <button type="submit">Remove</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addStanding}>
        <label>
          Person
          <select name="employeeId">
            {staff.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Day
          <select name="day">
            {DAY_NAMES.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label>
          Shift
          <select name="shift">
            <option value="all">All day</option>
            <option value="opening">Opening</option>
            <option value="mid">Mid</option>
            <option value="closing">Closing</option>
          </select>
        </label>
        <button type="submit">Add rule</button>
      </form>
    </>
  )
}
