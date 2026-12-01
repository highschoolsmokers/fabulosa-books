'use server'

import { redirect } from 'next/navigation'
import { requireManager } from '@/lib/auth'
import { loadContext, loadSchedule } from '@/lib/context'
import { sameSlot } from '@/lib/calendar'
import { getRepository, standingKey } from '@/lib/db'
import { isDate, isWeekStart, weekStartFor } from '@/lib/dates'
import { fill } from '@/lib/fill'
import { approvePto, approveSick } from '@/lib/requests'
import { validateSchedule, type Violation } from '@/lib/rules'
import { SHIFT_TYPES } from '@/lib/store'
import type { Day, Holiday, ShiftType, StandingRule } from '@/lib/types'

// Every action re-checks the manager, then sends the manager back with a short message.
function back(path: string, message: { notice?: string; error?: string }): string {
  const [key, value] = Object.entries(message)[0]
  return `${path}?${key}=${encodeURIComponent(value ?? '')}`
}

// Violations the change adds. Problems the week already had don't block the change.
function newProblems(before: Violation[], after: Violation[]): Violation[] {
  return after.filter((v) => !before.some((b) => b.message === v.message))
}

const weekPath = (weekStart: string) => `/manager/week/${weekStart}`

function asShift(value: string): ShiftType | null {
  return SHIFT_TYPES.includes(value as ShiftType) ? (value as ShiftType) : null
}

export async function fillOpen(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  if (!isWeekStart(weekStart)) redirect('/manager?error=That+is+not+a+week+start.')
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const result = fill(schedule.assignments, weekStart, ctx)
  await repo.saveSchedule({ ...schedule, assignments: result.assignments })
  if (result.unfilled.length > 0) {
    redirect(back(weekPath(weekStart), { error: `${result.unfilled.length} shift(s) could not be filled without breaking a rule.` }))
  }
  redirect(back(weekPath(weekStart), { notice: 'Filled every open shift.' }))
}

export async function setShift(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  const date = String(formData.get('date'))
  const shift = asShift(String(formData.get('shift')))
  if (!isWeekStart(weekStart) || !isDate(date) || !shift) redirect('/manager?error=That+shift+is+not+valid.')
  const employeeId = String(formData.get('employeeId') ?? '')
  const slot = { date, shift }
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const rest = schedule.assignments.filter((a) => !sameSlot(a, slot))
  const next = employeeId ? [...rest, { ...slot, employeeId }] : rest

  const before = validateSchedule(schedule, ctx, { complete: false })
  const after = validateSchedule({ ...schedule, assignments: next }, ctx, { complete: false })
  const problems = newProblems(before, after)
  if (problems.length > 0) redirect(back(weekPath(weekStart), { error: problems[0].message }))

  await repo.saveSchedule({ ...schedule, assignments: next })
  redirect(back(weekPath(weekStart), { notice: 'Saved.' }))
}

export async function publish(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  if (!isWeekStart(weekStart)) redirect('/manager?error=That+is+not+a+week+start.')
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const problems = validateSchedule(schedule, ctx)
  if (problems.length > 0) {
    const shown = problems.slice(0, 3).map((v) => v.message).join(' ')
    const more = problems.length > 3 ? ` and ${problems.length - 3} more.` : ''
    redirect(back(weekPath(weekStart), { error: `Not published: ${shown}${more}` }))
  }
  await repo.saveSchedule({ ...schedule, status: 'published' })
  redirect(back(weekPath(weekStart), { notice: 'Published. Staff can see it now.' }))
}

// Approving a request removes the affected shifts from the week, so the slots open for cover.
export async function decideRequest(formData: FormData) {
  await requireManager()
  const id = String(formData.get('id'))
  const decision = String(formData.get('decision'))
  const repo = getRepository()
  const req = await repo.getRequest(id)
  if (!req || req.status !== 'pending') redirect('/manager/requests?error=That+request+is+no+longer+pending.')

  if (decision === 'reject') {
    await repo.saveRequest({ ...req, status: 'rejected' })
    redirect('/manager/requests?notice=Rejected.')
  }

  const weekStart = weekStartFor(req.from)
  const schedule = await loadSchedule(repo, weekStart)
  let opened: number
  let kept
  if (req.kind === 'sick') {
    const result = approveSick(req, schedule.assignments)
    await repo.addSickCall(result.sickCall)
    opened = result.removed.length
    kept = result.kept
  } else {
    const result = approvePto(req, schedule.assignments)
    await repo.addTimeOff(result.timeOff)
    opened = result.removed.length
    kept = result.kept
  }
  await repo.saveSchedule({ ...schedule, assignments: kept })
  await repo.saveRequest({ ...req, status: 'approved' })
  redirect(back(weekPath(weekStart), { notice: `Approved. ${opened} shift(s) are open for cover.` }))
}

