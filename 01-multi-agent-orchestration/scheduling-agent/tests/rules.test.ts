import { describe, expect, it } from 'vitest'
import { validateSchedule, type RuleContext, type Violation } from '@/lib/rules'
import type { Holiday } from '@/lib/types'
import { ctx, validSchedule, withAssignment } from './fixtures'

const rules = (violations: Violation[]) => violations.map((v) => v.rule)
const check = (schedule = validSchedule(), context: RuleContext = ctx, complete = true) =>
  validateSchedule(schedule, context, { complete })

describe('validateSchedule', () => {
  it('accepts the fixture week', () => {
    expect(check()).toEqual([])
  })

  it('flags an empty slot when the week must be complete', () => {
    const s = validSchedule()
    s.assignments = s.assignments.filter((a) => !(a.date === '2026-11-25' && a.shift === 'mid'))
    const [v] = check(s)
    expect(v).toMatchObject({ rule: 'unfilled', date: '2026-11-25', shift: 'mid' })
    expect(v.message).toBe('Wednesday 2026-11-25 mid has no one assigned.')
  })

  it('allows empty slots while a week is being built', () => {
    const s = validSchedule()
    s.assignments = s.assignments.filter((a) => a.date !== '2026-11-25')
    expect(check(s, ctx, false)).toEqual([])
  })

  it('flags two people on one slot', () => {
    const s = validSchedule()
    s.assignments.push({ date: '2026-11-25', shift: 'mid', employeeId: 'johnny' })
    expect(rules(check(s, ctx, false))).toContain('double-filled')
  })

  it('flags an id that is not on staff', () => {
    expect(rules(check(withAssignment(validSchedule(), '2026-11-25', 'mid', 'nobody')))).toContain('unknown-employee')
  })

  it('flags a whole-day standing constraint', () => {
    // Marcus doesn't work Sundays.
    expect(rules(check(withAssignment(validSchedule(), '2026-11-22', 'closing', 'marcus')))).toContain('unavailable')
  })

  it('respects shift-specific standing constraints', () => {
    // Dylan can open on Tuesday but can't close.
    expect(rules(check(withAssignment(validSchedule(), '2026-11-24', 'closing', 'dylan')))).toContain('unavailable')
    expect(rules(check())).not.toContain('unavailable')
  })

  it('flags approved time off on the dates it covers', () => {
    const timeOff = [{ employeeId: 'joel', from: '2026-11-25', to: '2026-11-25' }]
    expect(rules(check(validSchedule(), { ...ctx, timeOff }))).toEqual(['time-off'])
  })

  it('flags a day recorded as a sick day', () => {
    const sickCalls = [{ id: 's1', employeeId: 'joel', date: '2026-11-25' }]
    expect(rules(check(validSchedule(), { ...ctx, sickCalls }))).toEqual(['sick'])
  })

  it('flags shifts on a day the store is closed', () => {
    const holidays = [{ date: '2026-11-26', name: 'Thanksgiving', shifts: [] }]
    const found = rules(check(validSchedule(), { ...ctx, holidays }))
    expect(found.filter((r) => r === 'closed-slot')).toHaveLength(3)
    expect(found).not.toContain('unfilled')
  })

  it('does not ask for a shift the holiday removes', () => {
    // Saturday runs only opening and mid, so the closing slot isn't needed.
    const holidays: Holiday[] = [{ date: '2026-11-28', name: 'Test day', shifts: ['opening', 'mid'] }]
    const s = validSchedule()
    s.assignments = s.assignments.filter((a) => !(a.date === '2026-11-28' && a.shift === 'closing'))
    expect(check(s, { ...ctx, holidays: [...holidays] })).toEqual([])
  })

  it('flags a person who closes and opens the next morning', () => {
    // Marcus closes Tuesday; opening on Wednesday breaks the rest rule.
    expect(rules(check(withAssignment(validSchedule(), '2026-11-25', 'opening', 'marcus')))).toContain(
      'rest-after-closing',
    )
  })

  it('flags two shifts on one day', () => {
    // Violet already works Wednesday mid.
    expect(rules(check(withAssignment(validSchedule(), '2026-11-25', 'closing', 'violet')))).toContain('double-booked')
  })

  it('flags a non-key-holder on opening or closing', () => {
    expect(rules(check(withAssignment(validSchedule(), '2026-11-22', 'opening', 'violet')))).toContain(
      'needs-key-holder',
    )
  })

  it('flags a person who closed the last night of the week before and opens Sunday', () => {
    // Alvin opens Sunday. A Saturday closing in the week before blocks that opening.
    expect(rules(check(validSchedule(), { ...ctx, previousClosings: ['alvin'] }))).toContain('rest-after-closing')
    expect(rules(check(validSchedule(), { ...ctx, previousClosings: ['marcus'] }))).not.toContain('rest-after-closing')
  })

  it('flags anyone over their weekly limit', () => {
    // Melissa is on call with a limit of two.
    let s = withAssignment(validSchedule(), '2026-11-23', 'mid', 'melissa')
    s = withAssignment(s, '2026-11-25', 'mid', 'melissa')
    expect(check(s).filter((v) => v.rule === 'over-max')).toEqual([
      { rule: 'over-max', employeeId: 'melissa', message: 'Melissa has 3 shifts; the limit is 2.' },
    ])
  })
})
