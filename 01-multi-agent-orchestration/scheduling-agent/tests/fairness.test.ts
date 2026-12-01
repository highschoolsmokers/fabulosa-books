import { describe, expect, it } from 'vitest'
import { reviewFairness } from '@/lib/agents/reviewer'
import { fairnessStats } from '@/lib/fairness'
import { STAFF } from '@/lib/seed'
import { validSchedule } from './fixtures'
import { scriptedModel } from './mock-model'

describe('fairnessStats', () => {
  it('counts shifts, closings, and weekend shifts for each person', () => {
    const stats = fairnessStats(validSchedule().assignments, [], STAFF)
    expect(stats.find((s) => s.employeeId === 'dylan')?.thisWeek).toEqual({ shifts: 4, closings: 2, weekendShifts: 1 })
  })
})

describe('reviewFairness', () => {
  it('sends the counts to the reviewer and returns its findings', async () => {
    const reply = {
      findings: [{ severity: 'concern', employeeId: 'dylan', message: 'Dylan closes 2 of 7 nights.' }],
      summary: 'Closings are uneven.',
    }
    const { model, calls } = scriptedModel([{ text: JSON.stringify(reply) }])
    const stats = fairnessStats(validSchedule().assignments, [], STAFF)
    expect(await reviewFairness(stats, model)).toEqual(reply)
    expect(JSON.stringify(calls[0].prompt)).toContain('thisWeek')
  })
})
