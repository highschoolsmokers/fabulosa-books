import { describe, expect, it } from 'vitest'
import { fill } from '@/lib/fill'
import { approvePto, approveSick } from '@/lib/requests'
import type { Request } from '@/lib/types'
import { ctx, validSchedule, WEEK } from './fixtures'

describe('approvePto', () => {
  it('removes the person’s shifts in the leave dates and returns the time off', () => {
    const req: Request = { id: 'r1', employeeId: 'joel', kind: 'pto', from: '2026-11-25', to: '2026-11-26', status: 'pending' }
    const { timeOff, removed } = approvePto(req, validSchedule().assignments)
    expect(timeOff).toEqual({ employeeId: 'joel', from: '2026-11-25', to: '2026-11-26', reason: undefined })
    expect(removed.map((a) => `${a.date} ${a.shift}`)).toEqual(['2026-11-25 opening'])
  })
})

describe('approveSick', () => {
  const req: Request = {
    id: 'r2',
    employeeId: 'dylan',
    kind: 'sick',
    from: '2026-11-25',
    to: '2026-11-25',
    note: 'flu',
    status: 'pending',
  }

  it('records the day and removes the person’s shifts on it', () => {
    const { sickCall, removed } = approveSick(req, validSchedule().assignments)
    expect(sickCall).toEqual({ id: 'r2', employeeId: 'dylan', date: '2026-11-25', shift: 'closing', reason: 'flu' })
    expect(removed.map((a) => a.shift)).toEqual(['closing'])
  })

  it('keeps the person off that day when the open shifts are covered', () => {
    const { sickCall, kept } = approveSick(req, validSchedule().assignments)
    expect(sickCall.shift).toBe('closing')
    const sickCtx = { ...ctx, sickCalls: [sickCall] }
    const result = fill(kept, WEEK, sickCtx)
    expect(result.unfilled).toEqual([])
    expect(result.assignments.some((a) => a.employeeId === 'dylan' && a.date === '2026-11-25')).toBe(false)
    expect(result.assignments.filter((a) => a.coveredFor === 'dylan')).toHaveLength(1)
  })
})
