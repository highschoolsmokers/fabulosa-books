import { sameSlot, slotsForWeek } from './calendar'
import { validateSchedule, type RuleContext } from './rules'
import { SHIFT_TYPES } from './store'
import type { Assignment, Employee, Slot } from './types'

export interface FillResult {
  assignments: Assignment[]
  unfilled: Slot[]
}

// The search gives up after this many steps and places what it can instead.
const SEARCH_LIMIT = 5000

// The problems a list of assignments has, by message.
function problemsOf(weekStart: string, assignments: Assignment[], ctx: RuleContext): Set<string> {
  return new Set(validateSchedule({ weekStart, status: 'draft', assignments }, ctx, { complete: false }).map((v) => v.message))
}

// Who can take `slot`, least-loaded first, then fewest closings, then name. A candidate is judged
// only by the problems it adds, so a problem the week already has doesn't rule everyone out.
export function candidatesFor(slot: Slot, assignments: Assignment[], weekStart: string, ctx: RuleContext): Employee[] {
  const load = (id: string) => assignments.filter((a) => a.employeeId === id).length
  const closings = (id: string) => assignments.filter((a) => a.employeeId === id && a.shift === 'closing').length
  const before = problemsOf(weekStart, assignments, ctx)
  return ctx.staff
    .filter((e) => {
      const after = problemsOf(weekStart, [...assignments, { ...slot, employeeId: e.id }], ctx)
      return [...after].every((message) => before.has(message))
    })
    .sort((a, b) => load(a.id) - load(b.id) || closings(a.id) - closings(b.id) || a.name.localeCompare(b.name))
}

// A new assignment in a slot that a recorded absence opened covers the person who left it:
// the latest absence on that shift, since a cover who goes out opens the slot again.
function markCover(a: Assignment, ctx: RuleContext): Assignment {
  const latest = ctx.sickCalls.filter((s) => s.date === a.date && s.shift === a.shift).at(-1)
  return latest ? { ...a, coveredFor: latest.employeeId } : a
}

// Fill the open slots, keeping `base` as it is. Deterministic: the same inputs give the same week.
export function fill(base: Assignment[], weekStart: string, ctx: RuleContext, slots?: Slot[]): FillResult {
  const result = fillSlots(base, weekStart, ctx, slots)
  const isNew = (a: Assignment) => !base.some((b) => sameSlot(b, a))
  return {
    assignments: result.assignments.map((a) => (isNew(a) ? markCover(a, ctx) : a)),
    unfilled: result.unfilled,
  }
}

function fillSlots(base: Assignment[], weekStart: string, ctx: RuleContext, slots?: Slot[]): FillResult {
  const open = (slots ?? slotsForWeek(weekStart, ctx.holidays)).filter((s) => !base.some((a) => sameSlot(a, s)))

  // The most constrained slot goes first: the one with the fewest candidates.
  const ordered = open
    .map((slot) => ({ slot, options: candidatesFor(slot, base, weekStart, ctx).length }))
    .sort(
      (a, b) =>
        a.options - b.options ||
        a.slot.date.localeCompare(b.slot.date) ||
        SHIFT_TYPES.indexOf(a.slot.shift) - SHIFT_TYPES.indexOf(b.slot.shift),
    )
    .map((x) => x.slot)

  // Depth-first search with backtracking, so a full week is found when the search finishes within SEARCH_LIMIT steps.
  const current = [...base]
  let budget = SEARCH_LIMIT
  const search = (i: number): boolean => {
    if (i === ordered.length) return true
    if (budget-- <= 0) return false
    const slot = ordered[i]
    for (const e of candidatesFor(slot, current, weekStart, ctx)) {
      current.push({ ...slot, employeeId: e.id })
      if (search(i + 1)) return true
      current.pop()
    }
    return false
  }
  if (search(0)) return { assignments: current, unfilled: [] }

  // No full fill within the limit: place what can be placed, one slot at a time.
  const placed = [...base]
  const unfilled: Slot[] = []
  for (const slot of ordered) {
    const [pick] = candidatesFor(slot, placed, weekStart, ctx)
    if (pick) placed.push({ ...slot, employeeId: pick.id })
    else unfilled.push(slot)
  }
  return { assignments: placed, unfilled }
}
