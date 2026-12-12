import { NextResponse } from 'next/server'
import { requireAuth } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'
import { TEN_LOP_CO_DINH } from '@/utils/constants'

interface IncomingStudent {
  full_name: string
  team_number: number
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const rawList: IncomingStudent[] = Array.isArray(body?.students)
      ? body.students
      : body?.full_name
      ? [{ full_name: body.full_name, team_number: body.team_number }]
      : []

    const timestamp = Date.now()
    const rows = rawList
      .map((item, idx) => {
        const name = typeof item?.full_name === 'string' ? item.full_name.trim() : ''
        const team = Math.max(1, Math.min(4, parseInt(String(item?.team_number ?? 1), 10) || 1))
        if (!name) return null
        return {
          student_code: `HS_${timestamp}_${idx}`,
          full_name: name,
          class_name: TEN_LOP_CO_DINH,
          team_number: team,
        }
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Không có học sinh hợp lệ để thêm.' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()
    const { data, error } = await supabase
      .from('students')
      .insert(rows)
      .select('id, student_code, full_name, class_name, team_number, created_at')

    if (error) {
      return NextResponse.json({ error: `Lỗi cơ sở dữ liệu: ${error.message}` }, { status: 500 })
    }

    return NextResponse.json({ ok: true, count: data?.length ?? rows.length, students: data ?? [] }, { status: 201 })
  } catch (err: unknown) {
    console.error('[api/admin/students POST]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi thêm học sinh.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const supabase = createServerSupabase()

    if (body?.deleteAll === true) {
      if (String(body?.confirmText || '').trim() !== 'XOA') {
        return NextResponse.json(
          { error: 'Vui lòng nhập chính xác chữ XOA để xác nhận xóa toàn bộ danh sách!' },
          { status: 400 }
        )
      }

      const { error: scErr } = await supabase
        .from('emulation_scores')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000')
      if (scErr) return NextResponse.json({ error: scErr.message }, { status: 500 })

      const { error: stErr } = await supabase
        .from('students')
        .delete()
        .eq('class_name', TEN_LOP_CO_DINH)
      if (stErr) return NextResponse.json({ error: stErr.message }, { status: 500 })

      return NextResponse.json({ ok: true })
    }

    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) {
      return NextResponse.json({ error: 'Thiếu mã học sinh cần xóa.' }, { status: 400 })
    }

    // Xóa điểm liên quan của học sinh trước nếu chưa cấu hình ON DELETE CASCADE
    await supabase.from('emulation_scores').delete().eq('student_id', id)
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    console.error('[api/admin/students DELETE]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi xóa học sinh.' }, { status: 500 })
  }
}
