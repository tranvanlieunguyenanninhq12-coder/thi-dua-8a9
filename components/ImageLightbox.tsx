'use client'

import { useState, useEffect } from 'react'
import { ZoomIn, ZoomOut, RotateCw, X } from 'lucide-react'

interface ImageLightboxProps {
  src: string | null
  alt?: string
  onClose: () => void
}

function ImageLightboxInner({
  src,
  alt = 'Xem ảnh minh chứng',
  onClose,
}: {
  src: string
  alt?: string
  onClose: () => void
}) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 bg-slate-950/85 z-[95] flex flex-col items-center justify-center p-4 backdrop-blur-xl"
      onClick={onClose}
    >
      <div
        className="absolute top-4 right-4 sm:top-6 sm:right-6 flex flex-wrap justify-end gap-2 bg-white/15 p-2 rounded-3xl sm:rounded-full backdrop-blur-2xl border border-white/25 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
          className="hover:bg-white/25 text-white px-3.5 py-2 rounded-full text-xs font-extrabold cursor-pointer transition flex items-center gap-1"
        >
          <ZoomIn className="h-4 w-4" />
          <span className="hidden sm:inline">Phóng to</span>
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.25).toFixed(2)))}
          className="hover:bg-white/25 text-white px-3.5 py-2 rounded-full text-xs font-extrabold cursor-pointer transition flex items-center gap-1"
        >
          <ZoomOut className="h-4 w-4" />
          <span className="hidden sm:inline">Thu nhỏ</span>
        </button>
        <button
          type="button"
          onClick={() => setRotation((r) => (r + 90) % 360)}
          className="hover:bg-white/25 text-white px-3.5 py-2 rounded-full text-xs font-extrabold cursor-pointer transition flex items-center gap-1"
        >
          <RotateCw className="h-4 w-4" />
          <span className="hidden sm:inline">Xoay 90°</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="bg-rose-500 hover:bg-rose-600 text-white px-4 sm:px-5 py-2 rounded-full text-xs font-black cursor-pointer transition shadow-lg flex items-center gap-1"
        >
          <X className="h-4 w-4" />
          <span>Đóng</span>
        </button>
      </div>

      <div
        className="overflow-auto max-w-full max-h-[82vh] flex items-center justify-center p-2 mt-16"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
          className="max-h-[74vh] object-contain rounded-[1.75rem] shadow-2xl ring-4 ring-white/25"
        />
      </div>
    </div>
  )
}

export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  if (!src) return null
  return <ImageLightboxInner key={src} src={src} alt={alt} onClose={onClose} />
}
