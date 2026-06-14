import { Clock3, Layers3, ShieldCheck } from 'lucide-react'
import { useEffect } from 'react'
import UrlInput from '@/components/UrlInput'
import HistoryList from '@/components/HistoryList'
import { api } from '@/lib/api'
import { mapHistoryRecords } from '@/lib/mappers'
import { useDownloadStore } from '@/store/downloadStore'
import type { AppSettings } from '@/types'

const studioFacts = [
  {
    label: '默认输出目录',
    value: 'path',
  },
  {
    label: '配置状态',
    value: 'status',
  },
  {
    label: '最大并发',
    value: 'concurrency',
  },
  {
    label: '运行模式',
    value: 'mode',
  },
] as const

export default function Home() {
  const {
    history,
    settings,
    settingsError,
    settingsLoading,
    setHistory,
    setHistoryLoading,
    setHistoryError,
  } = useDownloadStore()

  useEffect(() => {
    let active = true
    setHistoryLoading(true)
    setHistoryError(null)
    api.getHistory()
      .then((data) => {
        if (!active) return
        setHistory(mapHistoryRecords(data.records))
      })
      .catch((err) => {
        if (!active) return
        setHistoryError(err instanceof Error ? err.message : '获取历史失败')
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })

    return () => {
      active = false
    }
  }, [setHistory, setHistoryLoading, setHistoryError])

  return (
    <div className="page-shell space-y-6 sm:space-y-8">
      <section className="hero-panel">
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-stretch">
            <div className="panel-soft h-full space-y-5">
              <div className="space-y-5">
                <span className="page-kicker">Personal Media Console</span>
                <div className="space-y-4">
                  <h1 className="page-display max-w-[12ch] sm:max-w-[14ch] lg:max-w-[15ch]">
                    把复杂下载流程，收进一张更安静的桌面界面。
                  </h1>
                  <p className="page-lead">
                    解析、挑选、下载与留档，被重新整理成一条更顺手的本地工作流。
                    你只需要贴上链接，剩下的选择都留在眼前完成。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <span className="info-pill">
                    <ShieldCheck size={14} />
                    本地运行
                  </span>
                  <span className="info-pill">
                    <Layers3 size={14} />
                    {settings?.maxConcurrentDownloads ?? '--'} 路并发
                  </span>
                  <span className="info-pill">
                    <Clock3 size={14} />
                    {history.length} 条下载记录
                  </span>
                </div>
              </div>
            </div>

            <aside className="panel-soft h-full space-y-4">
              <div className="space-y-1.5">
                <p className="section-label">Workspace Snapshot</p>
                <h2 className="section-title">当前状态</h2>
              </div>

              <div className="grid gap-3">
                {studioFacts.map((fact) => (
                  <div key={fact.label} className="stat-tile p-3.5">
                    <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
                      {fact.label}
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--text-primary)]">
                      {renderFactValue(fact.value, {
                        settings,
                        settingsError,
                        settingsLoading,
                        historyCount: history.length,
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </aside>
          </div>

          <div className="max-w-full">
            <UrlInput />
          </div>
        </div>
      </section>

      <div className="min-w-0">
        <HistoryList />
      </div>
    </div>
  )
}

function renderFactValue(
  key: typeof studioFacts[number]['value'],
  context: {
    settings: AppSettings | null
    settingsError: string | null
    settingsLoading: boolean
    historyCount: number
  },
): string {
  switch (key) {
    case 'path':
      return context.settings ? compactPath(context.settings.defaultOutputDir) : '正在同步设置...'
    case 'status':
      return context.settingsLoading
        ? '正在同步本地偏好'
        : context.settingsError
          ? '当前使用兜底配置'
          : '路径与模板已同步'
    case 'concurrency':
      return `${context.settings?.maxConcurrentDownloads ?? '--'} 路并发`
    case 'mode':
      return context.historyCount > 0 ? '解析 + 历史联动' : '等待第一次下载'
  }
}

function compactPath(path: string): string {
  if (path.length <= 42) return path
  return `${path.slice(0, 18)}...${path.slice(-18)}`
}
