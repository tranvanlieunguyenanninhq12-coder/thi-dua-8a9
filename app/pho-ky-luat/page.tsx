'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  ShieldCheck,
  LogOut,
  Upload,
  ImageIcon,
  Plus,
  Trash2,
  Search,
  Sparkles,
} from 'lucide-react'
import { FairyLightsStrip } from '@/components/FairyLightsStrip'
import { ImageLightbox } from '@/components/ImageLightbox'
import { ConfirmModal } from '@/components/ConfirmModal'
import { ErrorRetryCard, TableSkeleton } from '@/components/SkeletonBlocks'
import { useToast } from '@/components/ToastProvider'
import { fetchJsonWithTimeout } from '@/utils/fetch-client'
import {
  compressImageToWebp,
  createCompactFallbackDataUrl,
} from '@/utils/image-optimizer'
import {
  TEN_LOP_CO_DINH,
  type DisciplinaryRecord,
  type OverviewPayload,
  type SessionUser,
} from '@/utils/constants'

const DRAFT_KEY = 'thidua_pkl_draft_v2'

export default function PhoKyLuatDashboard() {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null)
  const [records, setRecords] = useState<DisciplinaryRecord[]>([])
  const [content, setContent] = useState('')
  const [teacherName, setTeacherName] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)

  const router = useRouter()
  const { showToast } = useToast()

  // Tự động lưu nháp khi đang soạn
  useEffect(() => {
    try {
      if (content || teacherName) {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ content, teacherName }))
      } else {
        sessionStorage.removeItem(DRAFT_KEY)
      }
    } catch {
      // ignore
    }
  }, [content, teacherName])

  const fetchRecords = useCallback(async () => {
    setLoadingList(true)
    setErrorMsg(null)
    try {
      const data = await fetchJsonWithTimeout<OverviewPayload>(
        '/api/public/overview?fresh=1'
      )
      setRecords(data.disciplinary)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải danh sách sổ kỷ luật.'
      setErrorMsg(msg)
      showToast(msg, 'error')
    } finally {
      setLoadingList(false)
    }
  }, [showToast])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const me = await fetchJsonWithTimeout<{ user: SessionUser }>('/api/auth/me')
        if (!active) return
        if (!me.user || me.user.role !== 'pho_ky_luat') {
          router.replace('/login')
          return
        }
        setCurrentUser(me.user)
        // Khôi phục bản nháp từ sessionStorage sau khi xác thực xong (tránh mất khi F5)
        try {
          const raw = sessionStorage.getItem(DRAFT_KEY)
          if (raw) {
            const parsed = JSON.parse(raw) as { content?: string; teacherName?: string }
            if (parsed.content) setContent(parsed.content)
            if (parsed.teacherName) setTeacherName(parsed.teacherName)
          }
        } catch {
          // ignore
        }
        fetchRecords()
      } catch {
        if (active) router.replace('/login')
      }
    })()
    return () => {
      active = false
    }
  }, [router, fetchRecords])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const compressed = await compressImageToWebp(file)
      const fallbackDataUrl = await createCompactFallbackDataUrl(file).catch(() => '')

      const formData = new FormData()
      formData.append(
        'file',
        new File([compressed.blob], `kl.${compressed.extension}`, {
          type: compressed.mimeType,
        })
      )
      formData.append('kind', 'disciplinary')
      if (fallbackDataUrl) formData.append('fallbackDataUrl', fallbackDataUrl)

      const res = await fetchJsonWithTimeout<{
        imageUrl: string
        storageFallback?: boolean
        sizeBytes: number
      }>('/api/upload', {
        method: 'POST',
        body: formData,
        timeoutMs: 20000,
      })

      setImageUrl(res.imageUrl)
      const kb = Math.max(1, Math.round(res.sizeBytes / 1024))
      showToast(
        res.storageFallback
          ? `Đã tạo ảnh dự phòng (${kb}KB WebP). Hãy bấm Lưu bản ghi ở dưới.`
          : `Đã nén WebP (${kb}KB) và tải ảnh đính kèm thành công!`,
        res.storageFallback ? 'warning' : 'success'
      )
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh đính kèm!', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) {
      showToast('Vui lòng nhập nội dung ghi nhận kỷ luật!', 'warning')
      return
    }
    setSubmitting(true)
    try {
      await fetchJsonWithTimeout('/api/disciplinary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: content.trim(),
          teacher_name: teacherName.trim(),
          image_url: imageUrl,
        }),
      })
      setContent('')
      setTeacherName('')
      setImageUrl('')
      try {
        sessionStorage.removeItem(DRAFT_KEY)
      } catch {
        // ignore
      }
      showToast('Đã lưu bản ghi kỷ luật vào hệ thống!', 'success')
      fetchRecords()
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi khi lưu bản ghi!', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return
    const id = deleteTargetId
    setDeleteTargetId(null)
    try {
      await fetchJsonWithTimeout('/api/disciplinary', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      showToast('Đã xóa bản ghi kỷ luật!', 'success')
      fetchRecords()
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Không thể xóa bản ghi!', 'error')
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    router.push('/login')
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return records
    return records.filter(
      (r) =>
        r.content.toLowerCase().includes(q) ||
        (r.teacher_name || '').toLowerCase().includes(q)
    )
  }, [records, searchQuery])

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/85 backdrop-blur-xl border-b-2 border-purple-100 sticky top-0 z-40 shadow-sm">
        <FairyLightsStrip count={14} />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-gradient-to-tr from-amber-400 to-orange-500 text-white p-2 rounded-2xl shadow-md shadow-amber-200 animate-wiggle-fun">
              <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black text-gradient-flow leading-tight">
                Khu Vực Phó Kỷ Luật
              </h1>
              <p className="text-[11px] text-purple-600 font-extrabold">
                Lớp {TEN_LOP_CO_DINH} — Xin chào, {currentUser?.full_name || 'Phó Kỷ Luật'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-3d btn-3d-white text-rose-500 px-3.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-6 space-y-5">
        <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>Đăng Sổ Kỷ Luật Giáo Viên Bộ Môn</span>
            </h2>
            {(content || teacherName) && (
              <span className="text-[11px] font-extrabold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                Đã tự lưu nháp (chống mất khi F5)
              </span>
            )}
          </div>

          <form onSubmit={handleAddRecord} className="space-y-4" autoComplete="off">
            <textarea
              name="discipline_content"
              autoComplete="off"
              placeholder="Nội dung vi phạm của học sinh ghi nhận từ giáo viên bộ môn..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              className="w-full p-4 bg-white border-2 border-purple-100 rounded-2xl text-sm font-bold outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-500/15 transition resize-none"
              rows={3}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                name="gvbm_teacher_name"
                autoComplete="off"
                placeholder="Tên giáo viên bộ môn ghi nhận..."
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none focus:border-purple-400 text-slate-700"
              />
              <div className="flex items-center gap-2">
                <label className="btn-3d btn-3d-sky flex-1 flex items-center justify-center gap-2 text-white px-4 py-3 rounded-2xl cursor-pointer font-extrabold text-xs">
                  <Upload className="h-4 w-4" />
                  <span>
                    {uploading
                      ? 'Đang nén WebP...'
                      : imageUrl
                      ? '✓ Đã đính kèm ảnh (Đổi)'
                      : 'Đính kèm ảnh WebP'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="btn-3d btn-3d-white text-rose-500 p-3 rounded-2xl cursor-pointer"
                    title="Gỡ ảnh"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="btn-3d btn-3d-purple w-full text-white font-black py-3.5 rounded-2xl cursor-pointer flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              <Plus className="h-5 w-5" />
              <span>{submitting ? 'Đang lưu hệ thống...' : 'Lưu bản ghi kỷ luật'}</span>
            </button>
          </form>
        </div>

        {errorMsg && !loadingList && (
          <ErrorRetryCard message={errorMsg} onRetry={fetchRecords} />
        )}

        <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Danh Sách Sổ Kỷ Luật ({records.length})
            </h2>
            <div className="relative w-full sm:w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nội dung / GVBM..."
                className="w-full pl-8 pr-3 py-2 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {loadingList ? (
            <TableSkeleton rows={4} />
          ) : (
            <div className="space-y-3">
              {filteredRecords.map((r) => (
                <div
                  key={r.id}
                  className="p-4 sm:p-5 bg-white border-2 border-purple-100 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:shadow-md transition"
                >
                  <div className="space-y-1.5">
                    <p className="text-sm font-extrabold text-slate-800 leading-relaxed">
                      {r.content}
                    </p>
                    <p className="text-xs text-slate-500 font-bold">
                      GVBM:{' '}
                      <span className="text-indigo-700 px-2.5 py-0.5 bg-indigo-50 rounded-full">
                        {r.teacher_name || 'Không rõ'}
                      </span>{' '}
                      • Người đăng: {r.creator_name || 'PKL'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 w-full md:w-auto justify-end shrink-0">
                    {r.image_url && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage(r.image_url || null)}
                        className="btn-3d btn-3d-white text-pink-600 text-xs px-4 py-2.5 rounded-2xl font-extrabold cursor-pointer flex items-center gap-1.5"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>Xem ảnh</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(r.id)}
                      className="btn-3d btn-3d-white text-rose-500 p-2.5 rounded-2xl cursor-pointer"
                      title="Xóa bản ghi"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {filteredRecords.length === 0 && (
                <div className="text-center py-10 border-2 border-dashed border-purple-200 rounded-3xl bg-purple-50/40">
                  <p className="text-sm font-bold text-slate-400">
                    Chưa có bản ghi kỷ luật nào phù hợp.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <ImageLightbox src={previewImage} onClose={() => setPreviewImage(null)} />
      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title="Xóa bản ghi kỷ luật?"
        description="Hành động này sẽ xóa vĩnh viễn bản ghi kỷ luật này khỏi hệ thống."
        confirmLabel="Xóa bản ghi"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  )
}
