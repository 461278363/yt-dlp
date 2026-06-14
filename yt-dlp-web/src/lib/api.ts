import type {
  DownloadEventDto,
  HistoryResponseDto,
  ParseResponseDto,
  SettingsDto,
  StartDownloadRequestDto,
  StartDownloadResponseDto,
  TaskItemDto,
} from '@/lib/dto'

function resolveApiBase(): string {
  const explicitBase = import.meta.env.VITE_API_BASE?.trim()
  if (explicitBase) {
    return explicitBase.replace(/\/$/, '')
  }

  if (typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location
    const isLocalHost = hostname === 'localhost'
      || hostname === '127.0.0.1'
      || hostname === '::1'
      || hostname === '[::1]'
    if (protocol === 'file:') {
      return 'http://127.0.0.1:8000/api/v1'
    }
    if (isLocalHost && port && port !== '8000') {
      return `${protocol}//${hostname}:8000/api/v1`
    }
  }

  return '/api/v1'
}

const API_BASE = resolveApiBase()

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: '请求失败' }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, init)
    return handleResponse(res)
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('无法连接到本地服务，请确认后端已启动')
    }
    throw error
  }
}

export const api = {
  async parseUrl(url: string): Promise<ParseResponseDto> {
    return request<ParseResponseDto>('/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
  },

  async startDownload(params: StartDownloadRequestDto): Promise<StartDownloadResponseDto> {
    return request<StartDownloadResponseDto>('/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
  },

  subscribeProgress(taskId: string, callbacks: {
    onEvent: (data: DownloadEventDto) => void
    onConnectionError: (error: string) => void
  }) {
    let closed = false
    const es = new EventSource(`${API_BASE}/progress/${taskId}`)
    es.onmessage = (event) => {
      const data = JSON.parse(event.data) as DownloadEventDto
      callbacks.onEvent(data)
      if (data.type === 'completed' || data.type === 'error' || data.type === 'cancelled') {
        closed = true
        es.close()
      }
    }
    es.onerror = () => {
      if (closed) return
      closed = true
      callbacks.onConnectionError('连接断开')
      es.close()
    }
    return () => {
      closed = true
      es.close()
    }
  },

  async cancelDownload(taskId: string) {
    return request(`/cancel/${taskId}`, { method: 'POST' })
  },

  async getHistory(params?: { limit?: number; offset?: number }): Promise<HistoryResponseDto> {
    const query = new URLSearchParams()
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.offset) query.set('offset', String(params.offset))
    return request<HistoryResponseDto>(`/history?${query}`)
  },

  async deleteHistory(recordId: number): Promise<void> {
    return request<void>(`/history/${recordId}`, { method: 'DELETE' })
  },

  async clearHistory(): Promise<void> {
    return request<void>('/history', { method: 'DELETE' })
  },

  async getConfig(): Promise<SettingsDto> {
    return request<SettingsDto>('/config', { cache: 'no-store' })
  },

  async saveConfig(config: SettingsDto): Promise<SettingsDto> {
    return request<SettingsDto>('/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    })
  },

  async listTasks(): Promise<{ tasks: TaskItemDto[] }> {
    return request<{ tasks: TaskItemDto[] }>('/tasks')
  },
}
