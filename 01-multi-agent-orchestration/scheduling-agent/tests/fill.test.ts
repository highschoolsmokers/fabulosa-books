import { describe, expect, it } from 'vitest'
import { candidatesFor, fill } from '@/lib/fill'
import { validateSchedule } from '@/lib/rules'
import { HOLIDAYS, STAFF, STANDING } from '@/lib/seed'
import { ctx, validSchedule, WEEK } from './fixtures'

const legal = (assignments: ReturnType<typeof fill>['assignments'], context = ctx) =>
  validateSchedule({ weekStart: WEEK, status: 'draft', assignments }, context)

describe('fill', () => {
  it('fills an empty week with a complete, legal schedule', () => {
    const result = fill([], WEEK, ctx)
    expect(result.unfilled).toEqual([])
    expect(result.assignments).toHaveLength(21)
    expect(legal(result.assignments)).toEqual([])
  })

  it('gives the same week for the same inputs', () => {
    expect(fill([], WEEK, ctx)).toEqual(fill([], WEEK, ctx))
  })

  it('keeps the assignments it is given', () => {
    const base = validSchedule().assignments.slice(0, 5)
    expect(fill(base, WEEK, ctx).assignments.slice(0, 5)).toEqual(base)
  })

  it('fills around a holiday and leaves its closed shifts out', () => {
    const holidayCtx = { ...ctx, holidays: HOLIDAYS }
    const { assignments, unfilled } = fill([], WEEK, holidayCtx)
    expect(unfilled).toEqual([])
    expect(assignments).toHaveLength(18) // Thanksgiving has no shifts
    expect(legal(assignments, holidayCtx)).toEqual([])
  })

  it('reports the slots it cannot fill instead of breaking a rule', () => {
    // Everyone is off on Monday.
    const standing = [...STANDING, ...STAFF.map((e) => ({ employeeId: e.id, day: 1 as const }))]
    const context = { ...ctx, standing }
    const result = fill([], WEEK, context)
    expect(result.unfilled.map((s) => s.date)).toEqual(['2026-11-23', '2026-11-23', '2026-11-23'])
    expect(validateSchedule({ weekStart: WEEK, status: 'draft', assignments: result.assignments }, context, { complete: false })).toEqual([])
  })

  it('lists cover candidates least-loaded first, leaving out the person who is out and the rest rule', () => {
    // Dylan is sick on Wednesday closing.
    const sickCtx = { ...ctx, sickCalls: [{ id: 's1', employeeId: 'dylan', date: '2026-11-25' }] }
    const base = validSchedule().assignments.filter((a) => !(a.date === '2026-11-25' && a.shift === 'closing'))
    const ids = candidatesFor({ date: '2026-11-25', shift: 'closing' }, base, WEEK, sickCtx).map((e) => e.id)
    // Alvin is out: he opens Thursday, so he can't close Wednesday.
    expect(ids).toEqual(['billy', 'marcus'])
  })

  it('covers a sick shift and records who it covers', () => {
    const sickCtx = { ...ctx, sickCalls: [{ id: 's1', employeeId: 'dylan', date: '2026-11-25', shift: 'closing' as const }] }
    const base = validSchedule().assignments.filter((a) => !(a.date === '2026-11-25' && a.shift === 'closing'))
    const result = fill(base, WEEK, sickCtx)
    expect(result.unfilled).toEqual([])
    expect(result.assignments.find((a) => a.date === '2026-11-25' && a.shift === 'closing')).toMatchObject({
      employeeId: 'billy',
      coveredFor: 'dylan',
    })
    expect(legal(result.assignments, sickCtx)).toEqual([])
  })
})
