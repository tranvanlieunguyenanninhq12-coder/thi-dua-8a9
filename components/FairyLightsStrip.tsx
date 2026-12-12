'use client'

const LIGHT_COLORS = [
  'text-pink-400 bg-pink-400',
  'text-amber-400 bg-amber-400',
  'text-emerald-400 bg-emerald-400',
  'text-sky-400 bg-sky-400',
  'text-purple-400 bg-purple-400',
  'text-rose-400 bg-rose-400',
]

export function FairyLightsStrip({ count = 12 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="w-full flex items-center justify-around px-4 py-1 pointer-events-none overflow-hidden select-none"
    >
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          style={{ animationDelay: `${(i % 6) * 0.28}s` }}
          className={`fairy-dot inline-block w-2 h-2 rounded-full ${
            LIGHT_COLORS[i % LIGHT_COLORS.length]
          }`}
        />
      ))}
    </div>
  )
}
