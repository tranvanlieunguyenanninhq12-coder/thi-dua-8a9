'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Award,
  BarChart3,
  ExternalLink,
  BookOpen,
  LogOut,
  ImageIcon,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { FairyLightsStrip } from '@/components/FairyLightsStrip'
import { QuickStatsBar } from '@/components/QuickStatsBar'
import { ImageLightbox } from '@/components/ImageLightbox'
import {
  ErrorRetryCard,
  GallerySkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/SkeletonBlocks'
import { useToast } from '@/components/ToastProvider'
import { fetchJsonWithTimeout } from '@/utils/fetch-client'
import {
  PERIOD_OPTIONS,
  SAO_DO_URL,
  TEN_LOP_CO_DINH,
  type OverviewPayload,
  type SessionUser,
} from '@/utils/constants'
import {
  calculateEvaluation,
  computeWeekAnalytics,
  filterWeeksByPeriod,
  getEvaluationBadgeClass,
} from '@/utils/evaluation'

const CACHE_KEY = 'thidua_student_overview_cache_v2'
const CACHE_TTL_MS = 45_000

type StudentTab = 'results' | 'periods' | 'teachers'

export default function StudentDashboard() {
  const [currentTab, setCurrentTab] = useState<StudentTab>('results')
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [overview, setOverview] = useState<OverviewPayload>({
    students: [],
    weeks: [],
    scores: [],
    teamImages: [],
    disciplinary: [],
    fetchedAt: '',
  })

  const [selectedWeek, setSelectedWeek] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState<string>('GIỮA HỌC KỲ 1')
  const [searchQuery, setSearchQuery] = useState('')
  const [teamFilter, setTeamFilter] = useState<number>(0)
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const router = useRouter()
  const { showToast } = useToast()

  const loadOverview = useCallback(
    async (forceFresh = false) => {
      if (forceFresh) setRefreshing(true)
      else setLoading(true)
      setErrorMsg(null)

      // Ưu tiên hiển thị nhanh từ sessionStorage nếu còn mới (giảm gọi DB)
      if (!forceFresh) {
        try {
          const cachedRaw = sessionStorage.getItem(CACHE_KEY)
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as { ts: number; data: OverviewPayload }
            if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
              setOverview(parsed.data)
              setSelectedWeek((prev) =>
                prev || (parsed.data.weeks[0]?.id ?? '')
              )
              setLoading(false)
              return
            }
          }
        } catch {
          // Bỏ qua nếu sessionStorage lỗi
        }
      }

      try {
        const url = forceFresh
          ? '/api/public/overview?sort=name&fresh=1'
          : '/api/public/overview?sort=name'
        const data = await fetchJsonWithTimeout<OverviewPayload>(url)
        setOverview(data)
        setSelectedWeek((prev) =>
          prev && data.weeks.some((w) => w.id === prev)
            ? prev
            : data.weeks[0]?.id ?? ''
        )
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }))
        } catch {
          // Ignore quota error
        }
        if (forceFresh) showToast('Đã đồng bộ bảng điểm mới nhất!', 'success')
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu lớp.'
        setErrorMsg(msg)
        showToast(msg, 'error')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const me = await fetchJsonWithTimeout<{ user: SessionUser }>('/api/auth/me')
        if (!active) return
        if (!me.user) {
          router.replace('/login')
          return
        }
        setCurrentUser(me.user)
        loadOverview(false)
      } catch {
        if (active) router.replace('/login')
      }
    })()
    return () => {
      active = false
    }
  }, [router, loadOverview])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    try {
      sessionStorage.removeItem(CACHE_KEY)
    } catch {
      // ignore
    }
    router.push('/login')
  }

  const activeWeekObj = useMemo(
    () => overview.weeks.find((w) => w.id === selectedWeek),
    [overview.weeks, selectedWeek]
  )

  const weekAnalytics = useMemo(
    () => computeWeekAnalytics(overview.students, overview.scores, selectedWeek),
    [overview.students, overview.scores, selectedWeek]
  )

  const currentWeekImages = useMemo(
    () => overview.teamImages.filter((img) => img.week_id === selectedWeek),
    [overview.teamImages, selectedWeek]
  )

  const weekScoreMap = useMemo(() => {
    const map = new Map<string, { score: number; evaluation: string }>()
    for (const s of overview.scores) {
      if (s.week_id === selectedWeek) {
        map.set(s.student_id, { score: s.score, evaluation: s.evaluation })
      }
    }
    return map
  }, [overview.scores, selectedWeek])

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return overview.students.filter((st) => {
      if (teamFilter > 0 && st.team_number !== teamFilter) return false
      if (q && !st.full_name.toLowerCase().includes(q)) return false
      return true
    })
  }, [overview.students, searchQuery, teamFilter])

  const periodSummaryRows = useMemo(() => {
    const filteredWeeks = filterWeeksByPeriod(overview.weeks, selectedPeriod)
    const weekIdSet = new Set(filteredWeeks.map((w) => w.id))
    const byStudentWeek = new Map<string, number>()
    for (const s of overview.scores) {
      if (weekIdSet.has(s.week_id)) {
        byStudentWeek.set(`${s.student_id}::${s.week_id}`, Number(s.score))
      }
    }

    return filteredStudents.map((st) => {
      const scoresInPeriod = filteredWeeks.map((w) => {
        const val = byStudentWeek.get(`${st.id}::${w.id}`)
        return val !== undefined && Number.isFinite(val) ? val : 100
      })
      const avgScore =
        scoresInPeriod.length > 0
          ? Math.round(scoresInPeriod.reduce((a, b) => a + b, 0) / scoresInPeriod.length)
          : 100
      return {
        student: st,
        avgScore,
        evaluation: calculateEvaluation(avgScore),
        weeksCount: scoresInPeriod.length,
      }
    })
  }, [overview.weeks, overview.scores, selectedPeriod, filteredStudents])

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/85 backdrop-blur-xl border-b-2 border-purple-100 sticky top-0 z-40 shadow-sm">
        <FairyLightsStrip count={14} />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-gradient-to-tr from-purple-500 to-pink-500 text-white p-2 rounded-2xl shadow-md shadow-pink-200 animate-wiggle-fun">
              <Award className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black text-gradient-flow leading-tight">
                Không Gian Học Sinh
              </h1>
              <p className="text-[11px] text-purple-600 font-extrabold">
                Lớp {TEN_LOP_CO_DINH} — Xin chào, {currentUser?.full_name || 'Bạn học sinh'} ✨
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={SAO_DO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-3d btn-3d-sky text-white px-3.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tra cứu Sao Đỏ</span>
              <span className="sm:hidden">Sao Đỏ</span>
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-3d btn-3d-white text-rose-500 hover:text-rose-600 px-3.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Thanh điều hướng nhanh (Quick Nav Pills) */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'results' as const, label: 'Thi đua Tuần', icon: Trophy },
            { id: 'periods' as const, label: 'Thống kê Đợt', icon: BarChart3 },
            { id: 'teachers' as const, label: `Sổ Kỷ Luật (${overview.disciplinary.length})`, icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon
            const active = currentTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCurrentTab(tab.id)}
                className={`btn-3d flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'btn-3d-purple text-white'
                    : 'btn-3d-white text-slate-600 hover:text-purple-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {errorMsg && !loading && (
          <ErrorRetryCard message={errorMsg} onRetry={() => loadOverview(true)} />
        )}

        {/* Thẻ thống kê nhanh luôn thấy ngay trên đầu Dashboard */}
        {loading ? (
          <StatsSkeleton />
        ) : (
          !errorMsg && (
            <QuickStatsBar
              analytics={weekAnalytics}
              weekLabel={activeWeekObj?.week_name}
              showRanking={currentTab === 'results'}
            />
          )
        )}

        {/* TAB 1: KẾT QUẢ THI ĐUA TUẦN */}
        {currentTab === 'results' && !errorMsg && (
          <div className="space-y-5">
            {/* Bộ lọc chọn tuần + Tìm kiếm nhanh + Lọc tổ */}
            <div className="card-study p-4 sm:p-5 rounded-3xl flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-slate-700">Tuần:</span>
                <select
                  value={selectedWeek}
                  onChange={(e) => setSelectedWeek(e.target.value)}
                  className="px-4 py-2.5 bg-white border-2 border-purple-100 rounded-2xl font-extrabold text-purple-800 text-xs cursor-pointer outline-none focus:border-purple-400 flex-1 sm:flex-none"
                >
                  {overview.weeks.length === 0 && <option value="">Chưa có tuần học</option>}
                  {overview.weeks.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.week_name} ({w.period})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => loadOverview(true)}
                  disabled={refreshing}
                  className="btn-3d btn-3d-white text-indigo-600 font-extrabold px-4 py-2.5 rounded-2xl text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-52">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    autoComplete="off"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên học sinh..."
                    className="w-full pl-8 pr-3 py-2 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none focus:border-purple-400"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3, 4].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTeamFilter(t)}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-black cursor-pointer transition ${
                        teamFilter === t
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                      }`}
                    >
                      {t === 0 ? 'Tất cả' : `T${t}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Thư viện ảnh minh chứng */}
            <div className="card-study p-4 sm:p-6 rounded-[2rem]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-pink-500" />
                  <span>Thư viện ảnh minh chứng tuần</span>
                </h2>
                <span className="text-xs font-extrabold text-purple-600 bg-purple-50 px-3 py-1 rounded-full">
                  {currentWeekImages.length} ảnh
                </span>
              </div>
              {loading ? (
                <GallerySkeleton />
              ) : currentWeekImages.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
                  {currentWeekImages.map((img) => (
                    <div
                      key={img.id}
                      className="bg-white p-2.5 rounded-3xl border-2 border-purple-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all flex flex-col items-center group"
                    >
                      <div className="w-full h-32 sm:h-36 mb-2.5 overflow-hidden rounded-2xl border border-purple-50 bg-purple-50/30">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.image_url}
                          alt={`Minh chứng Tổ ${img.team_number}`}
                          loading="lazy"
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition duration-300"
                          onClick={() => setPreviewImage(img.image_url)}
                        />
                      </div>
                      <span className="text-xs font-black text-purple-800 mb-2 bg-purple-50 px-3 py-1 rounded-full">
                        Tổ {img.team_number || '?'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewImage(img.image_url)}
                        className="btn-3d btn-3d-white w-full text-indigo-600 font-extrabold py-2 rounded-xl text-xs cursor-pointer"
                      >
                        Xem chi tiết
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-purple-50/40 rounded-3xl border-2 border-dashed border-purple-200">
                  <p className="text-xs sm:text-sm font-bold text-slate-400">
                    Chưa có ảnh minh chứng nào được tải lên trong tuần này.
                  </p>
                </div>
              )}
            </div>

            {/* Bảng điểm học sinh */}
            {loading ? (
              <TableSkeleton rows={8} />
            ) : (
              <div className="overflow-hidden rounded-[2rem] border-2 border-purple-200 bg-white/95 shadow-sm">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-purple-100 via-pink-100 to-purple-100 text-purple-900 text-[11px] sm:text-xs font-black">
                      <th className="w-[10%] sm:w-14 py-3 px-1 text-center border-b-2 border-purple-200">STT</th>
                      <th className="w-[40%] sm:w-auto py-3 px-2 sm:px-4 border-b-2 border-purple-200">Họ và Tên</th>
                      <th className="w-[14%] sm:w-24 py-3 px-1 text-center border-b-2 border-purple-200">Tổ</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Điểm</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Xếp loại</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                    {filteredStudents.map((st, i) => {
                      const sc = weekScoreMap.get(st.id) || { score: 100, evaluation: 'T' }
                      return (
                        <tr key={st.id} className="hover:bg-purple-50/60 transition-colors">
                          <td className="py-2.5 sm:py-3 px-1 text-center text-slate-400">{i + 1}</td>
                          <td className="py-2.5 sm:py-3 px-2 sm:px-4 font-extrabold text-slate-800 break-words">
                            {st.full_name}
                          </td>
                          <td className="py-2.5 sm:py-3 px-1 text-center text-pink-600 whitespace-nowrap">
                            Tổ {st.team_number}
                          </td>
                          <td className="py-2.5 sm:py-3 px-1 text-center font-black text-indigo-700 text-sm">
                            {sc.score}
                          </td>
                          <td className="py-2.5 sm:py-3 px-1 text-center">
                            <span
                              className={`inline-block px-3 py-1 rounded-full text-xs font-black ${getEvaluationBadgeClass(
                                sc.evaluation
                              )}`}
                            >
                              {sc.evaluation}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400 font-bold">
                          Không tìm thấy học sinh phù hợp với bộ lọc.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: THỐNG KÊ THEO ĐỢT */}
        {currentTab === 'periods' && !errorMsg && (
          <div className="card-study p-4 sm:p-6 rounded-[2rem] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs sm:text-sm font-black text-slate-700">Chọn Đợt:</span>
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="px-4 py-2.5 bg-white border-2 border-purple-100 rounded-2xl font-extrabold text-purple-800 text-xs outline-none cursor-pointer focus:border-purple-400"
                >
                  {PERIOD_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên học sinh..."
                  className="w-full pl-8 pr-3 py-2 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none focus:border-purple-400"
                />
              </div>
            </div>

            {loading ? (
              <TableSkeleton rows={6} />
            ) : (
              <div className="overflow-hidden rounded-3xl border-2 border-purple-200 bg-white">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-900 text-[11px] sm:text-xs font-black">
                      <th className="w-[10%] sm:w-14 py-3 px-1 text-center border-b-2 border-purple-200">STT</th>
                      <th className="w-[40%] sm:w-auto py-3 px-2 sm:px-4 border-b-2 border-purple-200">Họ và Tên</th>
                      <th className="w-[14%] sm:w-24 py-3 px-1 text-center border-b-2 border-purple-200">Tổ</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Điểm TB</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Xếp loại</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                    {periodSummaryRows.map((row, idx) => (
                      <tr key={row.student.id} className="hover:bg-purple-50/50 transition-colors">
                        <td className="py-2.5 sm:py-3 px-1 text-center text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 sm:py-3 px-2 sm:px-4 font-extrabold text-slate-800 break-words">
                          {row.student.full_name}
                        </td>
                        <td className="py-2.5 sm:py-3 px-1 text-center text-pink-600">
                          Tổ {row.student.team_number}
                        </td>
                        <td className="py-2.5 sm:py-3 px-1 text-center font-black text-indigo-700 text-sm">
                          {row.avgScore}
                        </td>
                        <td className="py-2.5 sm:py-3 px-1 text-center">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-black ${getEvaluationBadgeClass(
                              row.evaluation
                            )}`}
                          >
                            {row.evaluation}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SỔ KỶ LUẬT GVBM */}
        {currentTab === 'teachers' && !errorMsg && (
          <div className="card-study p-4 sm:p-6 rounded-[2rem] space-y-4">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Sổ Kỷ Luật Giáo Viên Bộ Môn
            </h2>
            {loading ? (
              <TableSkeleton rows={4} />
            ) : (
              <div className="space-y-3">
                {overview.disciplinary.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 sm:p-5 bg-white border-2 border-purple-100 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:shadow-md transition"
                  >
                    <div className="space-y-1.5">
                      <p className="text-sm font-extrabold text-slate-800 leading-relaxed">
                        {d.content}
                      </p>
                      <p className="text-xs text-slate-500 font-bold">
                        GVBM ghi nhận:{' '}
                        <span className="text-indigo-700 px-2.5 py-0.5 bg-indigo-50 rounded-full">
                          {d.teacher_name || 'Không rõ'}
                        </span>
                      </p>
                    </div>
                    {d.image_url && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage(d.image_url || null)}
                        className="btn-3d btn-3d-white text-pink-600 text-xs px-4 py-2.5 rounded-2xl font-extrabold cursor-pointer flex items-center gap-1.5 shrink-0"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>Xem ảnh minh chứng</span>
                      </button>
                    )}
                  </div>
                ))}
                {overview.disciplinary.length === 0 && (
                  <div className="text-center py-10 border-2 border-dashed border-purple-200 rounded-3xl bg-purple-50/40">
                    <p className="text-sm font-bold text-slate-400">
                      Tuyệt vời! Chưa có bản ghi vi phạm kỷ luật nào. 🎉
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <ImageLightbox src={previewImage} onClose={() => setPreviewImage(null)} />
    </div>
  )
}
