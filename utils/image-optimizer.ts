'use client'

export interface OptimizedImageResult {
  blob: Blob
  mimeType: string
  extension: 'webp' | 'jpg'
  width: number
  height: number
  sizeBytes: number
}

function supportsWebpEncoding(): boolean {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    return canvas.toDataURL('image/webp').startsWith('data:image/webp')
  } catch {
    return false
  }
}

export async function compressImageToWebp(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<OptimizedImageResult> {
  const maxDimension = options?.maxDimension ?? 1200
  const quality = options?.quality ?? 0.78

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ thiết bị.'))
    reader.readAsDataURL(file)
  })

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'))
    image.src = dataUrl
  })

  let width = img.naturalWidth || img.width
  let height = img.naturalHeight || img.height
  if (width > height && width > maxDimension) {
    height = Math.round((height * maxDimension) / width)
    width = maxDimension
  } else if (height > maxDimension) {
    width = Math.round((width * maxDimension) / height)
    height = maxDimension
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const useWebp = supportsWebpEncoding()
  const mimeType = useWebp ? 'image/webp' : 'image/jpeg'
  const extension: 'webp' | 'jpg' = useWebp ? 'webp' : 'jpg'

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Lỗi nén ảnh sang định dạng WebP.'))),
      mimeType,
      quality
    )
  })

  return {
    blob,
    mimeType,
    extension,
    width: canvas.width,
    height: canvas.height,
    sizeBytes: blob.size,
  }
}

export async function createCompactFallbackDataUrl(file: File): Promise<string> {
  const compact = await compressImageToWebp(file, {
    maxDimension: 820,
    quality: 0.62,
  })
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Không thể tạo bản ảnh dự phòng.'))
    reader.readAsDataURL(compact.blob)
  })
}
