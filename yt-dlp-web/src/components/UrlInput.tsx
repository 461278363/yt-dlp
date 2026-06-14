import { Command, Link2, Loader2, Search, ShieldCheck, X } from 'lucide-react'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { mapParseResponse } from '@/lib/mappers'
import { useDownloadStore } from '@/store/downloadStore'
import { api } from '@/lib/api'

const PENDING_PARSE_KEY = 'yt-dlp-web:pending-parse'

function savePendingParseState(payload: { currentUrl: string; inputUrl: string; isParsing: boolean } | null) {
  if (typeof window === 'undefined') return
  try {
    if (payload) {
      window.sessionStorage.setItem(PENDING_PARSE_KEY, JSON.stringify(payload))
    } else {
      window.sessionStorage.removeItem(PENDING_PARSE_KEY)
    }
  } catch {
    // Ignore storage failures and keep the in-memory flow working.
  }
}

export default function UrlInput() {
  const navigate = useNavigate()
  const {
    inputUrl,
    setInputUrl,
    setCurrentUrl,
    setVideoInfo,
    clearParsedMedia,
    setParsing,
    setParseError,
    isParsing,
    parseError,
  } = useDownloadStore()

  const handleSelectAll = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
      e.preventDefault()
      e.currentTarget.select()
    }
  }, [])

  const handleClear = useCallback(() => {
    setInputUrl('')
  }, [setInputUrl])

  const handleSearch = useCallback(async () => {
    if (!inputUrl.trim()) return
    const urlMatch = inputUrl.trim().match(/https?:\/\/[^\s]+/)
    const url = urlMatch ? urlMatch[0] : inputUrl.trim()
    setCurrentUrl(url)
    clearParsedMedia()
    setParsing(true)
    setParseError(null)
    savePendingParseState({ currentUrl: url, inputUrl: url, isParsing: true })
    navigate('/download')
    try {
      const result = await api.parseUrl(url)
      const parsed = mapParseResponse(result)
      setVideoInfo(parsed.info, parsed.videoFormats, parsed.audioFormats)
    } catch (err) {
      setParseError(err instanceof Error ? err.message : '解析失败')
    } finally {
      setParsing(false)
      savePendingParseState(null)
    }
  }, [clearParsedMedia, inputUrl, navigate, setCurrentUrl, setParseError, setParsing, setVideoInfo])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    handleSelectAll(e)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSearch()
    }
  }, [handleSearch, handleSelectAll])

  return (
    <div className="panel-soft space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="section-label">Quick Parse</p>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            粘贴链接后直接进入格式选择页面，保留最短操作路径。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="info-pill">
            <Command size={13} />
            Enter 提交
          </span>
          <span className="info-pill">
            <ShieldCheck size={13} />
            本地保存
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
        <div className="input-shell">
          <Link2 size={18} className="shrink-0 text-[var(--text-tertiary)]" />
          <input
            type="text"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="请输入 YouTube、Bilibili 或其他支持站点的视频链接"
            className={cn(
              'min-w-0 flex-1 bg-transparent text-sm outline-none',
              'placeholder:text-[var(--text-tertiary)] text-[var(--text-primary)]'
            )}
          />
          {inputUrl && (
            <button
              onClick={handleClear}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors duration-150 hover:bg-black/5 hover:text-[var(--text-secondary)] dark:hover:bg-white/5"
              title="清除"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          onClick={handleSearch}
          disabled={!inputUrl.trim() || isParsing}
          className="btn-primary h-14 whitespace-nowrap"
        >
          {isParsing ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              解析中...
            </>
          ) : (
            <>
              <Search size={18} />
              开始解析
            </>
          )}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-[var(--text-tertiary)]">
        <span className="info-pill !text-[11px]">支持粘贴长文本，会自动提取链接</span>
        <span className="info-pill !text-[11px]">解析成功后直接进入格式工作台</span>
      </div>

      {isParsing && (
        <div className="surface-block rounded-[20px] px-4 py-3 text-sm text-[var(--text-secondary)]">
          正在读取视频信息，请稍候片刻…
        </div>
      )}

      {parseError && (
        <div className="rounded-[20px] border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          {parseError}
        </div>
      )}
    </div>
  )
}
