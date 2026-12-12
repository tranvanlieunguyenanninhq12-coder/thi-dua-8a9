import { NextResponse } from 'next/server'
import { requireAuth } from '@/utils/auth'
import { createServerSupabase, isUsingServiceRole } from '@/utils/supabase/server'
import { getAssignedTargetTeam, STORAGE_BUCKET } from '@/utils/constants'

const MAX_UPLOAD_BYTES = 2.5 * 1024 * 1024 // 2.5MB
const ALLOWED_MIME = new Set(['image/webp', 'image/jpeg', 'image/png'])

function extractStoragePathFromUrl(url: string): string | null {
  const marker = `/object/public/${STORAGE_BUCKET}/`
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0])
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(['admin', 'to_truong_*', 'pho_ky_luat'])
  if (errorResponse) return errorResponse

  try {
    const formData = await request.formData()
    const file = formData.get('file')
    const kind = String(formData.get('kind') || 'disciplinary')
    const weekId = String(formData.get('weekId') || '').trim()
    const fallbackDataUrl = String(formData.get('fallbackDataUrl') || '').trim()

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Vui lòng chọn tệp hình ảnh hợp lệ.' }, { status: 400 })
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: 'Chỉ hỗ trợ ảnh định dạng WebP, JPEG hoặc PNG.' },
        { status: 400 }
      )
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Ảnh sau nén vẫn vượt quá 2.5MB. Vui lòng chọn ảnh nhẹ hơn.' },
        { status: 400 }
      )
    }

    let targetTeam = 0
    if (kind === 'team') {
      if (!weekId) {
        return NextResponse.json({ error: 'Thiếu mã tuần học cho ảnh tổ.' }, { status: 400 })
      }
      if (user.role.startsWith('to_truong_')) {
        targetTeam = getAssignedTargetTeam(user.team_number)
      } else if (user.role === 'admin') {
        targetTeam = parseInt(String(formData.get('teamNumber') || '0'), 10)
      } else {
        return NextResponse.json(
          { error: 'Tài khoản này không có quyền đăng ảnh minh chứng tổ.' },
          { status: 403 }
        )
      }
      if (targetTeam < 1 || targetTeam > 4) {
        return NextResponse.json({ error: 'Tổ mục tiêu không hợp lệ.' }, { status: 400 })
      }
    } else if (user.role !== 'pho_ky_luat' && user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Chỉ Phó kỷ luật hoặc Admin được tải ảnh sổ kỷ luật.' },
        { status: 403 }
      )
    }

    const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg'
    const safePrefix = kind === 'team' ? `to_${targetTeam}_w_${weekId}` : `kl`
    const fileName = `${safePrefix}_${Date.now()}.${ext}`
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const supabase = createServerSupabase()
    let finalUrl = ''
    let storageFallback = false

    let { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(fileName, buffer, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false,
      })

    // Nếu chưa tạo bucket và đang dùng Service Role Key -> tự tạo bucket public rồi upload lại 1 lần
    if (uploadError && isUsingServiceRole()) {
      await supabase.storage
        .createBucket(STORAGE_BUCKET, {
          public: true,
          fileSizeLimit: 3145728,
          allowedMimeTypes: ['image/webp', 'image/jpeg', 'image/png'],
        })
        .catch(() => null)

      const retry = await supabase.storage.from(STORAGE_BUCKET).upload(fileName, buffer, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false,
      })
      uploadError = retry.error
    }

    if (!uploadError) {
      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName)
      finalUrl = pub.publicUrl
    } else if (
      fallbackDataUrl.startsWith('data:image/') &&
      fallbackDataUrl.length <= 280_000
    ) {
      // Fallback an toàn nếu bucket Storage chưa cấu hình hoặc tạm lỗi
      finalUrl = fallbackDataUrl
      storageFallback = true
    } else {
      return NextResponse.json(
        {
          error: `Lỗi tải ảnh lên Supabase Storage (${uploadError.message}). Hãy chạy file supabase/upgrade_v2.sql để tạo bucket '${STORAGE_BUCKET}'.`,
        },
        { status: 500 }
      )
    }

    if (kind === 'team') {
      const { data: existing } = await supabase
        .from('team_weekly_images')
        .select('id, image_url')
        .eq('week_id', weekId)
        .eq('team_number', targetTeam)
        .maybeSingle()

      if (existing) {
        const { error: updErr } = await supabase
          .from('team_weekly_images')
          .update({ image_url: finalUrl })
          .eq('id', existing.id)
        if (updErr) {
          return NextResponse.json({ error: updErr.message }, { status: 500 })
        }
        // Dọn ảnh cũ trên Storage để tiết kiệm dung lượng Supabase Free
        if (existing.image_url && !storageFallback) {
          const oldPath = extractStoragePathFromUrl(String(existing.image_url))
          if (oldPath && oldPath !== fileName) {
            await supabase.storage.from(STORAGE_BUCKET).remove([oldPath]).catch(() => null)
          }
        }
      } else {
        const { error: insErr } = await supabase
          .from('team_weekly_images')
          .insert([{ week_id: weekId, team_number: targetTeam, image_url: finalUrl }])
        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 500 })
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        imageUrl: finalUrl,
        storageFallback,
        mimeType: file.type,
        sizeBytes: file.size,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('[api/upload POST]', err)
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi xử lý tải ảnh.' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireAuth(['admin', 'to_truong_*'])
  if (errorResponse) return errorResponse

  try {
    const body = await request.json().catch(() => null)
    const imageId = typeof body?.imageId === 'string' ? body.imageId.trim() : ''
    const weekId = typeof body?.weekId === 'string' ? body.weekId.trim() : ''

    const supabase = createServerSupabase()

    if (user.role === 'admin' && imageId) {
      const { data: existing } = await supabase
        .from('team_weekly_images')
        .select('id, image_url')
        .eq('id', imageId)
        .maybeSingle()

      const { error } = await supabase.from('team_weekly_images').delete().eq('id', imageId)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      if (existing?.image_url) {
        const oldPath = extractStoragePathFromUrl(String(existing.image_url))
        if (oldPath) {
          await supabase.storage.from(STORAGE_BUCKET).remove([oldPath]).catch(() => null)
        }
      }
      return NextResponse.json({ ok: true })
    }

    if (user.role.startsWith('to_truong_') && weekId) {
      const targetTeam = getAssignedTargetTeam(user.team_number)
      const { data: existing } = await supabase
        .from('team_weekly_images')
        .select('id, image_url')
        .eq('week_id', weekId)
        .eq('team_number', targetTeam)
        .maybeSingle()

      const { error } = await supabase
        .from('team_weekly_images')
        .delete()
        .eq('week_id', weekId)
        .eq('team_number', targetTeam)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      if (existing?.image_url) {
        const oldPath = extractStoragePathFromUrl(String(existing.image_url))
        if (oldPath) {
          await supabase.storage.from(STORAGE_BUCKET).remove([oldPath]).catch(() => null)
        }
      }
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Thiếu tham số xóa ảnh hợp lệ.' }, { status: 400 })
  } catch (err: unknown) {
    console.error('[api/upload DELETE]', err)
    return NextResponse.json({ error: 'Không thể xóa ảnh.' }, { status: 500 })
  }
}
