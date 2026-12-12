import Taro from '@tarojs/taro'

import { AuthSession, clearAuthSession, getAuthSession } from './session'
import { parseApiJson } from './json'
import { getErrorDetail } from './avatar'

export const API_BASE_URL = 'https://www.zfxbaoxian.com/prod-api/wxmini'

export type ApiResponse<T> = { code?: number; msg?: string; data?: T }
export type DictItem = { dictLabel: string; dictValue: string; status?: string }

export class ApiError extends Error {
  constructor(message: string, public code?: number, public statusCode?: number) {
    super(message)
    this.name = 'ApiError'
  }
}

export class LoginRequiredError extends ApiError {
  constructor(message: string, code?: number, statusCode?: number) {
    super(message, code, statusCode)
    this.name = 'LoginRequiredError'
  }
}

function authHeader(session: AuthSession): Record<string, string> {
  const token = session.headerName.toLowerCase() === 'wx-authorization' && !/^Bearer\s/i.test(session.token)
    ? `Bearer ${session.token}`
    : session.token
  return { [session.headerName]: token }
}

function requireLoginOnRejection(body: unknown, statusCode: number, requestSession: AuthSession | null): void {
  const payload = body && typeof body === 'object' && !Array.isArray(body) ? body as ApiResponse<unknown> : undefined
  const { code, msg } = payload ?? {}
  // 兼容后端旧约定：只有明确的未登录文案才将业务 500 识别为鉴权失败。
  const legacyLoginRejection = code === 500 && typeof msg === 'string' && msg.trim() === '请先登录'
  if (statusCode !== 401 && statusCode !== 403 && code !== 401 && code !== 403 && !legacyLoginRejection) return
  const currentSession = getAuthSession()
  if (requestSession && currentSession?.token === requestSession.token && currentSession.userId === requestSession.userId) clearAuthSession()
  throw new LoginRequiredError('请先登录或重新登录', code, statusCode)
}

export function unwrapResponse<T>(body: ApiResponse<T> | string, statusCode: number, session = getAuthSession()): T {
  requireLoginOnRejection(body, statusCode, session)
  if (body == null || (typeof body !== 'string' && (typeof body !== 'object' || Array.isArray(body)))) {
    throw new ApiError('服务返回内容异常', undefined, statusCode)
  }
  if (statusCode < 200 || statusCode >= 300) {
    throw new ApiError(typeof body === 'string' ? body : body.msg || `服务请求失败（${statusCode}）`, typeof body === 'string' ? undefined : body.code, statusCode)
  }
  if (typeof body === 'string') throw new Error(body || '服务返回内容异常')
  if (body.code !== undefined && body.code !== 200) throw new ApiError(body.msg || '服务请求失败', body.code, statusCode)
  return body.data as T
}

/** raw preserves the documented bare array / table and business-validation envelopes. */
export async function apiRequest<T>(path: string, method: 'GET' | 'POST' | 'PUT', data?: object, shape: 'data' | 'raw' | 'validation' = 'data'): Promise<T> {
  const session = getAuthSession()
  const response = await Taro.request<string>({
    url: `${API_BASE_URL}${path}`,
    method,
    data,
    dataType: 'text',
    responseType: 'text',
    // 支付前校验不设置应用层超时，交由微信原生网络层处理。
    ...(path.split('?')[0] === '/pay/validBeforePay' ? {} : { timeout: 60000 }),
    header: {
      'Content-Type': 'application/json',
      ...(session ? authHeader(session) : {})
    }
  })
  let body: ApiResponse<T> | string = response.data
  if (typeof body === 'string') {
    try {
      body = parseApiJson(body) as ApiResponse<T>
    } catch {
      // 非 JSON 错误响应仍交由统一响应处理显示。
    }
  }
  if (shape !== 'data') {
    requireLoginOnRejection(body, response.statusCode, session)
    if (response.statusCode < 200 || response.statusCode >= 300) return unwrapResponse(body, response.statusCode, session)
    if (!body || typeof body !== 'object') throw new ApiError('服务返回内容异常')
    if (shape === 'raw' && !Array.isArray(body) && body.code !== undefined && body.code !== 200) throw new ApiError(body.msg || '服务请求失败', body.code, response.statusCode)
    return body as T
  }
  return unwrapResponse(body, response.statusCode, session)
}

export async function fetchDictionary(type: string): Promise<DictItem[]> {
  const rows = await apiRequest<DictItem[]>(`/common/dict/data/type/${encodeURIComponent(type)}`, 'GET')
  if (!Array.isArray(rows) || rows.some(row => typeof row?.dictLabel !== 'string' || typeof row.dictValue !== 'string')) throw new Error('字典返回格式异常，请重试')
  return rows.filter(row => row.status !== '1')
}

export async function apiUpload<T>(path: string, filePath: string): Promise<T> {
  const session = getAuthSession()
  if (!session) throw new Error('请先登录')
  const response = await Taro.uploadFile({
    url: `${API_BASE_URL}${path}`,
    filePath,
    name: 'file',
    timeout: 60000,
    header: authHeader(session)
  }).catch((error: unknown) => {
    const detail = getErrorDetail(error)
    const hint = /domain|url not in/i.test(detail) ? '请检查 uploadFile 合法域名配置。'
      : /ssl|tls|certificate|cert /i.test(detail) ? '请检查 HTTPS 证书及证书链。'
        : /timeout|timed out/i.test(detail) ? '上传超时，请检查网络或稍后重试。'
          : '请检查网络连接，或稍后重试。'
    throw new ApiError(`上传请求失败，${hint}\n${detail}`)
  })
  let body: ApiResponse<T> | string = response.data
  try {
    body = parseApiJson(response.data) as ApiResponse<T>
  } catch {
    // 保留 HTTP 状态；不把网关 HTML 错误页直接展示给用户。
  }
  requireLoginOnRejection(body, response.statusCode, session)
  const payload = body && typeof body === 'object' && !Array.isArray(body) ? body : undefined
  const code = typeof payload?.code === 'number' ? payload.code : undefined
  const message = typeof payload?.msg === 'string' ? payload.msg.slice(0, 500) : ''
  if (response.statusCode < 200 || response.statusCode >= 300 || (code !== undefined && code !== 200)) {
    const status = `HTTP ${response.statusCode}${code !== undefined ? `，业务码 ${code}` : ''}`
    const detail = message || (response.data.trim() ? '服务返回了无法识别的错误内容' : '服务器响应内容为空')
    throw new ApiError(`头像上传失败（${status}）\n${detail}`, code, response.statusCode)
  }
  if (!payload) {
    throw new ApiError(`上传服务返回内容异常（HTTP ${response.statusCode}，${response.data.trim() ? '非预期响应格式' : '响应内容为空'}）`, undefined, response.statusCode)
  }
  return unwrapResponse(payload, response.statusCode, session)
}
