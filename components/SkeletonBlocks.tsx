'use client'

import { RefreshCw, WifiOff } from 'lucide-react'

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="card-study rounded-3xl p-4 space-y-2.5"
        >
          <div className="h-3.5 w-20 rounded-full skeleton-shimmer" />
          <div className="h-7 w-16 rounded-xl skeleton-shimmer" />
          <div className="h-2.5 w-28 rounded-full skeleton-shimmer" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card-study rounded-[2rem] p-4 sm:p-6 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="h-5 w-44 rounded-full skeleton-shimmer" />
        <div className="h-8 w-28 rounded-full skeleton-shimmer" />
      </div>
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-2xl bg-purple-50/40"
          >
            <div className="col-span-1 h-4 rounded-full skeleton-shimmer" />
            <div className="col-span-5 h-4 rounded-full skeleton-shimmer" />
            <div className="col-span-2 h-4 rounded-full skeleton-shimmer" />
            <div className="col-span-2 h-4 rounded-full skeleton-shimmer" />
            <div className="col-span-2 h-6 rounded-full skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function GallerySkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-white/80 p-3 rounded-3xl border border-purple-100 space-y-3">
          <div className="w-full h-32 rounded-2xl skeleton-shimmer" />
          <div className="h-5 w-20 mx-auto rounded-full skeleton-shimmer" />
          <div className="h-8 w-full rounded-xl skeleton-shimmer" />
        </div>
      ))}
    </div>
  )
}

export function ErrorRetryCard({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="card-study rounded-[2rem] p-6 sm:p-8 text-center space-y-4 border-rose-200">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center">
        <WifiOff className="h-7 w-7" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-black text-slate-800">
          Chưa tải được dữ liệu
        </h3>
        <p className="text-xs sm:text-sm font-semibold text-slate-500 max-w-md mx-auto">
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="btn-3d btn-3d-purple inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-white text-xs sm:text-sm font-extrabold cursor-pointer"
      >
        <RefreshCw className="h-4 w-4" />
        <span>Thử tải lại ngay</span>
      </button>
    </div>
  )
}
