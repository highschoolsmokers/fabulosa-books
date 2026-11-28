// #region tools-top
import { tool } from 'ai'
import { z } from 'zod'
import { coverCandidates, type Slot, swapShifts } from '../cover'
import type { Repository } from '../db/repository'
import { addDays, isWeekStart } from '../dates'
import { type RuleContext, validateSchedule } from '../rules'
import { DAY_NAMES, formatHour, shiftTimes } from '../store'
import type { Schedule } from '../types'

const weekStart = z
  .string()
  .refine(isWeekStart, 'Must be a Sunday in YYYY-MM-DD format.')
  .describe('The Sunday that starts the week, YYYY-MM-DD.')

const assignment = z.object({
  day: z.number().int().min(0).max(6).describe('0 = Sunday … 6 = Saturday'),
  shift: z.enum(['opening', 'mid', 'closing']),
  employeeId: z.string().describe('An id from getStaff, such as "alvin".'),
})

export const scheduleInput = z.object({
  weekStart,
  assignments: z.array(assignment).describe('One entry per filled shift; 21 for a full week.'),
})

// Zod checks the range; this narrows `number` to the `Day` type.
export const toSchedule = (input: z.infer<typeof scheduleInput>) => input as Schedule

export async function ruleContext(repo: Repository, week: string): Promise<RuleContext> {
  const [staff, unavailability, timeOff] = await Promise.all([
    repo.listStaff(),
    repo.listUnavailability(),
    repo.listTimeOff(week, addDays(week, 6)),
  ])
  return { staff, unavailability, timeOff }
}
// #endregion tools-top

// #region read-tools
export function createReadTools(repo: Repository) {
  return {
    getStaff: tool({
      description:
        'List every employee with their id, whether they are regular or on-call, ' +
        'whether they hold keys, and their weekly shift limit.',
      inputSchema: z.object({}),
      execute: () => repo.listStaff(),
    }),

    getAvailability: tool({
      description:
        'Standing unavailability and time-off requests that affect one week. ' +
        'Call this before proposing a schedule.',
      inputSchema: z.object({ weekStart }),
      execute: async ({ weekStart }) => {
        const { unavailability, timeOff } = await ruleContext(repo, weekStart)
        return {
          standing: unavailability.map((u) => ({
            employeeId: u.employeeId,
            day: DAY_NAMES[u.day],
            shifts: u.shifts ?? 'all day',
          })),
          timeOff,
        }
      },
    }),

    getSchedule: tool({
      description: 'The saved schedule for a week, or null if none is saved.',
      inputSchema: z.object({ weekStart }),
      execute: async ({ weekStart }) => {
        const schedule = await repo.getSchedule(weekStart)
        if (!schedule) return null
        return {
          weekStart,
          assignments: schedule.assignments.map((a) => {
            const t = shiftTimes(a.day, a.shift)
            return { ...a, when: `${DAY_NAMES[a.day]} ${formatHour(t.start)}–${formatHour(t.end)}` }
          }),
        }
      },
    }),
  }
}
// #endregion read-tools

// #region write-tools
export function createWriteTools(repo: Repository) {
  return {
    // Dry run. Returns the violations so the agent can fix them and try again.
    proposeSchedule: tool({
      description:
        'Check a full week against the store rules without saving it. ' +
        'Returns every violation. Fix them and propose again until the list is empty.',
      inputSchema: scheduleInput,
      execute: async (input) => {
        const schedule = toSchedule(input)
        const violations = validateSchedule(schedule, await ruleContext(repo, schedule.weekStart))
        return { valid: violations.length === 0, violations }
      },
    }),

    // The only tool that writes. The agent config requires a person to approve
    // each call, and the tool validates again before it writes: the model's
    // earlier dry run proves nothing about the input it sends now.
    saveSchedule: tool({
      description:
        'Save a week that proposeSchedule has already accepted. ' +
        'The store manager must approve the save.',
      inputSchema: scheduleInput,
      execute: async (input) => {
        const schedule = toSchedule(input)
        const violations = validateSchedule(schedule, await ruleContext(repo, schedule.weekStart))
        if (violations.length > 0) {
          return { saved: false as const, violations }
        }
        await repo.saveSchedule(schedule)
        return { saved: true as const, weekStart: schedule.weekStart }
      },
    }),
  }
}
// #endregion write-tools

// #region cover-tools
// A day and a shift in a saved week, such as the shift a sick call leaves open.
const slot = z.object({
  day: z.number().int().min(0).max(6).describe('0 = Sunday … 6 = Saturday'),
  shift: z.enum(['opening', 'mid', 'closing']),
})

export function createCoverTools(repo: Repository) {
  return {
    // Read-only. The rules decide who may take a shift; nothing is saved.
    findCover: tool({
      description:
        'For a shift that just opened, such as a sick call, list the staff who can legally ' +
        'take it, fewest shifts first. Give the day and the shift. Nothing is saved.',
      inputSchema: z.object({ weekStart, ...slot.shape }),
      execute: async ({ weekStart, day, shift }) => {
        const schedule = await repo.getSchedule(weekStart)
        const out = schedule?.assignments.find((a) => a.day === day && a.shift === shift)
        if (!schedule || !out) {
          return { candidates: [], reason: 'Nobody is assigned to that shift in a saved week.' }
        }
        const eligible = coverCandidates(schedule, out, await ruleContext(repo, weekStart))
        return { candidates: eligible.map((e) => ({ employeeId: e.id, name: e.name })) }
      },
    }),

    // Dry run for a trade, like proposeSchedule: it returns the swapped week and
    // the violations, and saves nothing.
    proposeSwap: tool({
      description:
        'Check a trade in which the people on two shifts of a saved week swap places. ' +
        'Returns the violations and the swapped week. Nothing is saved.',
      inputSchema: z.object({ weekStart, first: slot, second: slot }),
      execute: async ({ weekStart, first, second }) => {
        const a = first as Slot // Zod checks the range; this narrows `number` to `Day`.
        const b = second as Slot
        const schedule = await repo.getSchedule(weekStart)
        const held = (s: Slot) =>
          schedule?.assignments.some((x) => x.day === s.day && x.shift === s.shift) ?? false
        if (!schedule || !held(a) || !held(b)) {
          return { valid: false, violations: [], reason: 'Both shifts need someone assigned in a saved week.' }
        }
        const week = swapShifts(schedule, a, b)
        const violations = validateSchedule(week, await ruleContext(repo, weekStart))
        return { valid: violations.length === 0, violations, week }
      },
    }),
  }
}
// #endregion cover-tools
