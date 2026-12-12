import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/utils/supabase/server'
import { hashPassword, setSessionCookie, verifyPassword } from '@/utils/auth'
import type { SessionUser } from '@/utils/constants'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const rawUsername = typeof body?.username === 'string' ? body.username.trim().toUpperCase() : ''
    const rawPassword = typeof body?.password === 'string' ? body.password : ''

    if (!rawUsername || !rawPassword) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ mã định danh và mật khẩu!' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, password, full_name, role, team_number')
      .eq('username', rawUsername)
      .maybeSingle()

    if (error || !user) {
      return NextResponse.json(
        { error: 'Tài khoản hoặc mật khẩu không chính xác!' },
        { status: 401 }
      )
    }

    const { valid, needsRehash } = verifyPassword(rawPassword, String(user.password || ''))
    if (!valid) {
      return NextResponse.json(
        { error: 'Tài khoản hoặc mật khẩu không chính xác!' },
        { status: 401 }
      )
    }

    // Tự động nâng cấp mật khẩu plaintext cũ sang scrypt (zero-downtime migration)
    if (needsRehash) {
      const hashed = hashPassword(rawPassword)
      await supabase.from('users').update({ password: hashed }).eq('id', user.id)
    }

    const sessionUser: SessionUser = {
      id: String(user.id),
      username: String(user.username),
      full_name: String(user.full_name || user.username),
      role: String(user.role),
      team_number: Number(user.team_number) || 0,
    }

    await setSessionCookie(sessionUser)

    return NextResponse.json(
      { user: sessionUser },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('[api/auth/login]', err)
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi xác thực đăng nhập. Vui lòng thử lại!' },
      { status: 500 }
    )
  }
}
