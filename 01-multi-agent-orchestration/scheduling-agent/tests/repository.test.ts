import { describe, expect, it } from 'vitest'
import { createMemoryRepository } from '@/lib/db/repository'
import { loadContext, loadSchedule } from '@/lib/context'
import { STAFF } from '@/lib/seed'
import { validSchedule, WEEK } from './fixtures'

describe('repository', () => {
  it('saves a week and reads it back', async () => {
    const repo = createMemoryRepository({ staff: STAFF })
    await repo.saveSchedule(validSchedule())
    expect((await repo.getSchedule(WEEK))?.assignments).toHaveLength(21)
  })

  it('loads an empty draft for a week with nothing saved', async () => {
    const repo = createMemoryRepository({ staff: STAFF })
    expect(await loadSchedule(repo, WEEK)).toEqual({ weekStart: WEEK, status: 'draft', assignments: [] })
  })

  it('loads the rule context for a week, including time off that overlaps it', async () => {
    const repo = createMemoryRepository({
      staff: STAFF,
      timeOff: [{ employeeId: 'joel', from: '2026-11-20', to: '2026-11-23' }],
    })
    const ctx = await loadContext(repo, WEEK)
    expect(ctx.timeOff).toHaveLength(1)
    expect(ctx.staff).toHaveLength(8)
  })
})
