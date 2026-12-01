import { describe, expect, it } from 'vitest'
import { slotsForWeek, shiftsOn } from '@/lib/calendar'
import { addDays, isWeekStart, weekDates, weekStartFor } from '@/lib/dates'
import type { Holiday } from '@/lib/types'

describe('dates', () => {
  it('finds the Sunday that starts a week', () => {
    expect(weekStartFor('2026-11-25')).toBe('2026-11-22')
    expect(isWeekStart('2026-11-23')).toBe(false)
  })

  it('counts seven days from the week start', () => {
    expect(weekDates('2026-11-22')[6]).toBe('2026-11-28')
    expect(addDays('2026-11-28', 1)).toBe('2026-11-29')
  })
})

describe('slots', () => {
  it('has 21 slots in a normal week', () => {
    expect(slotsForWeek('2026-11-22', [])).toHaveLength(21)
  })

  it('leaves out the shifts a holiday closes', () => {
    const holidays: Holiday[] = [
      { date: '2026-11-26', name: 'Thanksgiving', shifts: [] },
      { date: '2026-12-24', name: 'Christmas Eve', shifts: ['opening', 'mid'] },
    ]
    expect(slotsForWeek('2026-11-22', holidays)).toHaveLength(18)
    expect(shiftsOn('2026-12-24', holidays)).toEqual(['opening', 'mid'])
  })
})
