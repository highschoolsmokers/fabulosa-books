'use server'

import { redirect } from 'next/navigation'
import { requireManager } from '@/lib/auth'
import { getRepository } from '@/lib/db'
import { isDate, weekStartFor } from '@/lib/dates'
import { fill } from '@/lib/fill'
import { loadContext, loadSchedule } from '@/lib/context'
import { sameSlot } from '@/lib/calendar'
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

export async function fillOpen(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const result = fill(schedule.assignments, weekStart, ctx)
  await repo.saveSchedule({ ...schedule, assignments: result.assignments })
  const week = `/manager/week/${weekStart}`
  if (result.unfilled.length > 0) {
    redirect(back(week, { error: `${result.unfilled.length} shift(s) could not be filled without breaking a rule.` }))
  }
  redirect(back(week, { notice: 'Filled every open shift.' }))
}

export async function setShift(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  const slot = { date: String(formData.get('date')), shift: String(formData.get('shift')) as ShiftType }
  const employeeId = String(formData.get('employeeId') ?? '')
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const rest = schedule.assignments.filter((a) => !sameSlot(a, slot))
  const next = employeeId ? [...rest, { ...slot, employeeId }] : rest

  const before = validateSchedule(schedule, ctx, { complete: false })
  const after = validateSchedule({ ...schedule, assignments: next }, ctx, { complete: false })
  const problems = newProblems(before, after)
  if (problems.length > 0) redirect(back(`/manager/week/${weekStart}`, { error: problems[0].message }))

  await repo.saveSchedule({ ...schedule, assignments: next })
  redirect(back(`/manager/week/${weekStart}`, { notice: 'Saved.' }))
}

export async function publish(formData: FormData) {
  await requireManager()
  const weekStart = String(formData.get('weekStart'))
  const repo = getRepository()
  const ctx = await loadContext(repo, weekStart)
  const schedule = await loadSchedule(repo, weekStart)
  const problems = validateSchedule(schedule, ctx)
  if (problems.length > 0) {
    redirect(back(`/manager/week/${weekStart}`, { error: `Not published: ${problems[0].message}` }))
  }
  await repo.saveSchedule({ ...schedule, status: 'published' })
  redirect(back(`/manager/week/${weekStart}`, { notice: 'Published. Staff can see it now.' }))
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
  redirect(back(`/manager/week/${weekStart}`, { notice: `Approved. ${opened} shift(s) are open for cover.` }))
}

export async function saveEmployee(formData: FormData) {
  await requireManager()
  const repo = getRepository()
  const id = String(formData.get('id'))
  const max = Number(formData.get('maxShifts'))
  const employee = (await repo.listStaff()).find((e) => e.id === id)
  if (!employee) redirect('/manager/staff?error=No+such+person.')
  if (!Number.isInteger(max) || max < 0 || max > 7) redirect('/manager/staff?error=A+weekly+limit+is+0+to+7.')
  await repo.saveEmployee({ ...employee, maxShiftsPerWeek: max, keyHolder: formData.get('keyHolder') === 'on' })
  redirect('/manager/staff?notice=Saved.')
}

export async function addStanding(formData: FormData) {
  await requireManager()
  const shift = String(formData.get('shift'))
  const rule: StandingRule = {
    employeeId: String(formData.get('employeeId')),
    day: Number(formData.get('day')) as Day,
    ...(shift === 'all' ? {} : { shifts: [shift as ShiftType] }),
  }
  await getRepository().addStanding(rule)
  redirect('/manager/staff?notice=Added.')
}

export async function removeStanding(formData: FormData) {
  await requireManager()
  await getRepository().removeStanding(String(formData.get('employeeId')), Number(formData.get('day')) as Day)
  redirect('/manager/staff?notice=Removed.')
}

export async function saveHoliday(formData: FormData) {
  await requireManager()
  const date = String(formData.get('date'))
  if (!isDate(date)) redirect('/manager/holidays?error=Enter+a+date.')
  const holiday: Holiday = {
    date,
    name: String(formData.get('name') ?? '').trim() || 'Closed',
    shifts: formData.getAll('shift').map(String).filter((s): s is ShiftType => SHIFT_TYPES.includes(s as ShiftType)),
  }
  await getRepository().saveHoliday(holiday)
  redirect('/manager/holidays?notice=Saved.')
}

export async function deleteHoliday(formData: FormData) {
  await requireManager()
  await getRepository().deleteHoliday(String(formData.get('date')))
  redirect('/manager/holidays?notice=Removed.')
}
