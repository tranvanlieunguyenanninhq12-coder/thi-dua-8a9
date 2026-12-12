import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/utils/supabase/server'
import { TEN_LOP_CO_DINH } from '@/utils/constants'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const fresh = searchParams.get('fresh') === '1'
  const teamFilterRaw = searchParams.get('team')
  const teamFilter = teamFilterRaw ? parseInt(teamFilterRaw, 10) : null
  const sortBy = searchParams.get('sort') === 'name' ? 'name' : 'created'

  try {
    const supabase = createServerSupabase()

    let studentsQuery = supabase
      .from('students')
      .select('id, student_code, full_name, class_name, team_number, created_at')
      .eq('class_name', TEN_LOP_CO_DINH)

    if (teamFilter && teamFilter >= 1 && teamFilter <= 4) {
      studentsQuery = studentsQuery.eq('team_number', teamFilter)
    }

    studentsQuery =
      sortBy === 'name'
        ? studentsQuery.order('full_name', { ascending: true })
        : studentsQuery.order('created_at', { ascending: true })

    const [studentsRes, weeksRes, scoresRes, imagesRes, discRes] = await Promise.all([
      studentsQuery,
      supabase.from('weeks').select('id, week_name, semester, period'),
      supabase
        .from('emulation_scores')
        .select('id, student_id, week_id, score, evaluation, updated_by'),
      supabase
        .from('team_weekly_images')
        .select('id, week_id, team_number, image_url'),
      supabase
        .from('disciplinary_records')
        .select('id, content, teacher_name, image_url, creator_name, created_at')
        .order('created_at', { ascending: false }),
    ])

    const firstError =
      studentsRes.error ||
      weeksRes.error ||
      scoresRes.error ||
      imagesRes.error ||
      discRes.error

    if (firstError) {
      return NextResponse.json(
        { error: `Không thể tải dữ liệu lớp: ${firstError.message}` },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const cacheControl = fresh
      ? 'no-store'
      : 'public, s-maxage=30, stale-while-revalidate=120'

    return NextResponse.json(
      {
        students: studentsRes.data ?? [],
        weeks: weeksRes.data ?? [],
        scores: scoresRes.data ?? [],
        teamImages: imagesRes.data ?? [],
        disciplinary: discRes.data ?? [],
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': cacheControl,
        },
      }
    )
  } catch (err: unknown) {
    console.error('[api/public/overview]', err)
    return NextResponse.json(
      { error: 'Lỗi máy chủ khi tải dữ liệu thi đua.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
