'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  ShieldAlert,
  Users,
  Calendar,
  Award,
  BarChart3,
  Settings,
  LogOut,
  Trash2,
  FileSpreadsheet,
  ExternalLink,
  ImageIcon,
  BookOpen,
  Home,
  RefreshCw,
  Plus,
  CheckCircle2,
  Upload,
  AlertOctagon,
  Search,
  Sparkles,
  Activity,
} from 'lucide-react'
import { FairyLightsStrip } from '@/components/FairyLightsStrip'
import { QuickStatsBar } from '@/components/QuickStatsBar'
import { ImageLightbox } from '@/components/ImageLightbox'
import { ConfirmModal } from '@/components/ConfirmModal'
import {
  ErrorRetryCard,
  GallerySkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/SkeletonBlocks'
import { useToast } from '@/components/ToastProvider'
import { fetchJsonWithTimeout } from '@/utils/fetch-client'
import {
  getRoleLabel,
  PERIOD_OPTIONS,
  SAO_DO_URL,
  TEN_GVCN,
  TEN_LOP_CO_DINH,
  WEEK_PERIOD_OPTIONS,
  type OverviewPayload,
  type SessionUser,
} from '@/utils/constants'
import {
  calculateEvaluation,
  computeWeekAnalytics,
  filterWeeksByPeriod,
  getEvaluationBadgeClass,
  sanitizeScore,
} from '@/utils/evaluation'

type AdminTab =
  | 'home'
  | 'results'
  | 'periods'
  | 'teachers'
  | 'students'
  | 'weeks'
  | 'accounts'
  | 'settings'

interface ConfirmState {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  requireText?: string
  action: ((typed?: string) => Promise<void>) | null
}

export default function AdminDashboard() {
  const [currentTab, setCurrentTab] = useState<AdminTab>('home')
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [usersList, setUsersList] = useState<SessionUser[]>([])
  const [overview, setOverview] = useState<OverviewPayload>({
    students: [],
    weeks: [],
    scores: [],
    teamImages: [],
    disciplinary: [],
    fetchedAt: '',
  })

  // Form states (đều chống autofill)
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newFullName, setNewFullName] = useState('')
  const [newRole, setNewRole] = useState('hoc_sinh')

  const [newStudentName, setNewStudentName] = useState('')
  const [newStudentTeam, setNewStudentTeam] = useState(1)

  const [selectedWeek, setSelectedWeek] = useState('')
  const [newWeekName, setNewWeekName] = useState('')
  const [newWeekSemester, setNewWeekSemester] = useState('HK1')
  const [newWeekPeriod, setNewWeekPeriod] = useState<string>('GIỮA HỌC KỲ 1')

  const [selectedPeriod, setSelectedPeriod] = useState<string>('GIỮA HỌC KỲ 1')
  const [resetPasswordInput, setResetPasswordInput] = useState('')
  const [healthStatus, setHealthStatus] = useState<string | null>(null)

  // Chỉnh điểm hàng loạt không gây lag/gọi DB liên tục
  const [pendingScores, setPendingScores] = useState<Record<string, number>>({})
  const [savingScores, setSavingScores] = useState(false)

  // Lọc & tìm kiếm phía trình duyệt
  const [searchQuery, setSearchQuery] = useState('')
  const [teamFilter, setTeamFilter] = useState<number>(0)

  // Modal & Lightbox
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    description: '',
    action: null,
  })
  const [confirmBusy, setConfirmBusy] = useState(false)

  const router = useRouter()
  const { showToast } = useToast()

  const fetchAllData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)
      setErrorMsg(null)

      try {
        const [ov, usersRes] = await Promise.all([
          fetchJsonWithTimeout<OverviewPayload>('/api/public/overview?sort=created&fresh=1'),
          fetchJsonWithTimeout<{ users: SessionUser[] }>('/api/admin/users'),
        ])
        setOverview(ov)
        setUsersList(usersRes.users)
        setSelectedWeek((prev) =>
          prev && ov.weeks.some((w) => w.id === prev) ? prev : ov.weeks[0]?.id ?? ''
        )
        setPendingScores({})
        if (isRefresh) showToast('Đã đồng bộ dữ liệu mới nhất!', 'success')
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.'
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
        if (me.user.role !== 'admin') {
          if (me.user.role === 'hoc_sinh') router.replace('/student')
          else if (me.user.role.startsWith('to_truong_')) router.replace('/to-truong')
          else if (me.user.role === 'pho_ky_luat') router.replace('/pho-ky-luat')
          else router.replace('/login')
          return
        }
        setCurrentUser(me.user)
        fetchAllData(false)
      } catch {
        if (active) router.replace('/login')
      }
    })()
    return () => {
      active = false
    }
  }, [router, fetchAllData])

  const openConfirm = (cfg: Omit<ConfirmState, 'open'>) => {
    setConfirmState({ ...cfg, open: true })
  }

  const runConfirmAction = async (typed?: string) => {
    if (!confirmState.action) return
    setConfirmBusy(true)
    try {
      await confirmState.action(typed)
      setConfirmState((prev) => ({ ...prev, open: false, action: null }))
    } finally {
      setConfirmBusy(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    router.push('/login')
  }

  // ===== TÀI KHOẢN =====
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetchJsonWithTimeout('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername.trim().toUpperCase(),
          password: newPassword,
          full_name: newFullName.trim(),
          role: newRole,
        }),
      })
      showToast('Đã tạo tài khoản mới (mật khẩu đã được băm scrypt an toàn)!', 'success')
      setNewUsername('')
      setNewPassword('')
      setNewFullName('')
      fetchAllData(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo tài khoản!', 'error')
    }
  }

  const handleDeleteUser = (u: SessionUser) => {
    openConfirm({
      title: `Xóa tài khoản ${u.username}?`,
      description: `Tài khoản "${u.full_name}" (${getRoleLabel(u.role)}) sẽ không thể đăng nhập nữa.`,
      confirmLabel: 'Xóa tài khoản',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/admin/users', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: u.id }),
          })
          showToast(`Đã xóa tài khoản ${u.username}!`, 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa tài khoản!', 'error')
        }
      },
    })
  }

  // ===== HỌC SINH =====
  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetchJsonWithTimeout('/api/admin/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: newStudentName.trim(),
          team_number: newStudentTeam,
        }),
      })
      showToast('Đã thêm học sinh mới!', 'success')
      setNewStudentName('')
      fetchAllData(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm học sinh!', 'error')
    }
  }

  // Lazy-load thư viện xlsx chỉ khi bấm nhập Excel (giảm ~300KB bundle ban đầu)
  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const data = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 })

      const rows = data.slice(1).filter((row) => Array.isArray(row) && row[1])
      const students = rows.map((row) => {
        const teamStr = String(row[2] ?? '1').replace(/\D/g, '')
        return {
          full_name: String(row[1]).trim(),
          team_number: Math.max(1, Math.min(4, parseInt(teamStr, 10) || 1)),
        }
      })

      if (students.length === 0) {
        showToast('Không tìm thấy dữ liệu hợp lệ (cột B: Họ Tên, cột C: Tổ) trong file Excel!', 'warning')
        return
      }

      const res = await fetchJsonWithTimeout<{ count: number }>('/api/admin/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students }),
      })
      showToast(`Đã nhập thành công ${res.count} học sinh từ Excel!`, 'success')
      fetchAllData(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi đọc file Excel!', 'error')
    }
  }

  const handleDeleteStudent = (id: string, fullName: string) => {
    openConfirm({
      title: 'Xóa học sinh?',
      description: `Bạn có chắc muốn xóa học sinh "${fullName}" và điểm liên quan khỏi lớp ${TEN_LOP_CO_DINH}?`,
      confirmLabel: 'Xóa học sinh',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/admin/students', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          showToast(`Đã xóa học sinh ${fullName}!`, 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa học sinh!', 'error')
        }
      },
    })
  }

  const handleDeleteAllStudents = () => {
    openConfirm({
      title: `Xóa toàn bộ học sinh lớp ${TEN_LOP_CO_DINH}?`,
      description:
        'CẢNH BÁO NGUY HIỂM: Hành động này sẽ XÓA SẠCH danh sách học sinh cùng toàn bộ điểm thi đua của họ và không thể khôi phục!',
      confirmLabel: 'Xóa sạch danh sách',
      requireText: 'XOA',
      action: async (typed) => {
        try {
          await fetchJsonWithTimeout('/api/admin/students', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deleteAll: true, confirmText: typed }),
          })
          showToast('Đã xóa sạch danh sách học sinh!', 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa danh sách!', 'error')
        }
      },
    })
  }

  // ===== TUẦN HỌC =====
  const handleAddWeek = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetchJsonWithTimeout('/api/admin/weeks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          week_name: newWeekName.trim(),
          semester: newWeekSemester,
          period: newWeekPeriod,
        }),
      })
      showToast('Đã thêm tuần học mới!', 'success')
      setNewWeekName('')
      fetchAllData(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm tuần!', 'error')
    }
  }

  const handleDeleteWeek = (id: string, name: string) => {
    openConfirm({
      title: `Xóa ${name}?`,
      description: 'Xóa tuần học này sẽ xóa kèm điểm và ảnh minh chứng thuộc tuần đó.',
      confirmLabel: 'Xóa tuần',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/admin/weeks', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          showToast(`Đã xóa ${name}!`, 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa tuần!', 'error')
        }
      },
    })
  }

  // ===== CHỈNH ĐIỂM HÀNG LOẠT =====
  const handleLocalScoreEdit = (studentId: string, rawVal: string) => {
    const val = sanitizeScore(parseFloat(rawVal) || 0)
    setPendingScores((prev) => ({ ...prev, [studentId]: val }))
  }

  const handleSavePendingScores = async () => {
    const entries = Object.entries(pendingScores)
    if (entries.length === 0 || !selectedWeek) return
    setSavingScores(true)
    try {
      await fetchJsonWithTimeout('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekId: selectedWeek,
          items: entries.map(([student_id, score]) => ({ student_id, score })),
        }),
      })
      showToast(`Đã lưu ${entries.length} thay đổi điểm thành công!`, 'success')
      setPendingScores({})
      fetchAllData(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu điểm!', 'error')
    } finally {
      setSavingScores(false)
    }
  }

  // ===== ẢNH & KỶ LUẬT =====
  const handleDeleteTeamImage = (imageId: string) => {
    openConfirm({
      title: 'Xóa ảnh minh chứng?',
      description: 'Ảnh minh chứng này sẽ bị gỡ khỏi tuần hiện tại và dọn khỏi Storage.',
      confirmLabel: 'Xóa ảnh',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/upload', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageId }),
          })
          showToast('Đã xóa ảnh minh chứng!', 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa ảnh!', 'error')
        }
      },
    })
  }

  const handleDeleteDisciplinary = (id: string) => {
    openConfirm({
      title: 'Xóa bản ghi kỷ luật?',
      description: 'Bản ghi này sẽ bị xóa khỏi Sổ Kỷ Luật GVBM.',
      confirmLabel: 'Xóa bản ghi',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/disciplinary', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          showToast('Đã xóa bản ghi kỷ luật!', 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Lỗi xóa bản ghi!', 'error')
        }
      },
    })
  }

  // ===== MEMOIZED DATA =====
  const activeWeekObj = useMemo(
    () => overview.weeks.find((w) => w.id === selectedWeek),
    [overview.weeks, selectedWeek]
  )

  const weekScoreMap = useMemo(() => {
    const map = new Map<string, { score: number; evaluation: string }>()
    for (const s of overview.scores) {
      if (s.week_id === selectedWeek) {
        map.set(s.student_id, { score: Number(s.score), evaluation: s.evaluation })
      }
    }
    return map
  }, [overview.scores, selectedWeek])

  const weekAnalytics = useMemo(
    () => computeWeekAnalytics(overview.students, overview.scores, selectedWeek),
    [overview.students, overview.scores, selectedWeek]
  )

  const currentWeekImages = useMemo(
    () => overview.teamImages.filter((img) => img.week_id === selectedWeek),
    [overview.teamImages, selectedWeek]
  )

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
    const weekIds = new Set(filteredWeeks.map((w) => w.id))
    const byStudentWeek = new Map<string, number>()
    for (const s of overview.scores) {
      if (weekIds.has(s.week_id)) {
        byStudentWeek.set(`${s.student_id}::${s.week_id}`, Number(s.score))
      }
    }
    return filteredStudents.map((st) => {
      const vals = filteredWeeks.map((w) => {
        const v = byStudentWeek.get(`${st.id}::${w.id}`)
        return v !== undefined && Number.isFinite(v) ? v : 100
      })
      const avgScore =
        vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 100
      return {
        student: st,
        avgScore,
        evaluation: calculateEvaluation(avgScore),
      }
    })
  }, [overview.weeks, overview.scores, selectedPeriod, filteredStudents])

  // ===== XUẤT EXCEL (.XLSX) LAZY-LOADED =====
  const exportWeekToExcel = async () => {
    try {
      const XLSX = await import('xlsx')
      const activeWeek = overview.weeks.find((w) => w.id === selectedWeek)
      const rows = overview.students.map((st, idx) => {
        const score =
          pendingScores[st.id] ?? weekScoreMap.get(st.id)?.score ?? 100
        return {
          STT: idx + 1,
          'Họ và Tên': st.full_name,
          Tổ: `Tổ ${st.team_number}`,
          'Tổng Điểm': score,
          'Xếp Loại': calculateEvaluation(score),
        }
      })
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'ThiDuaTuan')
      const safeName = (activeWeek?.week_name || 'tuan').replace(/[^\w\d]+/g, '_')
      XLSX.writeFile(wb, `bao_cao_${TEN_LOP_CO_DINH}_${safeName}.xlsx`)
      showToast('Đã xuất file Excel (.xlsx) chuẩn tiếng Việt!', 'success')
    } catch {
      showToast('Không thể xuất file Excel.', 'error')
    }
  }

  const exportPeriodToExcel = async () => {
    try {
      const XLSX = await import('xlsx')
      const rows = periodSummaryRows.map((r, idx) => ({
        STT: idx + 1,
        'Họ và Tên': r.student.full_name,
        Tổ: `Tổ ${r.student.team_number}`,
        'Đợt Thống Kê': selectedPeriod,
        'Điểm Trung Bình': r.avgScore,
        'Xếp Loại': r.evaluation,
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'ThongKeDot')
      XLSX.writeFile(wb, `thong_ke_dot_${TEN_LOP_CO_DINH}.xlsx`)
      showToast('Đã xuất file Excel thống kê Đợt!', 'success')
    } catch {
      showToast('Không thể xuất file Excel.', 'error')
    }
  }

  // ===== RESET HỆ THỐNG (XÁC THỰC TRÊN SERVER) =====
  const handleResetSystem = () => {
    if (!resetPasswordInput.trim()) {
      showToast('Vui lòng nhập mật khẩu xác nhận Admin trước!', 'warning')
      return
    }
    openConfirm({
      title: 'Xác nhận làm mới toàn bộ dữ liệu?',
      description:
        'Toàn bộ điểm thi đua, ảnh minh chứng và sổ kỷ luật sẽ bị xóa sạch để bắt đầu kỳ mới. Danh sách tài khoản & học sinh vẫn được giữ nguyên.',
      confirmLabel: 'Xác nhận xóa dữ liệu',
      action: async () => {
        try {
          await fetchJsonWithTimeout('/api/admin/reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: resetPasswordInput }),
          })
          setResetPasswordInput('')
          showToast('Đã làm mới hệ thống thành công!', 'success')
          fetchAllData(false)
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Xác thực thất bại!', 'error')
        }
      },
    })
  }

  const checkHealthNow = async () => {
    setHealthStatus('Đang kiểm tra kết nối Supabase...')
    try {
      const res = await fetchJsonWithTimeout<{ ok: boolean; region: string; timestamp: string }>(
        '/api/health'
      )
      setHealthStatus(`Hoạt động tốt • Region: ${res.region} • ${new Date(res.timestamp).toLocaleTimeString('vi-VN')}`)
      showToast('Kết nối Supabase & Vercel Function khỏe mạnh!', 'success')
    } catch (err: unknown) {
      setHealthStatus(err instanceof Error ? err.message : 'Lỗi kết nối')
      showToast('Kiểm tra /api/health thất bại!', 'error')
    }
  }

  const pendingCount = Object.keys(pendingScores).length

  const NAV_TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Tổng quan', icon: Home },
    { id: 'results', label: 'Thi đua Tuần', icon: Award },
    { id: 'periods', label: 'Thống kê Đợt', icon: BarChart3 },
    { id: 'teachers', label: `Kỷ luật (${overview.disciplinary.length})`, icon: BookOpen },
    { id: 'students', label: `Học sinh (${overview.students.length})`, icon: Users },
    { id: 'weeks', label: `Tuần (${overview.weeks.length})`, icon: Calendar },
    { id: 'accounts', label: `Tài khoản (${usersList.length})`, icon: ShieldAlert },
    { id: 'settings', label: 'Cài đặt', icon: Settings },
  ]

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/85 backdrop-blur-xl border-b-2 border-purple-100 sticky top-0 z-40 shadow-sm">
        <FairyLightsStrip count={16} />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-gradient-to-tr from-purple-600 to-pink-500 text-white p-2 rounded-2xl shadow-md shadow-pink-200 animate-wiggle-fun">
              <ShieldAlert className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black text-gradient-flow leading-tight">
                Bảng Quản Trị GVCN
              </h1>
              <p className="text-[11px] text-purple-600 font-extrabold uppercase tracking-wider">
                Lớp {TEN_LOP_CO_DINH} — {TEN_GVCN}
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
              <span className="hidden sm:inline">Sao Đỏ</span>
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-3d btn-3d-white text-rose-500 px-3.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Điều hướng nhanh dạng Pills */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {NAV_TABS.map((t) => {
            const Icon = t.icon
            const active = currentTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCurrentTab(t.id)}
                className={`btn-3d flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'btn-3d-purple text-white'
                    : 'btn-3d-white text-slate-600 hover:text-purple-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {errorMsg && !loading && (
          <ErrorRetryCard message={errorMsg} onRetry={() => fetchAllData(true)} />
        )}

        {/* TAB: TỔNG QUAN */}
        {currentTab === 'home' && !errorMsg && (
          <div className="space-y-5">
            {loading ? (
              <StatsSkeleton />
            ) : (
              <QuickStatsBar
                analytics={weekAnalytics}
                weekLabel={activeWeekObj?.week_name}
                showRanking
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {[
                { id: 'results' as const, title: 'Thi đua Tuần', desc: 'Chấm điểm, xem ảnh & xuất Excel', icon: Award, gradient: 'from-pink-500 to-rose-500' },
                { id: 'periods' as const, title: 'Thống kê Đợt', desc: 'Tính điểm TB học kỳ & cả năm', icon: BarChart3, gradient: 'from-purple-500 to-indigo-500' },
                { id: 'teachers' as const, title: 'Sổ kỷ luật GVBM', desc: `${overview.disciplinary.length} bản ghi đang lưu`, icon: BookOpen, gradient: 'from-amber-400 to-orange-500' },
                { id: 'students' as const, title: 'Danh sách Học sinh', desc: `${overview.students.length} HS — Nhập Excel siêu nhanh`, icon: Users, gradient: 'from-sky-400 to-blue-500' },
                { id: 'weeks' as const, title: 'Tuần & Đợt', desc: `${overview.weeks.length} tuần đã thiết lập`, icon: Calendar, gradient: 'from-violet-500 to-purple-600' },
                { id: 'accounts' as const, title: 'Quản lý Tài khoản', desc: `${usersList.length} tài khoản mã hóa scrypt`, icon: ShieldAlert, gradient: 'from-emerald-400 to-teal-500' },
                { id: 'settings' as const, title: 'Cài đặt & Bảo trì', desc: 'Kiểm tra hệ thống & làm mới kỳ', icon: Settings, gradient: 'from-slate-500 to-slate-700' },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setCurrentTab(card.id)}
                    className="text-left card-study p-5 rounded-[2rem] hover:-translate-y-1.5 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
                  >
                    <div
                      className={`bg-gradient-to-br ${card.gradient} text-white p-3 rounded-2xl w-fit shadow-md group-hover:scale-110 transition-transform`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-slate-800 text-base">{card.title}</h3>
                      <p className="text-xs text-slate-500 font-bold mt-1">{card.desc}</p>
                    </div>
                  </button>
                )
              })}
              <a
                href={SAO_DO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-left card-study p-5 rounded-[2rem] hover:-translate-y-1.5 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="bg-gradient-to-br from-cyan-400 to-blue-500 text-white p-3 rounded-2xl w-fit shadow-md group-hover:scale-110 transition-transform">
                  <ExternalLink className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-base">Tra cứu Sao Đỏ</h3>
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    Mở cổng tổng hợp nề nếp trường
                  </p>
                </div>
              </a>
            </div>
          </div>
        )}

        {/* TAB: KẾT QUẢ THI ĐUA TUẦN */}
        {currentTab === 'results' && !errorMsg && (
          <div className="space-y-5">
            {!loading && (
              <QuickStatsBar
                analytics={weekAnalytics}
                weekLabel={activeWeekObj?.week_name}
                showRanking
              />
            )}

            <div className="card-study p-4 sm:p-5 rounded-3xl flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-slate-700">Tuần:</span>
                <select
                  value={selectedWeek}
                  onChange={(e) => {
                    setSelectedWeek(e.target.value)
                    setPendingScores({})
                  }}
                  className="px-4 py-2.5 bg-white border-2 border-purple-100 rounded-2xl font-extrabold text-purple-800 text-xs cursor-pointer outline-none focus:border-purple-400"
                >
                  {overview.weeks.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.week_name} ({w.period})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => fetchAllData(true)}
                  disabled={refreshing}
                  className="btn-3d btn-3d-white text-indigo-600 font-extrabold px-3.5 py-2.5 rounded-2xl text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Đồng bộ</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={handleSavePendingScores}
                    disabled={savingScores}
                    className="btn-3d btn-3d-purple text-white font-black px-5 py-2.5 rounded-2xl text-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {savingScores ? 'Đang lưu...' : `Lưu ${pendingCount} thay đổi điểm`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={exportWeekToExcel}
                  className="btn-3d btn-3d-emerald text-white font-black px-5 py-2.5 rounded-2xl text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Xuất Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* Thư viện ảnh minh chứng */}
            <div className="card-study p-4 sm:p-6 rounded-[2rem]">
              <h2 className="text-base sm:text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-pink-500" />
                <span>Thư viện ảnh minh chứng ({currentWeekImages.length})</span>
              </h2>
              {loading ? (
                <GallerySkeleton />
              ) : currentWeekImages.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
                  {currentWeekImages.map((img) => (
                    <div
                      key={img.id}
                      className="bg-white p-2.5 rounded-3xl border-2 border-purple-100 shadow-sm hover:shadow-lg transition flex flex-col items-center group"
                    >
                      <div className="w-full h-32 sm:h-36 mb-2.5 overflow-hidden rounded-2xl border border-purple-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.image_url}
                          alt={`Tổ ${img.team_number}`}
                          loading="lazy"
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition duration-300"
                          onClick={() => setPreviewImage(img.image_url)}
                        />
                      </div>
                      <span className="text-xs font-black text-purple-800 mb-2 bg-purple-50 px-3 py-1 rounded-full">
                        Tổ {img.team_number || '?'}
                      </span>
                      <div className="flex w-full gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewImage(img.image_url)}
                          className="btn-3d btn-3d-white flex-1 text-indigo-600 font-extrabold py-1.5 rounded-xl text-xs cursor-pointer"
                        >
                          Xem
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTeamImage(img.id)}
                          className="btn-3d btn-3d-white flex-1 text-rose-500 font-extrabold py-1.5 rounded-xl text-xs cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-purple-50/40 rounded-3xl border-2 border-dashed border-purple-200">
                  <p className="text-xs sm:text-sm font-bold text-slate-400">
                    Chưa có ảnh minh chứng nào trong tuần này.
                  </p>
                </div>
              )}
            </div>

            {/* Lọc tìm kiếm & Bảng điểm có sửa nhanh */}
            <div className="card-study p-4 sm:p-5 rounded-[2rem] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                        teamFilter === t
                          ? 'bg-purple-600 text-white'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                      }`}
                    >
                      {t === 0 ? 'Tất cả' : `Tổ ${t}`}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <TableSkeleton rows={8} />
              ) : (
                <div className="overflow-hidden rounded-3xl border-2 border-purple-200 bg-white">
                  <table className="w-full table-fixed text-left border-collapse">
                    <thead>
                      <tr className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-900 text-[11px] sm:text-xs font-black">
                        <th className="w-[10%] sm:w-14 py-3 px-1 text-center border-b-2 border-purple-200">STT</th>
                        <th className="w-[38%] sm:w-auto py-3 px-2 sm:px-4 border-b-2 border-purple-200">Họ tên</th>
                        <th className="w-[14%] sm:w-24 py-3 px-1 text-center border-b-2 border-purple-200">Tổ</th>
                        <th className="w-[20%] sm:w-32 py-3 px-1 text-center border-b-2 border-purple-200">Điểm</th>
                        <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Xếp loại</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                      {filteredStudents.map((st, i) => {
                        const baseScore = weekScoreMap.get(st.id)?.score ?? 100
                        const isEdited = st.id in pendingScores
                        const displayScore = isEdited ? pendingScores[st.id] : baseScore
                        const ev = calculateEvaluation(displayScore)
                        return (
                          <tr
                            key={st.id}
                            className={`transition-colors ${
                              isEdited ? 'bg-amber-50/70' : 'hover:bg-purple-50/40'
                            }`}
                          >
                            <td className="py-2.5 px-1 text-center text-slate-400">{i + 1}</td>
                            <td className="py-2.5 px-2 sm:px-4 font-extrabold text-slate-800 break-words">
                              {st.full_name}
                            </td>
                            <td className="py-2.5 px-1 text-center text-pink-600">
                              Tổ {st.team_number}
                            </td>
                            <td className="py-2.5 px-1 text-center">
                              <input
                                type="number"
                                autoComplete="off"
                                name={`admin_score_${st.id}`}
                                value={displayScore}
                                onChange={(e) => handleLocalScoreEdit(st.id, e.target.value)}
                                className={`w-16 sm:w-20 px-2 py-1.5 bg-white border-2 rounded-xl font-black text-center text-indigo-700 text-xs sm:text-sm outline-none focus:border-purple-500 ${
                                  isEdited ? 'border-amber-400' : 'border-purple-200'
                                }`}
                              />
                            </td>
                            <td className="py-2.5 px-1 text-center">
                              <span
                                className={`inline-block px-3 py-1 rounded-full text-xs font-black ${getEvaluationBadgeClass(
                                  ev
                                )}`}
                              >
                                {ev}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: THỐNG KÊ ĐỢT */}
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
              <button
                type="button"
                onClick={exportPeriodToExcel}
                className="btn-3d btn-3d-emerald text-white font-black px-5 py-2.5 rounded-2xl text-xs cursor-pointer flex items-center gap-1.5"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Xuất Excel Đợt (.xlsx)</span>
              </button>
            </div>

            {loading ? (
              <TableSkeleton rows={8} />
            ) : (
              <div className="overflow-hidden rounded-3xl border-2 border-purple-200 bg-white">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-900 text-[11px] sm:text-xs font-black">
                      <th className="w-[10%] sm:w-14 py-3 px-1 text-center border-b-2 border-purple-200">STT</th>
                      <th className="w-[40%] sm:w-auto py-3 px-2 sm:px-4 border-b-2 border-purple-200">Họ tên</th>
                      <th className="w-[14%] sm:w-24 py-3 px-1 text-center border-b-2 border-purple-200">Tổ</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Điểm TB</th>
                      <th className="w-[18%] sm:w-28 py-3 px-1 text-center border-b-2 border-purple-200">Xếp loại</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                    {periodSummaryRows.map((r, i) => (
                      <tr key={r.student.id} className="hover:bg-purple-50/40">
                        <td className="py-2.5 px-1 text-center text-slate-400">{i + 1}</td>
                        <td className="py-2.5 px-2 sm:px-4 font-extrabold text-slate-800 break-words">
                          {r.student.full_name}
                        </td>
                        <td className="py-2.5 px-1 text-center text-pink-600">
                          Tổ {r.student.team_number}
                        </td>
                        <td className="py-2.5 px-1 text-center font-black text-indigo-700 text-sm">
                          {r.avgScore}
                        </td>
                        <td className="py-2.5 px-1 text-center">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-black ${getEvaluationBadgeClass(
                              r.evaluation
                            )}`}
                          >
                            {r.evaluation}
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

        {/* TAB: SỔ KỶ LUẬT GVBM */}
        {currentTab === 'teachers' && !errorMsg && (
          <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-4">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Sổ Kỷ Luật Giáo Viên Bộ Môn ({overview.disciplinary.length})
            </h2>
            <div className="space-y-3">
              {overview.disciplinary.map((d) => (
                <div
                  key={d.id}
                  className="p-4 sm:p-5 bg-white border-2 border-purple-100 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-slate-800">{d.content}</p>
                    <p className="text-xs text-slate-500 font-bold">
                      GVBM:{' '}
                      <span className="text-indigo-700 px-2 py-0.5 bg-indigo-50 rounded-full">
                        {d.teacher_name || 'Không rõ'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {d.image_url && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage(d.image_url || null)}
                        className="btn-3d btn-3d-white text-pink-600 text-xs px-4 py-2 rounded-2xl font-extrabold cursor-pointer flex items-center gap-1.5"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>Xem ảnh</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteDisciplinary(d.id)}
                      className="btn-3d btn-3d-white text-rose-500 p-2.5 rounded-2xl cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {overview.disciplinary.length === 0 && (
                <div className="text-center py-10 border-2 border-dashed border-purple-200 rounded-3xl bg-purple-50/40">
                  <p className="text-sm font-bold text-slate-400">Chưa có bản ghi kỷ luật nào.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: QUẢN LÝ HỌC SINH (CHẶN AUTOFILL ADMIN) */}
        {currentTab === 'students' && !errorMsg && (
          <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-5">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Quản lý Học sinh lớp {TEN_LOP_CO_DINH} ({overview.students.length} HS)
            </h2>

            <form
              onSubmit={handleAddStudent}
              autoComplete="off"
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <input
                type="text"
                name="student_full_name_manual"
                autoComplete="off"
                placeholder="Nhập Họ Tên học sinh..."
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                required
                className="md:col-span-5 px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none focus:border-purple-400"
              />
              <select
                value={newStudentTeam}
                onChange={(e) => setNewStudentTeam(parseInt(e.target.value, 10))}
                className="md:col-span-2 px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none cursor-pointer"
              >
                <option value={1}>Tổ 1</option>
                <option value={2}>Tổ 2</option>
                <option value={3}>Tổ 3</option>
                <option value={4}>Tổ 4</option>
              </select>
              <div className="md:col-span-5 flex gap-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-purple flex-1 text-white font-black px-3 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1 text-xs"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm</span>
                </button>
                <label className="btn-3d btn-3d-emerald flex-1 text-white font-black px-3 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1 text-xs">
                  <Upload className="h-4 w-4" />
                  <span>Excel</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleExcelImport}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleDeleteAllStudents}
                  className="btn-3d btn-3d-rose flex-1 text-white font-black px-3 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1 text-xs"
                >
                  <AlertOctagon className="h-4 w-4" />
                  <span>Xóa hết</span>
                </button>
              </div>
            </form>

            <div className="overflow-x-auto rounded-3xl border-2 border-purple-200 bg-white">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-purple-100/80 text-purple-900 text-xs font-black">
                    <th className="p-3.5 text-center w-16">STT</th>
                    <th className="p-3.5">Họ và Tên</th>
                    <th className="p-3.5 w-24">Tổ</th>
                    <th className="p-3.5 text-center w-20">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                  {overview.students.map((st, i) => (
                    <tr key={st.id} className="hover:bg-purple-50/40">
                      <td className="p-3.5 text-center text-slate-400">{i + 1}</td>
                      <td className="p-3.5 font-extrabold text-slate-800">{st.full_name}</td>
                      <td className="p-3.5 text-pink-600">Tổ {st.team_number}</td>
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(st.id, st.full_name)}
                          className="text-rose-500 hover:bg-rose-500 hover:text-white p-2 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4 mx-auto" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {overview.students.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400 font-bold">
                        Chưa có học sinh nào. Hãy nhập file Excel hoặc thêm thủ công.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: TUẦN HỌC */}
        {currentTab === 'weeks' && !errorMsg && (
          <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-5">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Quản lý Tuần & Đợt Đánh Giá
            </h2>
            <form
              onSubmit={handleAddWeek}
              autoComplete="off"
              className="grid grid-cols-1 md:grid-cols-4 gap-3"
            >
              <input
                type="text"
                name="week_label_input"
                autoComplete="off"
                placeholder="VD: Tuần 1 - 07/09"
                value={newWeekName}
                onChange={(e) => setNewWeekName(e.target.value)}
                required
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none focus:border-purple-400"
              />
              <select
                value={newWeekSemester}
                onChange={(e) => setNewWeekSemester(e.target.value)}
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none cursor-pointer"
              >
                <option value="HK1">HK1</option>
                <option value="HK2">HK2</option>
              </select>
              <select
                value={newWeekPeriod}
                onChange={(e) => setNewWeekPeriod(e.target.value)}
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs sm:text-sm font-bold outline-none cursor-pointer"
              >
                {WEEK_PERIOD_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="btn-3d btn-3d-emerald text-white font-black px-5 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1.5 text-xs sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo tuần</span>
              </button>
            </form>

            <div className="overflow-x-auto rounded-3xl border-2 border-purple-200 bg-white">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-purple-100/80 text-purple-900 text-xs font-black">
                    <th className="p-3.5 text-center w-16">STT</th>
                    <th className="p-3.5">Tên Tuần</th>
                    <th className="p-3.5">Học Kỳ</th>
                    <th className="p-3.5">Đợt</th>
                    <th className="p-3.5 text-center w-20">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                  {overview.weeks.map((w, i) => (
                    <tr key={w.id} className="hover:bg-purple-50/40">
                      <td className="p-3.5 text-center text-slate-400">{i + 1}</td>
                      <td className="p-3.5 font-extrabold text-indigo-700">{w.week_name}</td>
                      <td className="p-3.5">{w.semester}</td>
                      <td className="p-3.5 text-pink-600">{w.period}</td>
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteWeek(w.id, w.week_name)}
                          className="text-rose-500 hover:bg-rose-500 hover:text-white p-2 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4 mx-auto" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: QUẢN LÝ TÀI KHOẢN (CHẶN AUTOFILL & BĂM SCRYPT SERVER) */}
        {currentTab === 'accounts' && !errorMsg && (
          <div className="card-study p-5 sm:p-7 rounded-[2rem] space-y-5">
            <h2 className="text-base sm:text-lg font-black text-slate-800">
              Cấp Tài Khoản Mới (Mật khẩu băm scrypt bảo mật trên Server)
            </h2>
            <form
              onSubmit={handleAddUser}
              autoComplete="off"
              className="grid grid-cols-1 md:grid-cols-5 gap-3"
            >
              <input
                type="text"
                name="new_account_code"
                autoComplete="off"
                placeholder="Mã TK (VD: TT1, HS01)"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs font-extrabold uppercase outline-none focus:border-purple-400"
              />
              <input
                type="password"
                name="new_account_secret"
                autoComplete="new-password"
                placeholder="Mật khẩu mới..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none focus:border-purple-400"
              />
              <input
                type="text"
                name="new_account_fullname"
                autoComplete="off"
                placeholder="Họ và tên"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                required
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none focus:border-purple-400"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="px-4 py-3 bg-white border-2 border-purple-100 rounded-2xl text-xs font-bold outline-none cursor-pointer"
              >
                <option value="hoc_sinh">Học sinh (Chỉ xem)</option>
                <option value="to_truong_1">Tổ trưởng 1</option>
                <option value="to_truong_2">Tổ trưởng 2</option>
                <option value="to_truong_3">Tổ trưởng 3</option>
                <option value="to_truong_4">Tổ trưởng 4</option>
                <option value="pho_ky_luat">Phó kỷ luật</option>
              </select>
              <button
                type="submit"
                className="btn-3d btn-3d-purple text-white font-black px-5 py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1.5 text-xs"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo mới</span>
              </button>
            </form>

            <div className="overflow-x-auto rounded-3xl border-2 border-purple-200 bg-white">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-purple-100/80 text-purple-900 text-xs font-black">
                    <th className="p-3.5 text-center w-16">STT</th>
                    <th className="p-3.5">Mã TK</th>
                    <th className="p-3.5">Họ tên</th>
                    <th className="p-3.5">Quyền</th>
                    <th className="p-3.5 text-center w-20">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 text-xs font-bold text-slate-700">
                  {usersList.map((u, i) => (
                    <tr key={u.id} className="hover:bg-purple-50/40">
                      <td className="p-3.5 text-center text-slate-400">{i + 1}</td>
                      <td className="p-3.5 font-black text-pink-600">{u.username}</td>
                      <td className="p-3.5">{u.full_name}</td>
                      <td className="p-3.5">
                        <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-extrabold">
                          {getRoleLabel(u.role)}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        {u.username !== 'ADMIN' && u.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="text-rose-500 hover:bg-rose-500 hover:text-white p-2 rounded-xl transition cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4 mx-auto" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: CÀI ĐẶT & BẢO TRÌ */}
        {currentTab === 'settings' && !errorMsg && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
            <div className="card-study p-6 rounded-[2rem] space-y-4">
              <h2 className="text-lg font-black text-emerald-700 flex items-center gap-2">
                <Activity className="h-5 w-5" />
                <span>Sức khỏe Hệ thống & Keep-Alive</span>
              </h2>
              <p className="text-xs font-bold text-slate-500 leading-relaxed">
                Kiểm tra trực tiếp kết nối Vercel Function (vùng Singapore `sin1`) tới Supabase Database. GitHub Actions cron tự động gọi endpoint `/api/health` 3 ngày/lần để chống Auto-Pause.
              </p>
              {healthStatus && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-800">
                  {healthStatus}
                </div>
              )}
              <button
                type="button"
                onClick={checkHealthNow}
                className="btn-3d btn-3d-emerald w-full text-white font-black py-3 rounded-2xl cursor-pointer text-xs sm:text-sm"
              >
                Kiểm tra kết nối ngay (/api/health)
              </button>
            </div>

            <div className="card-study p-6 rounded-[2rem] space-y-4 border-rose-200">
              <h2 className="text-lg font-black text-rose-600 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5" />
                <span>Làm mới Dữ liệu Hệ thống</span>
              </h2>
              <p className="text-xs font-bold text-slate-500 leading-relaxed">
                Xóa sạch toàn bộ điểm thi đua, ảnh minh chứng và sổ kỷ luật hiện tại. Mật khẩu được kiểm tra hoàn toàn trên Server (`ADMIN_RESET_PASSWORD` hoặc mật khẩu Admin).
              </p>
              <input
                type="password"
                name="reset_admin_confirm_pass"
                autoComplete="new-password"
                placeholder="Nhập mật khẩu xác nhận Admin..."
                value={resetPasswordInput}
                onChange={(e) => setResetPasswordInput(e.target.value)}
                className="w-full px-4 py-3 bg-white border-2 border-rose-200 rounded-2xl text-xs sm:text-sm font-bold outline-none focus:border-rose-400"
              />
              <button
                type="button"
                onClick={handleResetSystem}
                className="btn-3d btn-3d-rose w-full text-white font-black py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm"
              >
                <Trash2 className="h-4 w-4" />
                <span>Xác Nhận Làm Mới Dữ Liệu</span>
              </button>
            </div>
          </div>
        )}
      </main>

      <ImageLightbox src={previewImage} onClose={() => setPreviewImage(null)} />
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        requireText={confirmState.requireText}
        loading={confirmBusy}
        onConfirm={runConfirmAction}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  )
}
