'use client'

import { useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  requireText?: string
  requireTextPlaceholder?: string
  loading?: boolean
  onConfirm: (typedValue?: string) => void
  onCancel: () => void
}

function ConfirmModalContent({
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  danger = true,
  requireText,
  requireTextPlaceholder,
  loading = false,
  onConfirm,
  onCancel,
}: Omit<ConfirmModalProps, 'open'>) {
  const [typed, setTyped] = useState('')
  const disabled = loading || (Boolean(requireText) && typed.trim() !== requireText)

  return (
    <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
      <div className="animate-pop-in bg-white rounded-[2rem] border-2 border-purple-100 shadow-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-2xl ${
                danger ? 'bg-rose-100 text-rose-600' : 'bg-purple-100 text-purple-600'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-black text-slate-800">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm font-semibold text-slate-600 leading-relaxed whitespace-pre-line">
          {description}
        </p>

        {requireText && (
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-rose-600">
              Gõ chính xác chữ{' '}
              <span className="px-1.5 py-0.5 bg-rose-100 rounded-md">{requireText}</span> để tiếp
              tục:
            </label>
            <input
              type="text"
              autoComplete="off"
              name="confirm_action_text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTextPlaceholder || `Nhập ${requireText}...`}
              className="w-full px-4 py-2.5 bg-rose-50/50 border-2 border-rose-200 rounded-2xl text-sm font-extrabold text-slate-800 outline-none focus:border-rose-400"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="btn-3d btn-3d-white px-5 py-2.5 rounded-2xl text-xs font-extrabold text-slate-700 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirm(typed.trim())}
            className={`btn-3d ${
              danger ? 'btn-3d-rose' : 'btn-3d-purple'
            } px-5 py-2.5 rounded-2xl text-xs font-extrabold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {loading ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ConfirmModal(props: ConfirmModalProps) {
  if (!props.open) return null
  const { open: _open, ...rest } = props
  void _open
  return <ConfirmModalContent key={props.title} {...rest} />
}
