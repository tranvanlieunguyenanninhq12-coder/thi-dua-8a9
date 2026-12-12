import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import type { SessionUser } from './constants'

export const SESSION_COOKIE_NAME = 'thidua_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7 // 7 ngày

interface SessionPayload extends SessionUser {
  exp: number
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim()
  if (configured && configured.length >= 16) {
    return configured
  }
  const fallbackSource =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'thi-dua-8a9-local-dev-secret'
  return crypto
    .createHash('sha256')
    .update(`thidua-hmac-key::${fallbackSource}`)
    .digest('hex')
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(
  plainPassword: string,
  storedPassword: string
): { valid: boolean; needsRehash: boolean } {
  if (!storedPassword) return { valid: false, needsRehash: false }

  if (storedPassword.startsWith('scrypt$')) {
    const parts = storedPassword.split('$')
    if (parts.length !== 3) return { valid: false, needsRehash: false }
    const [, salt, expectedHex] = parts
    try {
      const derived = crypto.scryptSync(plainPassword, salt, 64)
      const expectedBuf = Buffer.from(expectedHex, 'hex')
      if (derived.length !== expectedBuf.length) {
        return { valid: false, needsRehash: false }
      }
      return {
        valid: crypto.timingSafeEqual(derived, expectedBuf),
        needsRehash: false,
      }
    } catch {
      return { valid: false, needsRehash: false }
    }
  }

  // Hỗ trợ tự động nâng cấp (zero-downtime migration) từ mật khẩu plaintext cũ sang scrypt
  const a = Buffer.from(plainPassword, 'utf8')
  const b = Buffer.from(storedPassword, 'utf8')
  if (a.length !== b.length) return { valid: false, needsRehash: false }
  const isMatch = crypto.timingSafeEqual(a, b)
  return { valid: isMatch, needsRehash: isMatch }
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url')
}

export function createSessionToken(user: SessionUser): string {
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    role: user.role,
    team_number: Number(user.team_number) || 0,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = signPayload(encoded)
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null
  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0) return null

  const encoded = token.slice(0, dotIdx)
  const providedSig = token.slice(dotIdx + 1)
  if (!encoded || !providedSig) return null

  const expectedSig = signPayload(encoded)
  const bufA = Buffer.from(providedSig, 'utf8')
  const bufB = Buffer.from(expectedSig, 'utf8')
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null
    }
    return {
      id: String(parsed.id),
      username: String(parsed.username),
      full_name: String(parsed.full_name || parsed.username),
      role: String(parsed.role),
      team_number: Number(parsed.team_number) || 0,
    }
  } catch {
    return null
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = createSessionToken(user)
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(raw)
}

export async function requireAuth(allowedRoles?: string[]): Promise<
  | { user: SessionUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getSessionUser()
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!' },
        { status: 401 }
      ),
    }
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const isAllowed = allowedRoles.some((rule) =>
      rule.endsWith('*')
        ? user.role.startsWith(rule.slice(0, -1))
        : user.role === rule
    )
    if (!isAllowed) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: 'Bạn không có quyền thực hiện thao tác này!' },
          { status: 403 }
        ),
      }
    }
  }

  return { user, errorResponse: null }
}
