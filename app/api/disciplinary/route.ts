import { NextResponse } from 'next/server'
import { requireAuth } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(['pho_ky_luat', 'admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const content = typeof body?.content === 'string' ? body.content.trim() : ''
    const teacherName = typeof body?.teacher_name === 'string' ? body.teacher_name.trim() : ''
    const imageUrl = typeof body?.image_url === 'string' ? body.image_url.trim() : ''

    if (!content) {
      return NextResponse.json(
        { error: 'Vui lòng nhập nội dung ghi nhận vi phạm.' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()
    const { data, error } = await supabase
      .from('disciplinary_records')
      .insert([
        {
          content,
          teacher_name: teacherName || null,
          image_url: imageUrl || null,
          creator_name: user.full_name,
        },
      ])
      .select('id, content, teacher_name, image_url, creator_name, created_at')
      .single()

    if (error) {
      return NextResponse.json({ error: `Lỗi lưu CSDL: ${error.message}` }, { status: 500 })
    }

    return NextResponse.json(
      { ok: true, record: data },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('[api/disciplinary POST]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi lưu sổ kỷ luật.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAuth(['pho_ky_luat', 'admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) {
      return NextResponse.json({ error: 'Thiếu mã bản ghi cần xóa.' }, { status: 400 })
    }

    const supabase = createServerSupabase()
    const { error } = await supabase.from('disciplinary_records').delete().eq('id', id)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true }, { status: 200 })
  } catch (err: unknown) {
    console.error('[api/disciplinary DELETE]', err)
    return NextResponse.json({ error: 'Lỗi khi xóa bản ghi kỷ luật.' }, { status: 500 })
  }
}
