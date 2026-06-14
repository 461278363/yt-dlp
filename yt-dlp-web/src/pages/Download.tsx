import { AlertCircle, ArrowLeft, CalendarDays, Captions, Loader2, Play, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useDownloadStore } from '@/store/downloadStore'
import VideoFormatPanel from '@/components/VideoFormatPanel'
import AudioFormatPanel from '@/components/AudioFormatPanel'
import DownloadConfigPanel from '@/components/DownloadConfig'

export default function Download() {
  const navigate = useNavigate()
  const { currentUrl, isParsing, parseError, videoInfo } = useDownloadStore()
  const [imgError, setImgError] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  if (!videoInfo) {
    if (isParsing) {
      return (
        <div className="page-shell space-y-8">
          <button
            onClick={() => navigate('/')}
            className="back-pill"
          >
            <ArrowLeft size={16} />
            返回首页
          </button>

          <section className="hero-panel">
            <div className="mx-auto max-w-3xl text-center">
              <span className="page-kicker">Parsing In Progress</span>
              <div className="mt-6 flex justify-center">
                <div className="surface-pill flex h-16 w-16 items-center justify-center rounded-full">
                  <Loader2 size={28} className="animate-spin text-[var(--accent)]" />
                </div>
              </div>
              <h1 className="mt-6 font-display text-3xl text-[var(--text-primary)] sm:text-4xl">
                正在解析视频信息
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                我们已经接收到链接，正在向本地后端读取视频详情和可用格式。
                某些站点可能需要几秒到半分钟，请稍候，完成后会自动进入格式选择。
              </p>

              {currentUrl && (
                <div className="surface-block mt-6 rounded-[24px] px-5 py-4 text-left">
                  <p className="section-label">Current Link</p>
                  <p className="mt-2 break-all text-sm leading-7 text-[var(--text-secondary)]">
                    {currentUrl}
                  </p>
                </div>
              )}
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="space-y-6">
              <VideoFormatPanel />
              <AudioFormatPanel />
            </div>
            <div className="self-start xl:sticky xl:top-28">
              <DownloadConfigPanel />
            </div>
          </div>
        </div>
      )
    }

    if (parseError) {
      return (
        <div className="page-shell space-y-8">
          <button
            onClick={() => navigate('/')}
            className="back-pill"
          >
            <ArrowLeft size={16} />
            返回首页
          </button>

          <section className="hero-panel">
            <div className="mx-auto max-w-3xl text-center">
              <span className="page-kicker">Parse Interrupted</span>
              <div className="mt-6 flex justify-center">
                <div className="surface-pill flex h-16 w-16 items-center justify-center rounded-full text-[var(--error)]">
                  <AlertCircle size={28} />
                </div>
              </div>
              <h1 className="mt-6 font-display text-3xl text-[var(--text-primary)] sm:text-4xl">
                这次解析没有完成
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                {parseError}
              </p>

              {currentUrl && (
                <div className="surface-block mt-6 rounded-[24px] px-5 py-4 text-left">
                  <p className="section-label">Current Link</p>
                  <p className="mt-2 break-all text-sm leading-7 text-[var(--text-secondary)]">
                    {currentUrl}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      )
    }

    return (
      <div className="page-shell space-y-8">
        <button
          onClick={() => navigate('/')}
          className="back-pill"
        >
          <ArrowLeft size={16} />
          返回首页
        </button>

        <section className="hero-panel text-center">
          <span className="page-kicker">Empty State</span>
          <h1 className="mt-5 font-display text-3xl text-[var(--text-primary)]">
            还没有可下载的媒体信息
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
            先回到首页重新解析一个视频链接，再回来继续选择格式、命名方式与导出参数。
          </p>
          {currentUrl && !isParsing && (
            <div className="surface-block mx-auto mt-6 max-w-2xl rounded-[24px] px-5 py-4 text-left">
              <p className="section-label">当前链接</p>
              <p className="mt-2 break-all text-sm leading-7 text-[var(--text-secondary)]">
                {currentUrl}
              </p>
              <p className="mt-3 text-sm text-[var(--text-tertiary)]">
                这个浏览器会话里没有保留到解析结果。请返回首页重新点击解析，或直接刷新当前页面后再试一次。
              </p>
            </div>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="page-shell space-y-8">
      <button
        onClick={() => navigate('/')}
        className="back-pill"
      >
        <ArrowLeft size={16} />
        返回首页
      </button>

      <section className="hero-panel">
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <button
            onClick={() => setShowPreview(true)}
            className="group relative overflow-hidden rounded-[28px] border border-[var(--border-strong)] bg-black/10 text-left shadow-[var(--shadow-sm)]"
          >
            <div className="aspect-[4/3]">
              {!imgError && videoInfo.thumbnail ? (
                <img
                  src={videoInfo.thumbnail}
                  alt={videoInfo.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[var(--bg-secondary)] text-sm text-[var(--text-tertiary)]">
                  暂无封面预览
                </div>
              )}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-white/70">Preview</p>
                <p className="mt-1 text-sm font-medium text-white">点击展开预览</p>
              </div>
              <div className="surface-pill flex h-12 w-12 items-center justify-center rounded-full border-white/10 text-white">
                <Play size={18} />
              </div>
            </div>
          </button>

          <div className="space-y-5">
            <span className="page-kicker">Format Studio</span>
            <div className="space-y-4">
              <h1 className="font-display text-3xl leading-tight text-[var(--text-primary)] sm:text-4xl">
                {videoInfo.title}
              </h1>
              <p className="max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">
                {videoInfo.description
                  ? `${videoInfo.description.slice(0, 168)}${videoInfo.description.length > 168 ? '…' : ''}`
                  : '你已经进入格式工作台。接下来只需要选择视频、音频和输出配置，然后开始导出。'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="info-pill">{videoInfo.duration}</span>
              {videoInfo.uploader && (
                <span className="info-pill">
                  <UserRound size={13} />
                  {videoInfo.uploader}
                </span>
              )}
              {videoInfo.uploadDate && (
                <span className="info-pill">
                  <CalendarDays size={13} />
                  {formatUploadDate(videoInfo.uploadDate)}
                </span>
              )}
              <span className="info-pill">
                <Captions size={13} />
                {videoInfo.subtitles.length} 个字幕轨道
              </span>
            </div>

            <div className="panel-soft space-y-3">
              <p className="section-label">Source Link</p>
              <p className="break-all text-sm leading-7 text-[var(--text-secondary)]">
                {currentUrl || videoInfo.webpageUrl}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2 xl:items-stretch">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-1 xl:items-stretch min-w-0">
          <VideoFormatPanel />
          <AudioFormatPanel />
        </div>

        <div className="min-w-0 xl:h-full">
          <DownloadConfigPanel />
        </div>
      </div>

      {showPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-xl"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="card w-full max-w-4xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative overflow-hidden rounded-[24px] bg-black/85">
              {videoInfo.previewUrl ? (
                <video
                  src={videoInfo.previewUrl}
                  controls
                  autoPlay
                  className="aspect-video w-full object-contain"
                  onError={(e) => {
                    const target = e.currentTarget
                    target.style.display = 'none'
                    const fallback = target.nextElementSibling
                    if (fallback) (fallback as HTMLElement).style.display = 'block'
                  }}
                />
              ) : null}
              <img
                src={videoInfo.thumbnail || ''}
                alt={videoInfo.title}
                className={cn(
                  'w-full aspect-video object-cover',
                  videoInfo.previewUrl && 'hidden'
                )}
              />
              <button
                onClick={() => setShowPreview(false)}
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white backdrop-blur-sm transition-colors duration-150 hover:bg-black/55"
              >
                <X size={16} />
              </button>
            </div>
            <div className="relative z-10 space-y-3 px-1 pt-5">
              <h3 className="font-display text-2xl text-[var(--text-primary)]">
                {videoInfo.title}
              </h3>
              <p className="text-sm break-all text-[var(--text-secondary)]">
                {currentUrl || videoInfo.webpageUrl}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function formatUploadDate(value: string): string {
  if (value.length !== 8) return value
  return `${value.slice(0, 4)}.${value.slice(4, 6)}.${value.slice(6, 8)}`
}
