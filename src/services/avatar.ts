import Taro from '@tarojs/taro'

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export function getErrorDetail(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'errMsg' in error && typeof error.errMsg === 'string') return error.errMsg
  return '未知错误，请重试'
}

export type SelectedAvatar = { path: string; size: number }

/** 由微信在选图时压缩，使用同一次返回的文件路径与大小。 */
export async function chooseCompressedAvatar(sourceType: 'camera' | 'album'): Promise<SelectedAvatar | null> {
  const result = await Taro.chooseMedia({
    count: 1,
    mediaType: ['image'],
    sourceType: [sourceType],
    sizeType: ['compressed']
  })
  const file = result.tempFiles[0]
  if (!file?.tempFilePath) return null
  const selected = { path: file.tempFilePath, size: file.size }
  validateAvatar(selected)
  return selected
}

export function validateAvatar(file: SelectedAvatar): void {
  if (!file.path || !Number.isFinite(file.size) || file.size <= 0) {
    throw new Error('无法读取图片，请重新选择。')
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error(`压缩后图片超过 2 MB（当前 ${(file.size / 1024 / 1024).toFixed(2)} MB），请选择更小的图片。`)
  }
}
