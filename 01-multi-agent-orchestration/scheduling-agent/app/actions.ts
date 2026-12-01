'use server'

import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { endSession, passwordMatches, signInLocked, startSession } from '@/lib/auth'
import { getRepository } from '@/lib/db'
import { isDate, weekStartFor } from '@/lib/dates'
import type { Request } from '@/lib/types'

export async function login(formData: FormData) {
  const repo = getRepository()
  if (await signInLocked(repo)) redirect('/login?error=Too+many+attempts.+Wait+15+minutes.')
  if (!passwordMatches(String(formData.get('password') ?? ''))) {
    await repo.recordFailedLogin()
    redirect('/login?error=Wrong+password')
  }
  await startSession(repo)
  redirect('/manager')
}

export async function logout() {
  await endSession()
  redirect('/login')
}

// Staff send requests without signing in. The manager checks the name against the request.
export async function submitRequest(formData: FormData) {
  const repo = getRepository()
  const employeeId = String(formData.get('employeeId') ?? '')
  const kind: Request['kind'] = formData.get('kind') === 'sick' ? 'sick' : 'pto'
  const from = String(formData.get('from') ?? '')
  const to = kind === 'sick' ? from : String(formData.get('to') ?? '')
  const note = String(formData.get('note') ?? '').trim() || undefined

  const [staff, waiting] = await Promise.all([repo.listStaff(), repo.listRequests('pending')])
  let problem: string | null = null
  if (!staff.some((e) => e.id === employeeId)) problem = 'Choose your name.'
  else if (!isDate(from) || !isDate(to)) problem = 'Enter both dates.'
  else if (to < from) problem = 'The last day comes before the first day.'
  else if (weekStartFor(from) !== weekStartFor(to)) problem = 'A request must fall within one week (Sunday to Saturday).'
  else if (waiting.some((r) => r.employeeId === employeeId && r.kind === kind && r.from === from && r.to === to)) {
    problem = 'That request is already waiting for review.'
  }
  if (problem) redirect(`/request?error=${encodeURIComponent(problem)}`)

  await repo.saveRequest({ id: randomUUID(), employeeId, kind, from, to, note, status: 'pending' })
  redirect('/request?sent=1')
}
