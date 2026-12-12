'use client'

import React, { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  type: ToastType
  message: string
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000)
      setToasts((prev) => [...prev.slice(-3), { id, type, message }])
      setTimeout(() => removeToast(id), 4200)
    },
    [removeToast]
  )

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => {
          const styleMap: Record<ToastType, { box: string; icon: React.ReactNode }> = {
            success: {
              box: 'bg-emerald-50 border-emerald-300 text-emerald-900',
              icon: <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />,
            },
            error: {
              box: 'bg-rose-50 border-rose-300 text-rose-900',
              icon: <XCircle className="h-5 w-5 text-rose-500 shrink-0" />,
            },
            warning: {
              box: 'bg-amber-50 border-amber-300 text-amber-900',
              icon: <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />,
            },
            info: {
              box: 'bg-purple-50 border-purple-300 text-purple-900',
              icon: <Info className="h-5 w-5 text-purple-500 shrink-0" />,
            },
          }
          const st = styleMap[toast.type]
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto animate-pop-in flex items-start gap-2.5 px-4 py-3 rounded-2xl border-2 border-b-4 shadow-xl text-xs sm:text-sm font-bold ${st.box}`}
            >
              {st.icon}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="opacity-60 hover:opacity-100 p-0.5 cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
