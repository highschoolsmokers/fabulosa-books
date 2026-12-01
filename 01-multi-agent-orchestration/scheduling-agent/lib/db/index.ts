import { HOLIDAYS, STAFF, STANDING } from '../seed'
import { createNeonRepository } from './neon'
import { createMemoryRepository } from './repository'
import type { Repository } from './repository'

// Without DATABASE_URL the app keeps its data in memory, seeded from lib/seed.ts.
// Restarting the server resets it. With DATABASE_URL set, the app uses Neon.
let memory: Repository | undefined

export function getRepository(): Repository {
  if (process.env.DATABASE_URL) return createNeonRepository(process.env.DATABASE_URL)
  memory ??= createMemoryRepository({ staff: STAFF, standing: STANDING, holidays: HOLIDAYS })
  return memory
}
