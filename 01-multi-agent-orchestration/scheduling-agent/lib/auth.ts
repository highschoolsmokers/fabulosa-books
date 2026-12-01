import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export const MANAGER_COOKIE = 'fabulosa-manager'

// The cookie holds a hash of the password, never the password itself.
// With no MANAGER_PASSWORD set, nobody can sign in.
export function managerToken(password = process.env.MANAGER_PASSWORD): string | null {
  if (!password) return null
  return createHash('sha256').update(password).digest('hex')
}

export function isManagerToken(value: string | undefined): boolean {
  const token = managerToken()
  return token !== null && value === token
}

// Call at the top of every manager page and every manager action.
export async function requireManager(): Promise<void> {
  const jar = await cookies()
  if (!isManagerToken(jar.get(MANAGER_COOKIE)?.value)) redirect('/login')
}
