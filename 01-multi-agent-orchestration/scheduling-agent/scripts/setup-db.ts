// Create the tables and load the staff, standing rules, and holidays.
// Run with: npm run db:setup  (reads DATABASE_URL from .env.local)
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

await sql.transaction([
  ...STAFF.map(
    (e) => sql`
      INSERT INTO employees (id, name, kind, key_holder, max_shifts)
      VALUES (${e.id}, ${e.name}, ${e.kind}, ${e.keyHolder}, ${e.maxShiftsPerWeek})
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name, kind = EXCLUDED.kind,
        key_holder = EXCLUDED.key_holder, max_shifts = EXCLUDED.max_shifts`,
  ),
  sql`DELETE FROM standing_rules`,
  ...STANDING.map(
    (r) => sql`
      INSERT INTO standing_rules (employee_id, weekday, shifts)
      VALUES (${r.employeeId}, ${r.day}, ${r.shifts ?? null})`,
  ),
  ...HOLIDAYS.map(
    (h) => sql`
      INSERT INTO holidays (date, name, shifts) VALUES (${h.date}, ${h.name}, ${h.shifts})
      ON CONFLICT (date) DO UPDATE SET name = EXCLUDED.name, shifts = EXCLUDED.shifts`,
  ),
])

console.log(`Loaded ${STAFF.length} employees, ${STANDING.length} standing rules, and ${HOLIDAYS.length} holidays.`)
