import { describe, expect, it } from 'vitest'
import { createMemoryRepository } from '@/lib/db/repository'
import { loadContext, loadSchedule } from '@/lib/context'
import { STAFF, STANDING } from '@/lib/seed'
import { validSchedule, WEEK } from './fixtures'

describe('repository', () => {
  it('saves a week and reads it back', async () => {
    const repo = createMemoryRepository({ staff: STAFF })
    await repo.saveSchedule(validSchedule())
    expect((await repo.getSchedule(WEEK))?.assignments).toHaveLength(21)
  })

  it('removes only the standing rule it names', async () => {
    const repo = createMemoryRepository({ staff: STAFF, standing: STANDING })
    await repo.addStanding({ employeeId: 'dylan', day: 2 }) // Tuesday, whole day
    await repo.removeStanding('dylan', 2, ['closing'])
    const left = (await repo.listStanding()).filter((r) => r.employeeId === 'dylan' && r.day === 2)
    expect(left).toEqual([{ employeeId: 'dylan', day: 2 }])
  })

  it('loads an empty draft for a week with nothing saved', async () => {
    const repo = createMemoryRepository({ staff: STAFF })
    expect(await loadSchedule(repo, WEEK)).toEqual({ weekStart: WEEK, status: 'draft', assignments: [] })
  })

  it('carries the closings of the week before into the context', async () => {
    // A closing on Saturday 2026-11-21 blocks an opening on Sunday 2026-11-22.
    const previous = {
      weekStart: '2026-11-15',
      status: 'published' as const,
      assignments: [{ date: '2026-11-21', shift: 'closing' as const, employeeId: 'alvin' }],
    }
    const repo = createMemoryRepository({ staff: STAFF, schedules: [previous] })
    expect((await loadContext(repo, WEEK)).previousClosings).toEqual(['alvin'])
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

  it('keeps a session until it is deleted', async () => {
    const repo = createMemoryRepository()
    await repo.createSession('hash-a', Date.now() + 60_000)
    expect(await repo.findSession('hash-a')).not.toBeNull()
    await repo.deleteSession('hash-a')
    expect(await repo.findSession('hash-a')).toBeNull()
  })

  it('counts failed sign-ins only after the given time', async () => {
    const repo = createMemoryRepository()
    await repo.recordFailedLogin()
    await repo.recordFailedLogin()
    expect(await repo.countFailedLogins(Date.now() - 60_000)).toBe(2)
    expect(await repo.countFailedLogins(Date.now() + 60_000)).toBe(0)
  })
})
