import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRepository } from '@/lib/db'
import type { Repository } from '@/lib/db/repository'

export const MANAGER_COOKIE = 'fabulosa-manager'
const SESSION_MS = 12 * 60 * 60 * 1000
export const LOGIN_WINDOW_MS = 15 * 60 * 1000
export const LOGIN_LIMIT = 10

function digest(text: string): Buffer {
  return createHash('sha256').update(text).digest()
}

// Compares in constant time, so a wrong guess takes as long as the right one would.
export function passwordMatches(input: string, password = process.env.MANAGER_PASSWORD): boolean {
  if (!password) return false
  return timingSafeEqual(digest(input), digest(password))
}

// Ten failed sign-ins in fifteen minutes refuse sign-in for everyone until the failures age out.
export async function signInLocked(repo: Repository): Promise<boolean> {
  return (await repo.countFailedLogins(Date.now() - LOGIN_WINDOW_MS)) >= LOGIN_LIMIT
}

// A correct password starts a session. The cookie holds a random token; the database holds only its hash.
export async function startSession(repo: Repository): Promise<void> {
  const token = randomBytes(32).toString('hex')
  await repo.createSession(digest(token).toString('hex'), Date.now() + SESSION_MS)
  const jar = await cookies()
  jar.set(MANAGER_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MS / 1000,
  })
}

// Signing out deletes the session on the server, so a copy of the cookie stops working too.
export async function endSession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(MANAGER_COOKIE)?.value
  if (token) await getRepository().deleteSession(digest(token).toString('hex'))
  jar.delete(MANAGER_COOKIE)
}

// Call at the top of every manager page and every manager action.
export async function requireManager(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(MANAGER_COOKIE)?.value
  if (!token) redirect('/login')
  const expires = await getRepository().findSession(digest(token).toString('hex'))
  if (expires === null || expires <= Date.now()) redirect('/login')
}
