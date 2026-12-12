import type { Metadata, Viewport } from 'next'
import { Nunito } from 'next/font/google'
import { ToastProvider } from '@/components/ToastProvider'
import './globals.css'

const nunito = Nunito({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '700', '800', '900'],
  display: 'swap',
  variable: '--font-nunito',
})

export const metadata: Metadata = {
  title: 'Thi Đua Lớp 8A9 — GVCN Trần Văn Liệu',
  description:
    'Hệ thống quản lý nề nếp, chấm điểm thi đua theo tuần & đợt, xếp hạng tổ và sổ kỷ luật minh bạch, sinh động dành cho Lớp 8A9 (Năm học 2026 - 2027).',
  applicationName: 'Thi Đua Lớp 8A9',
  keywords: ['thi đua', 'lớp 8A9', 'nề nếp', 'chấm điểm tổ', 'học tập'],
}

export const viewport: Viewport = {
  themeColor: '#a855f7',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="vi" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-study-dots text-slate-800 selection:bg-pink-200 selection:text-purple-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
