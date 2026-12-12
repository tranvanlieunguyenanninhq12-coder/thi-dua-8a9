import { NextResponse } from 'next/server'
import { requireAuth } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'

export async function POST(request: Request) {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const weekName = typeof body?.week_name === 'string' ? body.week_name.trim() : ''
    const semester = body?.semester === 'HK2' ? 'HK2' : 'HK1'
    const period = typeof body?.period === 'string' ? body.period.trim() : 'GIỮA HỌC KỲ 1'

    if (!weekName) {
      return NextResponse.json({ error: 'Vui lòng nhập tên tuần học.' }, { status: 400 })
    }

    const supabase = createServerSupabase()
    const { data, error } = await supabase
      .from('weeks')
      .insert([{ week_name: weekName, semester, period }])
      .select('id, week_name, semester, period')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, week: data }, { status: 201 })
  } catch (err: unknown) {
    console.error('[api/admin/weeks POST]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi tạo tuần học.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAuth(['admin'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) {
      return NextResponse.json({ error: 'Thiếu mã tuần học cần xóa.' }, { status: 400 })
    }

    const supabase = createServerSupabase()
    await supabase.from('emulation_scores').delete().eq('week_id', id)
    await supabase.from('team_weekly_images').delete().eq('week_id', id)
    const { error } = await supabase.from('weeks').delete().eq('id', id)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    console.error('[api/admin/weeks DELETE]', err)
    return NextResponse.json({ error: 'Lỗi hệ thống khi xóa tuần học.' }, { status: 500 })
  }
}
