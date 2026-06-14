import { ArrowUpRight, Clock3, FolderOpen, HardDrive, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useDownloadStore } from '@/store/downloadStore'
import { api } from '@/lib/api'

function formatFileSize(size: number | null): string {
  if (!size) return '--'
  const units = ['B', 'KiB', 'MiB', 'GiB']
  let s = size
  for (const unit of units) {
    if (s < 1024) return `${s.toFixed(1)} ${unit}`
    s /= 1024
  }
  return `${s.toFixed(1)} GiB`
}

function formatTime(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'Z')
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return `${mins} 分钟前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} 天前`
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

export default function HistoryList() {
  const navigate = useNavigate()
  const { history, historyError, historyLoading, setInputUrl, setHistory } = useDownloadStore()
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({})
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const handleClick = (url: string) => {
    setInputUrl(url)
    navigate('/')
  }

  const handleDelete = async (e: React.MouseEvent, recordId: number) => {
    e.stopPropagation()
    setDeletingId(recordId)
    try {
      await api.deleteHistory(recordId)
      setHistory(history.filter((record) => record.id !== recordId))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="card h-full min-h-[520px]">
      <div className="relative z-10 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="section-label">Recent Archive</p>
            <h2 className="section-title">最近下载记录</h2>
            <p className="section-copy">
              点击任意一条记录即可快速回填原始链接，重新进入当前下载流程。
            </p>
          </div>

          <span className="info-pill">
            <Sparkles size={14} />
            {history.length} 条记录
          </span>
        </div>

        {historyError && (
          <div className="rounded-[20px] border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500">
            {historyError}
          </div>
        )}

        {historyLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="surface-block rounded-[24px] p-4 animate-pulse">
                <div className="flex items-start gap-4">
                  <div className="w-20 sm:w-28 aspect-video rounded-[18px] bg-[var(--bg-secondary)] shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-2/3 rounded bg-[var(--bg-secondary)]" />
                    <div className="h-3 w-1/2 rounded bg-[var(--bg-secondary)]" />
                    <div className="h-3 w-1/3 rounded bg-[var(--bg-secondary)]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="surface-block rounded-[28px] border-dashed border-[var(--border-strong)] px-6 py-12 text-center">
            <p className="font-display text-2xl text-[var(--text-primary)]">还没有下载记录</p>
            <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">
              当你完成第一次下载后，记录会出现在这里，方便随时回看或重新解析。
            </p>
          </div>
        ) : (
          <div className="max-h-[620px] space-y-3 overflow-y-auto pr-1">
            {history.map((record) => {
              const hasImg = record.thumbnail && !imgErrors[record.id]
              const isSuccess = record.status === 'success'

              return (
                <div key={record.id} className="group relative">
                  <button
                    onClick={() => handleClick(record.url)}
                    className="surface-block w-full rounded-[24px] p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] sm:p-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-20 shrink-0 overflow-hidden rounded-[18px] border border-[var(--border-color)] bg-[var(--bg-secondary)] sm:w-28">
                        <div className="aspect-video">
                          {hasImg ? (
                            <img
                              src={record.thumbnail!}
                              alt=""
                              className="h-full w-full object-cover"
                              onError={() => setImgErrors((prev) => ({ ...prev, [record.id]: true }))}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[var(--text-tertiary)]">
                              <ArrowUpRight size={18} />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-base font-semibold text-[var(--text-primary)]">
                              {record.title || '未知标题'}
                            </p>
                            <p className="mt-1 text-sm text-[var(--text-secondary)] truncate">
                              {record.url}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-medium',
                              isSuccess ? 'status-success' : 'status-error'
                            )}
                          >
                            {isSuccess ? '已完成' : '失败'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="info-pill">
                            <FolderOpen size={12} />
                            <span className="max-w-[170px] truncate sm:max-w-[240px]">{record.filePath || '--'}</span>
                          </span>
                          <span className="info-pill">
                            <HardDrive size={12} />
                            {formatFileSize(record.fileSize)}
                          </span>
                          <span className="info-pill">
                            <Clock3 size={12} />
                            {record.duration}
                          </span>
                          <span className="info-pill">
                            {formatTime(record.downloadedAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={(e) => handleDelete(e, record.id)}
                    disabled={deletingId === record.id}
                    className={cn(
                      'surface-pill absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--error)] transition-all duration-200',
                      'opacity-100 sm:opacity-0 sm:group-hover:opacity-100',
                      deletingId === record.id && 'cursor-not-allowed opacity-60'
                    )}
                    title="删除记录"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
