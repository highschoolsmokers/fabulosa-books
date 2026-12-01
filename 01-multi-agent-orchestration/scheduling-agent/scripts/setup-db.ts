// Create the tables and load the starting staff, standing rules, and holidays.
// Run with: npm run db:setup  (reads DATABASE_URL from .env.local)
// Safe to run again: it adds missing rows and never overwrites a manager's edits. The one exception: standing rules load only into an empty table, so a run after every rule was removed loads them again.
import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'
import { HOLIDAYS, STAFF, STANDING } from '../lib/seed.ts'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set. Run `vercel env pull .env.local` first.')
  process.exit(1)
}
const sql = neon(url)

const schema = await readFile(new URL('../lib/db/schema.sql', import.meta.url), 'utf8')
for (const statement of schema.split(';').map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean)) {
  await sql.query(statement)
}

// The standing rules load only into an empty table, so a re-run keeps the manager's rules.
const [{ count }] = (await sql`SELECT COUNT(*)::int AS count FROM standing_rules`) as { count: number }[]

await sql.transaction([
  ...STAFF.map(
    (e) => sql`
      INSERT INTO employees (id, name, kind, key_holder, max_shifts)
      VALUES (${e.id}, ${e.name}, ${e.kind}, ${e.keyHolder}, ${e.maxShiftsPerWeek})
      ON CONFLICT (id) DO NOTHING`,
  ),
  ...(count === 0
    ? STANDING.map(
        (r) => sql`
          INSERT INTO standing_rules (employee_id, weekday, shifts)
          VALUES (${r.employeeId}, ${r.day}, ${r.shifts ?? null})`,
      )
    : []),
  ...HOLIDAYS.map(
    (h) => sql`
      INSERT INTO holidays (date, name, shifts) VALUES (${h.date}, ${h.name}, ${h.shifts})
      ON CONFLICT (date) DO NOTHING`,
  ),
])

console.log(`Staff: ${STAFF.length}. Standing rules: ${count === 0 ? STANDING.length : 'kept'}. Holidays: ${HOLIDAYS.length}.`)
