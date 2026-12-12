import { NextResponse } from 'next/server'
import { requireAuth } from '@/utils/auth'
import { createServerSupabase } from '@/utils/supabase/server'
import { getAssignedTargetTeam, TEN_LOP_CO_DINH } from '@/utils/constants'
import { calculateEvaluation, sanitizeScore } from '@/utils/evaluation'

interface IncomingScoreItem {
  student_id: string
  score: number
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(['admin', 'to_truong_*'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const weekId = typeof body?.weekId === 'string' ? body.weekId.trim() : ''
    const items = Array.isArray(body?.items) ? (body.items as IncomingScoreItem[]) : []

    if (!weekId || items.length === 0) {
      return NextResponse.json(
        { error: 'Thiếu thông tin tuần học hoặc danh sách điểm cần lưu.' },
        { status: 400 }
      )
    }

    const supabase = createServerSupabase()

    // Nếu là Tổ trưởng: xác thực nghiêm ngặt trên Server chỉ cho chấm đúng Tổ được phân công chéo
    let allowedStudentIds: Set<string> | null = null
    if (user.role.startsWith('to_truong_')) {
      const targetTeam = getAssignedTargetTeam(user.team_number)
      if (!targetTeam) {
        return NextResponse.json(
          { error: 'Tài khoản Tổ trưởng chưa được phân tổ hợp lệ.' },
          { status: 403 }
        )
      }
      const { data: allowedStudents, error: stErr } = await supabase
        .from('students')
        .select('id')
        .eq('class_name', TEN_LOP_CO_DINH)
        .eq('team_number', targetTeam)

      if (stErr) {
        return NextResponse.json({ error: stErr.message }, { status: 500 })
      }
      allowedStudentIds = new Set((allowedStudents ?? []).map((s) => String(s.id)))
    }

    // Chuẩn hóa & chấm xếp loại hoàn toàn trên Server
    const rowsToSave = items
      .filter((it) => it && typeof it.student_id === 'string' && it.student_id.trim())
      .filter((it) => !allowedStudentIds || allowedStudentIds.has(it.student_id))
      .map((it) => {
        const cleanScore = sanitizeScore(it.score)
        return {
          student_id: it.student_id.trim(),
          week_id: weekId,
          score: cleanScore,
          evaluation: calculateEvaluation(cleanScore),
          updated_by: user.username,
        }
      })

    if (rowsToSave.length === 0) {
      return NextResponse.json(
        { error: 'Không có học sinh hợp lệ thuộc phạm vi chấm điểm của bạn.' },
        { status: 403 }
      )
    }

    // Ưu tiên 1 lệnh batch upsert (khi đã chạy upgrade_v2.sql có unique index)
    const { error: upsertErr } = await supabase
      .from('emulation_scores')
      .upsert(rowsToSave, { onConflict: 'student_id,week_id' })

    if (upsertErr) {
      // Fallback an toàn nếu người dùng chưa kịp chạy SQL tạo unique constraint
      const studentIds = rowsToSave.map((r) => r.student_id)
      const { data: existingRows, error: fetchErr } = await supabase
        .from('emulation_scores')
        .select('id, student_id')
        .eq('week_id', weekId)
        .in('student_id', studentIds)

      if (fetchErr) {
        return NextResponse.json({ error: fetchErr.message }, { status: 500 })
      }

      const existingMap = new Map<string, string>()
      for (const row of existingRows ?? []) {
        existingMap.set(String(row.student_id), String(row.id))
      }

      const toInsert = rowsToSave.filter((r) => !existingMap.has(r.student_id))
      const toUpdate = rowsToSave.filter((r) => existingMap.has(r.student_id))

      if (toInsert.length > 0) {
        const { error: insErr } = await supabase.from('emulation_scores').insert(toInsert)
        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 500 })
        }
      }

      if (toUpdate.length > 0) {
        const updateResults = await Promise.all(
          toUpdate.map((r) =>
            supabase
              .from('emulation_scores')
              .update({
                score: r.score,
                evaluation: r.evaluation,
                updated_by: r.updated_by,
              })
              .eq('id', existingMap.get(r.student_id)!)
          )
        )
        const failedUpdate = updateResults.find((res) => res.error)
        if (failedUpdate?.error) {
          return NextResponse.json({ error: failedUpdate.error.message }, { status: 500 })
        }
      }
    }

    return NextResponse.json(
      { ok: true, savedCount: rowsToSave.length, saved: rowsToSave },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('[api/scores]', err)
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi lưu điểm thi đua.' },
      { status: 500 }
    )
  }
}
