import { describe, expect, it } from 'vitest'
import { coverCandidates, swapShifts } from '@/lib/cover'
import { validateSchedule } from '@/lib/rules'
import { ctx, validSchedule } from './fixtures'

describe('coverCandidates', () => {
  it('lists only people who can legally take the shift, fewest shifts first', () => {
    const schedule = validSchedule()
    // Dylan has Wednesday closing. Violet is already on Wednesday mid, Joel on
    // Wednesday opening, and Melissa and Johnny are not key holders.
    const out = schedule.assignments.find((a) => a.day === 3 && a.shift === 'closing')!

    const ids = coverCandidates(schedule, out, ctx).map((e) => e.id)
    expect(ids).toEqual(['billy', 'marcus', 'alvin'])
  })
})

describe('swapShifts', () => {
  it('a trade that keeps every rule passes', () => {
    // Melissa and Violet swap Friday and Saturday mid.
    const swapped = swapShifts(validSchedule(), { day: 5, shift: 'mid' }, { day: 6, shift: 'mid' })
    expect(validateSchedule(swapped, ctx)).toEqual([])
  })

  it('a trade that breaks a standing rule is caught', () => {
    // Johnny takes Monday opening and Marcus takes Sunday mid. Marcus can't work Sundays.
    const swapped = swapShifts(validSchedule(), { day: 0, shift: 'mid' }, { day: 1, shift: 'opening' })
    expect(validateSchedule(swapped, ctx)).toContainEqual(
      expect.objectContaining({ rule: 'unavailable', employeeId: 'marcus' }),
    )
  })
})
