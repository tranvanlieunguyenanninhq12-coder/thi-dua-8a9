'use client'

import { Trophy, Users, Sparkles, TrendingUp, Crown } from 'lucide-react'
import type { WeekAnalytics } from '@/utils/evaluation'

interface QuickStatsBarProps {
  analytics: WeekAnalytics
  weekLabel?: string
  showRanking?: boolean
}

export function QuickStatsBar({
  analytics,
  weekLabel,
  showRanking = true,
}: QuickStatsBarProps) {
  const { totalStudents, classAvg, counts, teamRanking, leadingTeam } = analytics
  const safeTotal = Math.max(1, totalStudents)
  const pctT = Math.round((counts.T / safeTotal) * 100)
  const pctK = Math.round((counts.K / safeTotal) * 100)
  const pctTB = Math.round((counts.TB / safeTotal) * 100)
  const pctY = Math.max(0, 100 - pctT - pctK - pctTB)

  return (
    <div className="space-y-4">
      {/* 4 thẻ thống kê nhanh */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-study rounded-3xl p-4 flex items-center gap-3.5 hover:-translate-y-0.5 transition-transform">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-500 text-white shadow-md shadow-purple-200">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Sĩ số lớp
            </p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 leading-tight">
              {totalStudents} <span className="text-xs font-bold text-slate-400">HS</span>
            </p>
          </div>
        </div>

        <div className="card-study rounded-3xl p-4 flex items-center gap-3.5 hover:-translate-y-0.5 transition-transform">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-500 text-white shadow-md shadow-sky-200">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Điểm TB {weekLabel ? 'tuần' : 'lớp'}
            </p>
            <p className="text-xl sm:text-2xl font-black text-indigo-700 leading-tight">
              {classAvg} <span className="text-xs font-bold text-slate-400">đ</span>
            </p>
          </div>
        </div>

        <div className="card-study rounded-3xl p-4 flex items-center gap-3.5 hover:-translate-y-0.5 transition-transform">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200">
            <Sparkles className="h-5 w-5 animate-wiggle-fun" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Đạt loại Tốt
            </p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 leading-tight">
              {counts.T}{' '}
              <span className="text-xs font-extrabold text-emerald-500">({pctT}%)</span>
            </p>
          </div>
        </div>

        <div className="card-study rounded-3xl p-4 flex items-center gap-3.5 hover:-translate-y-0.5 transition-transform relative overflow-hidden">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-200">
            <Trophy className="h-5 w-5 animate-float-gentle" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <span>Dẫn đầu</span>
              <span className="fairy-dot inline-block w-2 h-2 rounded-full bg-amber-400 text-amber-400" />
            </p>
            <p className="text-xl sm:text-2xl font-black text-amber-600 leading-tight">
              {leadingTeam ? `Tổ ${leadingTeam}` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Thanh tiến độ phân bổ xếp loại & Xếp hạng 4 tổ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        <div
          className={`card-study rounded-3xl p-4 sm:p-5 space-y-3 ${
            showRanking ? 'lg:col-span-6' : 'lg:col-span-12'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
            <span>Tỷ lệ xếp loại {weekLabel ? `(${weekLabel})` : ''}</span>
            <span className="text-emerald-600">{pctT}% Tốt</span>
          </div>
          <div className="w-full h-4 bg-purple-100/70 rounded-full overflow-hidden flex p-0.5 gap-0.5">
            {counts.T > 0 && (
              <div
                style={{ width: `${pctT}%` }}
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                title={`Tốt: ${counts.T}`}
              />
            )}
            {counts.K > 0 && (
              <div
                style={{ width: `${pctK}%` }}
                className="h-full bg-gradient-to-r from-sky-400 to-blue-500 rounded-full transition-all duration-500"
                title={`Khá: ${counts.K}`}
              />
            )}
            {counts.TB > 0 && (
              <div
                style={{ width: `${pctTB}%` }}
                className="h-full bg-gradient-to-r from-amber-400 to-orange-400 rounded-full transition-all duration-500"
                title={`Trung bình: ${counts.TB}`}
              />
            )}
            {counts.Y > 0 && (
              <div
                style={{ width: `${pctY}%` }}
                className="h-full bg-gradient-to-r from-rose-400 to-red-500 rounded-full transition-all duration-500"
                title={`Yếu: ${counts.Y}`}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-extrabold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
              Tốt: {counts.T}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">
              Khá: {counts.K}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
              TB: {counts.TB}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">
              Yếu: {counts.Y}
            </span>
          </div>
        </div>

        {showRanking && (
          <div className="card-study rounded-3xl p-4 sm:p-5 lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
              <span className="flex items-center gap-1.5">
                <Crown className="h-4 w-4 text-amber-500" />
                Bảng Xếp Hạng Thi Đua 4 Tổ
              </span>
              <span className="text-[11px] text-purple-500">Điểm TB</span>
            </div>
            {teamRanking.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {teamRanking.map((team, idx) => (
                  <div
                    key={team.teamNumber}
                    className={`rounded-2xl p-2.5 text-center border-2 transition-transform hover:-translate-y-0.5 ${
                      idx === 0
                        ? 'bg-gradient-to-b from-amber-50 to-yellow-50 border-amber-300 shadow-sm'
                        : 'bg-white/90 border-purple-100'
                    }`}
                  >
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      {idx === 0 ? '🏆 Hạng 1' : `Hạng ${idx + 1}`}
                    </div>
                    <div className="text-sm font-black text-purple-800">
                      Tổ {team.teamNumber}
                    </div>
                    <div className="text-base font-black text-indigo-600 leading-tight">
                      {team.avgScore}đ
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs font-bold text-slate-400 py-3 text-center">
                Chưa có dữ liệu học sinh để xếp hạng tổ.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
