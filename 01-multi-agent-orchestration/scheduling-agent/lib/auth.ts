import { createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export const MANAGER_COOKIE = 'fabulosa-manager'

function digest(text: string): Buffer {
  return createHash('sha256').update(text).digest()
}

// The cookie holds a hash of the password, never the password itself.
// With no MANAGER_PASSWORD set, nobody can sign in.
export function managerToken(password = process.env.MANAGER_PASSWORD): string | null {
  if (!password) return null
  return digest(password).toString('hex')
}

// Compares in constant time, so a wrong guess takes as long as the right one would.
export function passwordMatches(input: string, password = process.env.MANAGER_PASSWORD): boolean {
  if (!password) return false
  return timingSafeEqual(digest(input), digest(password))
}

export function isManagerToken(value: string | undefined): boolean {
  const token = managerToken()
  if (!token || !value || value.length !== token.length) return false
  return timingSafeEqual(Buffer.from(value), Buffer.from(token))
}

// Call at the top of every manager page and every manager action.
export async function requireManager(): Promise<void> {
  const jar = await cookies()
  if (!isManagerToken(jar.get(MANAGER_COOKIE)?.value)) redirect('/login')
}
