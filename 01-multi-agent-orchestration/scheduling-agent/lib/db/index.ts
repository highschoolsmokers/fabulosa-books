import { HOLIDAYS, STAFF, STANDING } from '../seed'
import { createNeonRepository } from './neon'
import { createMemoryRepository } from './repository'
import type { Repository } from './repository'

export { standingKey } from './repository'

// Without DATABASE_URL the app keeps its data in memory, seeded from lib/seed.ts, for development.
// Restarting the server resets it. Production must set DATABASE_URL: without it, every page that reads data fails.
let memory: Repository | undefined

export function getRepository(): Repository {
  if (process.env.DATABASE_URL) return createNeonRepository(process.env.DATABASE_URL)
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL is not set. The in-memory store is for development only.')
  }
  memory ??= createMemoryRepository({ staff: STAFF, standing: STANDING, holidays: HOLIDAYS })
  return memory
}
