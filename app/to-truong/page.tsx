'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Award,
  LogOut,
  Upload,
  CheckCircle2,
  ImageIcon,
  Trash2,
  RotateCcw,
  Save,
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
  getAssignedTargetTeam,
  TEN_LOP_CO_DINH,
  type OverviewPayload,
  type SessionUser,
  type StudentRecord,
  type WeekRecord,
} from '@/utils/constants'
import {
  calculateEvaluation,
  getEvaluationBadgeClass,
  sanitizeScore,
} from '@/utils/evaluation'

type ScoreDraftMap = Record<string, number>

function getDraftStorageKey(weekId: string, targetTeam: number) {
  return `thidua_draft_scores_w_${weekId}_t_${targetTeam}`
}

export default function ToTruongDashboard() {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null)
  const [targetTeam, setTargetTeam] = useState<number>(0)
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [weeks, setWeeks] = useState<WeekRecord[]>([])
  const [selectedWeek, setSelectedWeek] = useState<string>('')
  const [serverScores, setServerScores] = useState<ScoreDraftMap>({})
  const [scores, setScores] = useState<ScoreDraftMap>({})
  const [touchedIds, setTouchedIds] = useState<Record<string, boolean>>({})
  const [hasLocalDraft, setHasLocalDraft] = useState(false)
  const [allImages, setAllImages] = useState<OverviewPayload['teamImages']>([])
  const [allScores, setAllScores] = useState<OverviewPayload['scores']>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [confirmDeleteImg, setConfirmDeleteImg] = useState(false)

  const router = useRouter()
  const { showToast } = useToast()

  const applyWeekState = useCallback(
    (
      weekId: string,
      teamNum: number,
      scoresArr: OverviewPayload['scores'],
      studentsArr: StudentRecord[]
    ) => {
      const fromServer: ScoreDraftMap = {}
      const reviewed: Record<string, boolean> = {}
      for (const st of studentsArr) {
        fromServer[st.id] = 100
      }
      for (const sc of scoresArr) {
        if (sc.week_id === weekId) {
          fromServer[sc.student_id] = Number(sc.score)
          reviewed[sc.student_id] = true
        }
      }
      setServerScores(fromServer)
      setTouchedIds(reviewed)

      // Khôi phục bản nháp localStorage nếu trước đó bị F5 chưa kịp lưu
      try {
        const draftRaw = localStorage.getItem(getDraftStorageKey(weekId, teamNum))
        if (draftRaw) {
          const parsedDraft = JSON.parse(draftRaw) as ScoreDraftMap
          setScores({ ...fromServer, ...parsedDraft })
          setHasLocalDraft(true)
          return
        }
      } catch {
        // ignore
      }

      setScores(fromServer)
      setHasLocalDraft(false)
    },
    []
  )

  const fetchTeamData = useCallback(
    async (teamNum: number, preferredWeekId?: string) => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const data = await fetchJsonWithTimeout<OverviewPayload>(
          `/api/public/overview?team=${teamNum}&sort=name&fresh=1`
        )
        setStudents(data.students)
        setWeeks(data.weeks)
        setAllScores(data.scores)
        setAllImages(data.teamImages)

        const wId =
          preferredWeekId && data.weeks.some((w) => w.id === preferredWeekId)
            ? preferredWeekId
            : data.weeks[0]?.id ?? ''
        setSelectedWeek(wId)
        if (wId) {
          applyWeekState(wId, teamNum, data.scores, data.students)
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Không thể tải danh sách chấm điểm.'
        setErrorMsg(msg)
        showToast(msg, 'error')
      } finally {
        setLoading(false)
      }
    },
    [applyWeekState, showToast]
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const me = await fetchJsonWithTimeout<{ user: SessionUser }>('/api/auth/me')
        if (!active) return
        if (!me.user || !me.user.role.startsWith('to_truong_')) {
          router.replace('/login')
          return
        }
        setCurrentUser(me.user)
        const mapped = getAssignedTargetTeam(me.user.team_number)
        setTargetTeam(mapped)
        fetchTeamData(mapped)
      } catch {
        if (active) router.replace('/login')
      }
    })()
    return () => {
      active = false
    }
  }, [router, fetchTeamData])

  const teamImage = useMemo(() => {
    const found = allImages.find(
      (img) => img.week_id === selectedWeek && img.team_number === targetTeam
    )
    return found?.image_url || ''
  }, [allImages, selectedWeek, targetTeam])

  const handleWeekChange = (newWeekId: string) => {
    setSelectedWeek(newWeekId)
    if (newWeekId && targetTeam) {
      applyWeekState(newWeekId, targetTeam, allScores, students)
    }
  }

  const updateStudentScore = (studentId: string, nextScore: number) => {
    const clean = sanitizeScore(nextScore)
    setScores((prev) => {
      const updated = { ...prev, [studentId]: clean }
      if (selectedWeek && targetTeam) {
        try {
          localStorage.setItem(
            getDraftStorageKey(selectedWeek, targetTeam),
            JSON.stringify(updated)
          )
          setHasLocalDraft(true)
        } catch {
          // ignore
        }
      }
      return updated
    })
    setTouchedIds((prev) => ({ ...prev, [studentId]: true }))
  }

  const handleRestoreServerScores = () => {
    if (!selectedWeek || !targetTeam) return
    try {
      localStorage.removeItem(getDraftStorageKey(selectedWeek, targetTeam))
    } catch {
      // ignore
    }
    setScores(serverScores)
    setHasLocalDraft(false)
    showToast('Đã khôi phục điểm đã lưu trên hệ thống.', 'info')
  }

  const handleSaveAll = async () => {
    if (!selectedWeek || students.length === 0) return
    setSaving(true)
    try {
      const items = students.map((st) => ({
        student_id: st.id,
        score: sanitizeScore(scores[st.id] ?? 100),
      }))
      await fetchJsonWithTimeout('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekId: selectedWeek, items }),
      })

      try {
        localStorage.removeItem(getDraftStorageKey(selectedWeek, targetTeam))
      } catch {
        // ignore
      }
      setHasLocalDraft(false)
      showToast(`Đã lưu điểm Tổ ${targetTeam} thành công (${items.length} HS)!`, 'success')
      await fetchTeamData(targetTeam, selectedWeek)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi khi lưu điểm!', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleTeamImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !selectedWeek) return
    setUploading(true)
    try {
      const compressed = await compressImageToWebp(file)
      const fallbackDataUrl = await createCompactFallbackDataUrl(file).catch(() => '')

      const formData = new FormData()
      formData.append(
        'file',
        new File([compressed.blob], `team_${targetTeam}.${compressed.extension}`, {
          type: compressed.mimeType,
        })
      )
      formData.append('kind', 'team')
      formData.append('weekId', selectedWeek)
      if (fallbackDataUrl) formData.append('fallbackDataUrl', fallbackDataUrl)

      const res = await fetchJsonWithTimeout<{
        ok: boolean
        imageUrl: string
        storageFallback?: boolean
        sizeBytes: number
      }>('/api/upload', {
        method: 'POST',
        body: formData,
        timeoutMs: 20000,
      })

      const kb = Math.max(1, Math.round(res.sizeBytes / 1024))
      if (res.storageFallback) {
        showToast(
          `Đã lưu ảnh minh chứng dự phòng (${kb}KB WebP). Admin nên tạo bucket 'thi-dua' trong Supabase.`,
          'warning'
        )
      } else {
        showToast(
          `Đã nén WebP (${kb}KB) và tải ảnh Tổ ${targetTeam} thành công!`,
          'success'
        )
      }
      await fetchTeamData(targetTeam, selectedWeek)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh tổ lên!', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmDeleteImage = async () => {
    if (!selectedWeek) return
    setConfirmDeleteImg(false)
    try {
      await fetchJsonWithTimeout('/api/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekId: selectedWeek }),
      })
      showToast('Đã thu hồi ảnh minh chứng thành công!', 'success')
      await fetchTeamData(targetTeam, selectedWeek)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Không thể xóa ảnh.', 'error')
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    router.push('/login')
  }

  // Thanh tiến độ hoàn thành công việc tuần của Tổ trưởng
  const reviewedCount = students.filter((st) => touchedIds[st.id]).length
  const totalSteps = students.length + 1 // +1 cho ảnh minh chứng
  const doneSteps = reviewedCount + (teamImage ? 1 : 0)
  const progressPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/85 backdrop-blur-xl border-b-2 border-purple-100 sticky top-0 z-40 shadow-sm">
        <FairyLightsStrip count={14} />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-gradient-to-tr from-emerald-400 to-teal-500 text-white p-2 rounded-2xl shadow-md shadow-emerald-200 animate-wiggle-fun">
              <Award className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black text-gradient-flow leading-tight">
                Chấm Điểm Thi Đua — Lớp {TEN_LOP_CO_DINH}
              </h1>
              <p className="text-[11px] text-purple-600 font-extrabold">
                {currentUser?.full_name || 'Tổ trưởng'} — Chấm chéo cho{' '}
                <span className="text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                  Tổ {targetTeam || '...'}
                </span>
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

      <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {errorMsg && !loading && (
          <ErrorRetryCard message={errorMsg} onRetry={() => fetchTeamData(targetTeam, selectedWeek)} />
        )}

        {/* Thanh tiến độ + chọn tuần + nút lưu 3D */}
        <div className="card-study p-4 sm:p-6 rounded-[2rem] space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs sm:text-sm font-black text-slate-700">Chọn Tuần:</span>
              <select
                value={selectedWeek}
                onChange={(e) => handleWeekChange(e.target.value)}
                className="px-4 py-2.5 bg-white border-2 border-purple-100 rounded-2xl font-extrabold text-purple-800 text-xs cursor-pointer outline-none focus:border-purple-400 flex-1 sm:flex-none"
              >
                {weeks.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.week_name} ({w.period})
                  </option>
                ))}
              </select>

              {hasLocalDraft && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black border border-amber-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Đã lưu nháp cục bộ (chưa gửi lên hệ thống)
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasLocalDraft && (
                <button
                  type="button"
                  onClick={handleRestoreServerScores}
                  className="btn-3d btn-3d-white text-slate-600 px-3.5 py-3 rounded-2xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Hoàn tác</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={saving || loading || !selectedWeek}
                className="btn-3d btn-3d-purple flex-1 md:flex-none text-white font-black px-7 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-50"
              >
                {saving ? <Save className="h-4 w-4 animate-bounce" /> : <CheckCircle2 className="h-5 w-5" />}
                <span>{saving ? 'Đang lưu 1 chạm...' : 'Lưu tất cả điểm Tổ ' + targetTeam}</span>
              </button>
            </div>
          </div>

          {/* Progress Bar chấm điểm */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] font-extrabold text-slate-600">
              <span>
                Tiến độ tuần: {reviewedCount}/{students.length} học sinh •{' '}
                {teamImage ? '✓ Đã có ảnh minh chứng' : 'Chưa tải ảnh minh chứng'}
              </span>
              <span className="text-purple-700">{progressPct}%</span>
            </div>
            <div className="w-full h-3.5 bg-purple-100/80 rounded-full overflow-hidden p-0.5">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-500 rounded-full transition-all duration-500"
              />
            </div>
          </div>
        </div>

        {/* Khối tải ảnh WebP minh chứng */}
        <div className="card-study p-4 sm:p-6 rounded-[2rem] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Ảnh minh chứng vi phạm của Tổ {targetTeam}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-bold">
              Ảnh tự động nén sang định dạng WebP siêu nhẹ trước khi tải lên Supabase Storage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
            {teamImage && (
              <>
                <button
                  type="button"
                  onClick={() => setPreviewImage(teamImage)}
                  className="btn-3d btn-3d-white text-indigo-600 font-extrabold text-xs px-4 py-2.5 rounded-2xl flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>Xem ảnh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteImg(true)}
                  className="btn-3d btn-3d-white text-rose-500 font-extrabold p-2.5 rounded-2xl cursor-pointer"
                  title="Thu hồi ảnh"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <label className="btn-3d btn-3d-sky cursor-pointer text-white px-5 py-2.5 rounded-2xl font-extrabold text-xs flex items-center gap-2">
              <Upload className="h-4 w-4" />
              <span>
                {uploading
                  ? 'Đang nén WebP & tải lên...'
                  : teamImage
                  ? 'Đổi ảnh mới'
                  : 'Tải ảnh tổ lên'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleTeamImageUpload}
                disabled={uploading || !selectedWeek}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Bảng nhập điểm có nút +/- nhanh & chống autofill */}
        {loading ? (
          <TableSkeleton rows={8} />
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border-2 border-purple-200 bg-white/95 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-900 text-xs font-black">
                  <th className="p-3.5 sm:p-4 text-center w-12">STT</th>
                  <th className="p-3.5 sm:p-4">Họ và Tên Học Sinh</th>
                  <th className="p-3.5 sm:p-4 text-center">Điều chỉnh nhanh & Điểm</th>
                  <th className="p-3.5 sm:p-4 text-center w-24">Xếp Loại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                {students.map((st, index) => {
                  const val = scores[st.id] ?? 100
                  const ev = calculateEvaluation(val)
                  return (
                    <tr key={st.id} className="hover:bg-purple-50/40 transition-colors">
                      <td className="p-3 sm:p-4 text-center text-slate-400">{index + 1}</td>
                      <td className="p-3 sm:p-4">
                        <div className="font-extrabold text-slate-800 text-xs sm:text-sm">
                          {st.full_name}
                        </div>
                        <div className="text-[11px] text-pink-500 font-bold">
                          Tổ {st.team_number}
                        </div>
                      </td>
                      <td className="p-3 sm:p-4">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => updateStudentScore(st.id, val - 5)}
                            className="px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-[11px] cursor-pointer"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStudentScore(st.id, val - 1)}
                            className="px-2 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 font-black text-[11px] cursor-pointer"
                          >
                            -1
                          </button>
                          <input
                            type="number"
                            inputMode="decimal"
                            autoComplete="off"
                            name={`score_${st.id}`}
                            value={val}
                            onChange={(e) =>
                              updateStudentScore(st.id, parseFloat(e.target.value) || 0)
                            }
                            className="w-20 px-2 py-2 bg-white border-2 border-purple-200 rounded-2xl font-black text-center text-indigo-700 text-sm outline-none focus:border-purple-500"
                          />
                          <button
                            type="button"
                            onClick={() => updateStudentScore(st.id, 100)}
                            className="px-2 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black text-[11px] cursor-pointer"
                          >
                            100
                          </button>
                        </div>
                      </td>
                      <td className="p-3 sm:p-4 text-center">
                        <span
                          className={`inline-block px-3.5 py-1.5 rounded-full text-xs font-black ${getEvaluationBadgeClass(
                            ev
                          )}`}
                        >
                          {ev}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400 font-bold">
                      Chưa có danh sách học sinh của Tổ {targetTeam}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      <ImageLightbox src={previewImage} onClose={() => setPreviewImage(null)} />
      <ConfirmModal
        open={confirmDeleteImg}
        title="Thu hồi ảnh minh chứng?"
        description={`Bạn có chắc muốn thu hồi và xóa ảnh minh chứng tuần này của Tổ ${targetTeam}?`}
        confirmLabel="Xóa ảnh"
        onConfirm={handleConfirmDeleteImage}
        onCancel={() => setConfirmDeleteImg(false)}
      />
    </div>
  )
}
