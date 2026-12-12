import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { requireAuth, verifyPassword } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'

function safeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const password = typeof body?.password === 'string' ? body.password : ''

    if (!password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập mật khẩu xác nhận Admin!' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()
    const envResetPassword = process.env.ADMIN_RESET_PASSWORD?.trim()
    let authorized = false

    // Kiểm tra bằng ADMIN_RESET_PASSWORD trên server nếu đã cấu hình
    if (envResetPassword && safeTextEqual(password, envResetPassword)) {
      authorized = true
    }

    // Hoặc cho phép xác thực bằng chính mật khẩu đăng nhập của tài khoản Admin trong DB
    if (!authorized) {
      const { data: adminRow } = await supabase
        .from('users')
        .select('password')
        .eq('id', user.id)
        .maybeSingle()

      if (adminRow?.password) {
        const { valid } = verifyPassword(password, String(adminRow.password))
        if (valid) authorized = true
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: 'Mật khẩu xác nhận Admin không chính xác!' },
        { status: 403 }
      )
    }

    const [scRes, discRes, imgRes] = await Promise.all([
      supabase.from('emulation_scores').delete().neq('score', -999999),
      supabase
        .from('disciplinary_records')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'),
      supabase
        .from('team_weekly_images')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'),
    ])

    const firstErr = scRes.error || discRes.error || imgRes.error
    if (firstErr) {
      return NextResponse.json(
        { error: `Lỗi làm mới dữ liệu: ${firstErr.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('[api/admin/reset POST]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi làm mới dữ liệu.' }, { status: 500 })
  }
}
