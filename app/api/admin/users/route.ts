import { NextResponse } from 'next/server'
import { hashPassword, requireAuth } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'

const ALLOWED_ROLES = new Set([
  'hoc_sinh',
  'to_truong_1',
  'to_truong_2',
  'to_truong_3',
  'to_truong_4',
  'pho_ky_luat',
  'admin',
])

export async function GET() {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  const supabase = createServerSupabase()
  // TUYỆT ĐỐI không chọn cột password
  const { data, error } = await supabase
    .from('users')
    .select('id, username, full_name, role, team_number')
    .order('username', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(
    { users: data ?? [] },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const username = typeof body?.username === 'string' ? body.username.trim().toUpperCase() : ''
    const password = typeof body?.password === 'string' ? body.password.trim() : ''
    const fullName = typeof body?.full_name === 'string' ? body.full_name.trim() : ''
    const role = typeof body?.role === 'string' ? body.role.trim() : 'hoc_sinh'

    if (!username || !password || !fullName) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Mã tài khoản, Mật khẩu và Họ tên.' },
        { status: 400 }
      )
    }
    if (password.length < 4) {
      return NextResponse.json(
        { error: 'Mật khẩu cần tối thiểu 4 ký tự.' },
        { status: 400 }
      )
    }
    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: 'Phân quyền không hợp lệ.' }, { status: 400 })
    }

    const teamNumber = role.startsWith('to_truong_')
      ? parseInt(role.replace('to_truong_', ''), 10) || 0
      : 0

    const supabase = createServerSupabase()
    const hashedPassword = hashPassword(password)

    const { data, error } = await supabase
      .from('users')
      .insert([
        {
          username,
          password: hashedPassword,
          full_name: fullName,
          role,
          team_number: teamNumber,
        },
      ])
      .select('id, username, full_name, role, team_number')
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Không thể tạo tài khoản (có thể bị trùng Mã tài khoản).' },
        { status: 409 }
      )
    }

    return NextResponse.json({ ok: true, user: data }, { status: 201 })
  } catch (err: unknown) {
    console.error('[api/admin/users POST]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi tạo tài khoản.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const { user: currentUser, errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) {
      return NextResponse.json({ error: 'Thiếu mã tài khoản cần xóa.' }, { status: 400 })
    }
    if (id === currentUser.id) {
      return NextResponse.json(
        { error: 'Không thể tự xóa tài khoản Admin đang đăng nhập!' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()
    const { data: target } = await supabase
      .from('users')
      .select('id, username')
      .eq('id', id)
      .maybeSingle()

    if (target?.username === 'ADMIN') {
      return NextResponse.json(
        { error: 'Không được xóa tài khoản gốc ADMIN!' },
        { status: 400 }
      )
    }

    const { error } = await supabase.from('users').delete().eq('id', id)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    console.error('[api/admin/users DELETE]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi xóa tài khoản.' }, { status: 500 })
  }
}