export async function saveEmployee(formData: FormData) {
  await requireManager()
  const repo = getRepository()
  const id = String(formData.get('id'))
  const raw = String(formData.get('maxShifts') ?? '').trim()
  const max = Number(raw)
  const employee = (await repo.listStaff()).find((e) => e.id === id)
  if (!employee) redirect('/manager/staff?error=No+such+person.')
  if (raw === '' || !Number.isInteger(max) || max < 0 || max > 7) {
    redirect('/manager/staff?error=Enter+a+weekly+limit+from+0+to+7.')
  }
  await repo.saveEmployee({ ...employee, maxShiftsPerWeek: max, keyHolder: formData.get('keyHolder') === 'on' })
  redirect('/manager/staff?notice=Saved.')
}

export async function addStanding(formData: FormData) {
  await requireManager()
  const repo = getRepository()
  const employeeId = String(formData.get('employeeId'))
  const day = Number(formData.get('day'))
  const shiftValue = String(formData.get('shift'))
  const shifts = shiftValue === 'all' ? undefined : asShift(shiftValue) ? [asShift(shiftValue) as ShiftType] : null
  const staff = await repo.listStaff()
  if (!staff.some((e) => e.id === employeeId) || !Number.isInteger(day) || day < 0 || day > 6 || shifts === null) {
    redirect('/manager/staff?error=Choose+a+person%2C+a+day%2C+and+a+shift.')
  }
  const key = standingKey(shifts)
  const existing = await repo.listStanding()
  if (existing.some((r) => r.employeeId === employeeId && r.day === day && standingKey(r.shifts) === key)) {
    redirect('/manager/staff?notice=That+rule+is+already+there.')
  }
  const rule: StandingRule = { employeeId, day: day as Day, ...(shifts ? { shifts } : {}) }
  await repo.addStanding(rule)
  redirect('/manager/staff?notice=Added.')
}

export async function removeStanding(formData: FormData) {
  await requireManager()
  const raw = String(formData.get('shifts') ?? 'all')
  const shifts = raw === 'all' ? undefined : raw.split(',').map(asShift).filter((s): s is ShiftType => s !== null)
  if (shifts && shifts.length === 0) redirect('/manager/staff?error=That+rule+has+no+valid+shifts.')
  await getRepository().removeStanding(String(formData.get('employeeId')), Number(formData.get('day')) as Day, shifts)
  redirect('/manager/staff?notice=Removed.')
}

// A closure can't be saved over people who are still on those shifts. Clear them first.
export async function saveHoliday(formData: FormData) {
  await requireManager()
  const date = String(formData.get('date'))
  if (!isDate(date)) redirect('/manager/holidays?error=Enter+a+date.')
  const shifts = formData.getAll('shift').map((s) => asShift(String(s))).filter((s): s is ShiftType => s !== null)
  const repo = getRepository()
  const schedule = await loadSchedule(repo, weekStartFor(date))
  const stranded = schedule.assignments.filter((a) => a.date === date && !shifts.includes(a.shift))
  if (stranded.length > 0) {
    redirect(
      `/manager/holidays?error=${encodeURIComponent(
        `${stranded.length} shift(s) that day are staffed. Set them to Open on the week page first.`,
      )}`,
    )
  }
  const holiday: Holiday = {
    date,
    name: String(formData.get('name') ?? '').trim() || 'Closed',
    shifts,
  }
  await repo.saveHoliday(holiday)
  redirect('/manager/holidays?notice=Saved.')
}

export async function deleteHoliday(formData: FormData) {
  await requireManager()
  await getRepository().deleteHoliday(String(formData.get('date')))
  redirect('/manager/holidays?notice=Removed.')
}
