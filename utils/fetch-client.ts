'use client'

export interface FetchJsonOptions extends RequestInit {
  timeoutMs?: number
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  options?: FetchJsonOptions
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 12000
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      credentials: 'same-origin',
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const msg =
        (data && typeof data === 'object' && 'error' in data && String(data.error)) ||
        `Yêu cầu thất bại (mã ${res.status})`
      throw new Error(msg)
    }
    return data as T
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Kết nối quá thời gian chờ (12 giây). Vui lòng bấm Thử lại!')
    }
    if (err instanceof Error) throw err
    throw new Error('Không thể kết nối đến máy chủ.')
  } finally {
    clearTimeout(timer)
  }
}
