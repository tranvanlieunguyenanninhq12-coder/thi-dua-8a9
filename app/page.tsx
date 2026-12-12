'use client'

import { useRouter } from 'next/navigation'
import {
  Award,
  LogIn,
  Sparkles,
  CheckCircle2,
  Heart,
  Star,
  Trophy,
  Rocket,
  ShieldCheck,
  BarChart3,
} from 'lucide-react'
import { FairyLightsStrip } from '@/components/FairyLightsStrip'
import { NAM_HOC, TEN_GVCN, TEN_LOP_CO_DINH } from '@/utils/constants'

export default function HomePage() {
  const router = useRouter()

  const handleEnterClass = () => {
    localStorage.setItem('selectedClass', TEN_LOP_CO_DINH)
    router.push('/login')
  }

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden">
      {/* Bóng mờ pastel lơ lửng sống động */}
      <div className="absolute top-[-10%] left-[-8%] w-80 h-80 bg-purple-300/30 rounded-full mix-blend-multiply filter blur-3xl animate-blob pointer-events-none" />
      <div className="absolute top-[15%] right-[-8%] w-80 h-80 bg-pink-300/30 rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-2000 pointer-events-none" />
      <div className="absolute bottom-[-15%] left-[22%] w-80 h-80 bg-sky-300/25 rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-4000 pointer-events-none" />

      {/* Dải đèn nháy pastel lễ hội trên đỉnh */}
      <div className="relative z-20 pt-1">
        <FairyLightsStrip count={14} />
      </div>

      {/* Header gọn gàng */}
      <header className="max-w-5xl mx-auto w-full flex justify-between items-center px-4 sm:px-6 py-2.5 relative z-10">
        <div className="flex items-center gap-2.5 bg-white/85 backdrop-blur-xl px-4 py-2 rounded-full shadow-sm border-2 border-purple-100">
          <div className="bg-gradient-to-tr from-purple-500 to-pink-500 text-white p-1.5 rounded-full shadow-md animate-wiggle-fun">
            <Award className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <span className="font-black text-gradient-flow tracking-wide text-xs sm:text-sm">
            THI ĐUA TÍCH CỰC
          </span>
        </div>

        <button
          type="button"
          onClick={() => router.push('/login')}
          className="btn-3d btn-3d-white flex items-center gap-2 text-purple-700 px-4 sm:px-5 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm cursor-pointer"
        >
          <LogIn className="h-4 w-4" />
          <span>Đăng nhập</span>
        </button>
      </header>

      {/* Main Hero — Gọn gàng nhìn thấy trọn vẹn trong 1 màn hình */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 sm:px-6 py-4 relative z-10">
        <div className="max-w-3xl w-full card-study rounded-[2.5rem] p-6 sm:p-10 md:p-12 text-center space-y-5 relative overflow-hidden">
          {/* Biểu tượng chạy sống động các góc */}
          <Star className="absolute top-6 left-6 h-7 w-7 text-amber-400 fill-amber-300/70 animate-float-gentle pointer-events-none" />
          <Trophy className="absolute top-7 right-7 h-7 w-7 text-pink-400 animate-float-reverse pointer-events-none" />
          <Rocket className="hidden sm:block absolute bottom-8 left-8 h-7 w-7 text-sky-400 animate-float-reverse pointer-events-none" />
          <Heart className="hidden sm:block absolute bottom-8 right-8 h-7 w-7 text-rose-400 fill-rose-300/60 animate-float-gentle pointer-events-none" />

          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-100 via-pink-100 to-amber-100 text-purple-800 px-5 py-1.5 rounded-full text-xs font-black shadow-sm border border-white">
            <Sparkles className="h-4 w-4 text-pink-500 animate-wiggle-fun" />
            <span>NĂM HỌC {NAM_HOC}</span>
            <span className="fairy-dot inline-block w-2 h-2 rounded-full bg-emerald-400 text-emerald-400" />
          </div>

          <div className="space-y-2 relative z-10">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-slate-800 tracking-tight leading-[1.12] text-3d-pop">
              QUẢN LÝ THI ĐUA
              <span className="block text-gradient-flow mt-1">
                LỚP {TEN_LOP_CO_DINH}
              </span>
            </h1>
            <p className="inline-flex items-center gap-1.5 text-sm sm:text-lg font-black text-pink-600 bg-pink-50/90 px-4 py-1 rounded-full border border-pink-100">
              <span>GVCN: {TEN_GVCN}</span>
            </p>
          </div>

          <p className="text-slate-600 text-xs sm:text-sm md:text-base max-w-xl mx-auto font-bold leading-relaxed">
            Theo dõi nề nếp, chấm điểm thi đua chéo các tổ, xem ảnh minh chứng và tổng hợp xếp loại hạnh kiểm tuần & đợt minh bạch, nhanh chóng!
          </p>

          {/* 3 điểm nổi bật nhỏ gọn */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-xl mx-auto pt-1">
            <div className="bg-purple-50/80 border border-purple-100 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center gap-1">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-700">
                Xếp hạng 4 Tổ
              </span>
            </div>
            <div className="bg-pink-50/80 border border-pink-100 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center gap-1">
              <BarChart3 className="h-5 w-5 text-pink-500" />
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-700">
                Thống kê Tuần & Đợt
              </span>
            </div>
            <div className="bg-emerald-50/80 border border-emerald-100 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center gap-1">
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-700">
                Minh bạch & Bảo mật
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-col items-center justify-center max-w-xs mx-auto relative z-10">
            <button
              type="button"
              onClick={handleEnterClass}
              className="btn-3d btn-3d-purple w-full text-white font-black px-8 py-4 rounded-2xl cursor-pointer flex items-center justify-center gap-2.5 text-base sm:text-lg"
            >
              <CheckCircle2 className="h-6 w-6" />
              <span>Vào Không Gian Lớp</span>
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-slate-500 py-3 font-bold relative z-10">
        © 2026 Lớp {TEN_LOP_CO_DINH} — GVCN {TEN_GVCN}. Thiết kế với{' '}
        <Heart className="h-3.5 w-3.5 inline text-pink-500 fill-pink-400 mx-0.5" /> cho học tập tích cực.
      </footer>
    </div>
  )
}
