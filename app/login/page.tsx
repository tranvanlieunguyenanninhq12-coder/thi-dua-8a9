'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Lock,
  User,
  LogIn,
  Award,
  Eye,
  EyeOff,
  Sparkles,
  GraduationCap,
  Users,
  ShieldCheck,
  Crown,
} from 'lucide-react'
import { FairyLightsStrip } from '@/components/FairyLightsStrip'
import { useToast } from '@/components/ToastProvider'
import { fetchJsonWithTimeout } from '@/utils/fetch-client'
import { TEN_LOP_CO_DINH, type SessionUser } from '@/utils/constants'

const ROLE_HINTS = [
  { id: 'hs', label: 'Học sinh', placeholder: 'Ví dụ: HS01, HS8A9...', icon: GraduationCap, color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { id: 'tt', label: 'Tổ trưởng', placeholder: 'Ví dụ: TT1, TT2, TT3, TT4', icon: Users, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { id: 'pkl', label: 'Phó kỷ luật', placeholder: 'Ví dụ: PKL', icon: ShieldCheck, color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'admin', label: 'GVCN / Admin', placeholder: 'Nhập mã quản trị...', icon: Crown, color: 'bg-purple-50 text-purple-700 border-purple-200' },
] as const

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selectedHint, setSelectedHint] = useState<(typeof ROLE_HINTS)[number]['id']>('hs')
  const [loading, setLoading] = useState(false)

  const router = useRouter()
  const { showToast } = useToast()

  const activeHint = ROLE_HINTS.find((h) => h.id === selectedHint) || ROLE_HINTS[0]

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      showToast('Vui lòng nhập đầy đủ mã định danh và mật khẩu!', 'warning')
      return
    }

    setLoading(true)
    try {
      const data = await fetchJsonWithTimeout<{ user: SessionUser }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim().toUpperCase(),
          password,
        }),
      })

      const user = data.user
      showToast(`Chào mừng ${user.full_name} trở lại lớp ${TEN_LOP_CO_DINH}!`, 'success')

      if (user.role === 'admin') {
        router.push('/admin')
      } else if (user.role.startsWith('to_truong_')) {
        router.push('/to-truong')
      } else if (user.role === 'pho_ky_luat') {
        router.push('/pho-ky-luat')
      } else {
        router.push('/student')
      }
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Đăng nhập thất bại. Vui lòng thử lại!',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden">
      <div className="relative z-20 pt-1">
        <FairyLightsStrip count={12} />
      </div>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 relative z-10">
        <div className="max-w-md w-full card-study rounded-[2.5rem] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="btn-3d btn-3d-white flex items-center gap-1.5 text-slate-700 hover:text-purple-700 px-3.5 py-2 rounded-2xl text-xs font-extrabold cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Trang chủ</span>
            </button>
            <div className="flex items-center gap-1.5 text-purple-700 font-black text-xs sm:text-sm bg-purple-50 px-3.5 py-1.5 rounded-full border border-purple-100">
              <Award className="h-4 w-4 text-pink-500 animate-wiggle-fun" />
              <span>LỚP {TEN_LOP_CO_DINH}</span>
            </div>
          </div>

          <div className="text-center space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-gradient-flow text-3d-pop">
              Đăng Nhập Hệ Thống
            </h1>
            <p className="text-xs font-bold text-slate-500">
              Chọn vai trò của bạn rồi nhập tài khoản được cấp
            </p>
          </div>

          {/* Chọn nhanh vai trò trực quan */}
          <div className="grid grid-cols-2 gap-2">
            {ROLE_HINTS.map((role) => {
              const Icon = role.icon
              const active = selectedHint === role.id
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedHint(role.id)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? `${role.color} border-b-4 scale-[1.02] shadow-sm`
                      : 'bg-white/70 text-slate-500 border-slate-100 hover:bg-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{role.label}</span>
                </button>
              )
            })}
          </div>

          <form onSubmit={handleLogin} className="space-y-4" autoComplete="on">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-extrabold text-slate-700 pl-1"
              >
                Mã định danh / Tài khoản
              </label>
              <div className="relative flex items-center">
                <User className="absolute left-3.5 h-4 w-4 text-purple-400" />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={activeHint.placeholder}
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white border-2 border-purple-100 rounded-2xl focus:border-purple-400 focus:ring-4 focus:ring-purple-500/15 outline-none text-sm font-extrabold text-slate-800 uppercase transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-extrabold text-slate-700 pl-1"
              >
                Mật khẩu
              </label>
              <div className="relative flex items-center">
                <Lock className="absolute left-3.5 h-4 w-4 text-purple-400" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu của bạn..."
                  required
                  className="w-full pl-10 pr-11 py-3 bg-white border-2 border-purple-100 rounded-2xl focus:border-purple-400 focus:ring-4 focus:ring-purple-500/15 outline-none text-sm font-bold text-slate-800 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 p-1 text-slate-400 hover:text-purple-600 cursor-pointer"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-3d btn-3d-purple w-full text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Đang xác thực an toàn...' : 'Đăng nhập ngay'}</span>
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-400 pt-1">
            <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            <span>Phiên đăng nhập được bảo vệ bằng Cookie mã hóa trên máy chủ</span>
          </div>
        </div>
      </main>

      <div className="h-4" />
    </div>
  )
}
