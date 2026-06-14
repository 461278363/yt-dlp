import { useCallback } from 'react'
import { Folder, Hash, Captions, Image, Music, Download, CircleCheck, FileVideo, HardDrive, Clock, FolderOpen, SquareX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useDownloadStore } from '@/store/downloadStore'
import { api } from '@/lib/api'

const formatOptions = [
  { value: 'mp4', label: 'MP4', desc: '最佳兼容性' },
  { value: 'mkv', label: 'MKV', desc: '多轨道封装' },
  { value: 'webm', label: 'WebM', desc: '网页优化' },
  { value: 'avi', label: 'AVI', desc: '旧版兼容' },
]

const filenamePresets = [
  { label: '仅标题', pattern: '%(title)s.%(ext)s', preview: 'video-title.mp4' },
  { label: '标题+ID', pattern: '%(title)s-%(id)s.%(ext)s', preview: 'video-title-abc123.mp4' },
  { label: 'ID+标题', pattern: '%(id)s-%(title)s.%(ext)s', preview: 'abc123-video-title.mp4' },
  { label: '日期+标题', pattern: '%(upload_date)s-%(title)s.%(ext)s', preview: '20260519-video-title.mp4' },
  { label: '自定义', pattern: '', preview: '手动输入完整模板' },
]

export default function DownloadConfigPanel() {
  const {
    currentUrl,
    selectedVideo,
    selectedAudio,
    config,
    updateConfig,
    videoInfo,
    downloadFilename,
    downloadProgress,
    downloadSpeed,
    downloadEta,
    downloadError,
    downloadState,
    downloadTaskId,
    resetDownloadState,
    setDownloadError,
    setDownloadState,
    setDownloadTaskId,
  } = useDownloadStore()

  const standardPresets = filenamePresets.slice(0, 4)
  const activeStandardPreset = standardPresets.find(p => p.pattern === config.filenameTemplate)
  const isCustomMode = !activeStandardPreset
  const isActive = downloadState === 'waiting'
    || downloadState === 'preparing'
    || downloadState === 'downloading'
    || downloadState === 'post_processing'
  const progress = downloadState === 'post_processing' ? 100 : downloadProgress
  const progressRatio = Math.max(0, Math.min(progress, 100)) / 100

  const formatSpec = config.audioOnly && selectedAudio
    ? selectedAudio
    : selectedVideo && selectedAudio
      ? `${selectedVideo}+${selectedAudio}`
      : selectedVideo || 'best'

  const handleDownload = useCallback(async () => {
    if (!currentUrl.trim()) return
    resetDownloadState()
    try {
      const result = await api.startDownload({
        url: currentUrl,
        video_format_id: formatSpec,
        output_dir: config.outputDir || '~/Desktop/yt-dlp/downloads',
        filename_template: config.filenameTemplate || '%(title)s.%(ext)s',
        audio_only: config.audioOnly,
        audio_format: 'mp3',
        subtitle_enabled: config.subtitleEnabled,
        subtitle_languages: config.subtitleEnabled ? (videoInfo?.subtitles ?? []) : [],
        thumbnail_enabled: config.thumbnailEnabled,
        output_format: config.outputFormat,
      })
      setDownloadTaskId(result.task_id)
      setDownloadState(result.status)
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : '启动下载失败')
      setDownloadState('error')
    }
  }, [config, currentUrl, formatSpec, resetDownloadState, setDownloadError, setDownloadState, setDownloadTaskId])

  const handleConfirm = useCallback(() => {
    resetDownloadState()
  }, [resetDownloadState])

  const handleCancelDownload = useCallback(async () => {
    if (!downloadTaskId) return
    try {
      await api.cancelDownload(downloadTaskId)
      setDownloadError(null)
      setDownloadState('cancelled')
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : '停止下载失败')
    }
  }, [downloadTaskId, setDownloadError, setDownloadState])

  return (
    <>
      <div className="card h-full flex flex-col p-4 sm:p-6">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">
          下载配置
        </h3>

        <div className="flex-1 min-h-0 space-y-4">
          <div className="surface-block rounded-[24px] p-4 sm:p-5 space-y-4">
            <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Music size={14} />
              输出格式
            </label>
            <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(132px,1fr))] xl:grid-cols-3">
              {formatOptions.map((fmt) => (
                <button
                  key={fmt.value}
                  onClick={() => updateConfig({ outputFormat: fmt.value, audioOnly: false })}
                  className={cn(
                    'flex min-h-[60px] min-w-0 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-sm transition-all duration-150',
                    config.audioOnly
                      ? 'opacity-50'
                      : config.outputFormat === fmt.value
                        ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)] active:scale-[0.98]'
                  )}
                >
                  <span className={cn(
                    'text-sm font-medium',
                    config.audioOnly
                      ? 'text-[var(--text-tertiary)]'
                      : config.outputFormat === fmt.value
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text-primary)]'
                  )}>
                    {fmt.label}
                  </span>
                  <span className={cn(
                    'text-xs',
                    config.audioOnly
                      ? 'text-[var(--text-tertiary)]'
                      : config.outputFormat === fmt.value
                        ? 'text-[var(--accent)]/70'
                        : 'text-[var(--text-tertiary)]'
                  )}>
                    {fmt.desc}
                  </span>
                </button>
              ))}
              <button
                onClick={() => updateConfig({ audioOnly: true })}
                className={cn(
                  'flex min-h-[60px] min-w-0 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-sm transition-all duration-150',
                  config.audioOnly
                    ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                    : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)] active:scale-[0.98]'
                )}
              >
                <span className={cn(
                  'text-sm font-medium',
                  config.audioOnly ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                )}>
                  仅音频
                </span>
                <span className={cn(
                  'text-xs',
                  config.audioOnly ? 'text-[var(--accent)]/70' : 'text-[var(--text-tertiary)]'
                )}>
                  提取音频流
                </span>
              </button>
            </div>
          </div>

          <div className="surface-block rounded-[24px] p-4 sm:p-5 space-y-4">
            <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Hash size={14} />
              文件名模板
            </label>

            {!isCustomMode ? (
              <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))] xl:grid-cols-2">
                {filenamePresets.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => updateConfig({ filenameTemplate: preset.pattern || '' })}
                    className={cn(
                      'flex min-h-[60px] min-w-0 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-sm transition-all duration-150',
                      activeStandardPreset === preset
                        ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)] active:scale-[0.98]'
                    )}
                  >
                    <span className={cn(
                      'truncate text-sm font-medium',
                      activeStandardPreset === preset ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                    )}>
                      {preset.label}
                    </span>
                    <span className={cn(
                      'w-full truncate text-xs',
                      activeStandardPreset === preset ? 'text-[var(--accent)]/70' : 'text-[var(--text-tertiary)]'
                    )}>
                      {preset.preview}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(120px,1fr))] xl:grid-cols-2">
                {standardPresets.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => updateConfig({ filenameTemplate: preset.pattern })}
                    className={cn(
                      'flex min-h-[52px] min-w-0 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-sm transition-all duration-150 overflow-hidden',
                      activeStandardPreset === preset
                        ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)] active:scale-[0.98]'
                    )}
                  >
                    <span className={cn(
                      'w-full break-words text-center text-[11px] font-medium leading-tight',
                      activeStandardPreset === preset ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                    )}>
                      {preset.label}
                    </span>
                  </button>
                ))}

                <div className="flex min-w-[220px] flex-1 items-center gap-1.5 rounded-xl border border-[var(--accent)] bg-[var(--bg-secondary)] px-3">
                  <span className="shrink-0 whitespace-nowrap text-sm font-medium text-[var(--text-primary)]">
                    自定义
                  </span>
                  <input
                    type="text"
                    value={config.filenameTemplate}
                    onChange={(e) => updateConfig({ filenameTemplate: e.target.value })}
                    placeholder="手动输入完整模板"
                    className="h-11 w-full bg-transparent text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="surface-block rounded-[24px] p-4 sm:p-5 space-y-4">
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <Folder size={14} />
                输出目录
              </label>
              <input
                type="text"
                value={config.outputDir}
                onChange={(e) => updateConfig({ outputDir: e.target.value })}
                className="w-full h-11 sm:h-12 px-4 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all duration-200"
              />
            </div>

            <div className="surface-block rounded-[24px] p-4 sm:p-5 space-y-4">
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <Captions size={14} />
                下载选项
              </label>

              <div className="flex flex-col gap-3">
                <label
                  className="flex cursor-pointer group flex-col gap-2 rounded-xl px-0 py-1 transition-colors"
                  onClick={() => updateConfig({ subtitleEnabled: !config.subtitleEnabled })}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'relative w-10 h-6 rounded-full transition-colors duration-200 shrink-0',
                        config.subtitleEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-color)]'
                      )}
                    >
                      <div
                        className={cn(
                          'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                          config.subtitleEnabled && 'translate-x-4'
                        )}
                      />
                    </div>
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-sm text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                      <Captions size={14} />
                      下载字幕文件
                    </span>
                  </div>
                </label>

                <label
                  className="flex cursor-pointer group flex-col gap-2 rounded-xl px-0 py-1 transition-colors"
                  onClick={() => updateConfig({ thumbnailEnabled: !config.thumbnailEnabled })}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'relative w-10 h-6 rounded-full transition-colors duration-200 shrink-0',
                        config.thumbnailEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-color)]'
                      )}
                    >
                      <div
                        className={cn(
                          'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                          config.thumbnailEnabled && 'translate-x-4'
                        )}
                      />
                    </div>
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-sm text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                      <Image size={14} />
                      下载缩略图
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {!isActive && downloadState !== 'completed' && (
              <button
                onClick={handleDownload}
                disabled={!currentUrl.trim()}
                className="w-full btn-primary flex items-center justify-center gap-2"
              >
                <Download size={16} />
                开始下载
              </button>
            )}

            {isActive && (
              <div className="space-y-2">
                <div className="group relative w-full h-12 overflow-hidden rounded-xl bg-[var(--accent)]/18 ring-1 ring-white/5">
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),transparent_55%)]" />
                  <div
                    className="absolute inset-0 origin-left rounded-xl bg-[linear-gradient(90deg,var(--accent),var(--accent-hover))] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                    style={{ transform: `scaleX(${progressRatio})` }}
                  />
                  <div
                    className="download-progress-sheen absolute inset-y-0 left-0 w-1/3 rounded-xl bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.38),transparent)]"
                  />
                  <span className="absolute left-4 inset-y-0 flex items-center text-sm font-medium text-white drop-shadow-sm">
                    {statusText(downloadState)}
                  </span>
                  <span
                    className="absolute inset-y-0 flex items-center px-2 text-sm font-medium drop-shadow-sm tabular-nums transition-[left,color,transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      left: progress > 20 ? `calc(${progress}% - 48px)` : '104px',
                      color: progress > 22 ? '#fff' : 'var(--text-secondary)',
                      transform: progress > 20 ? 'translateX(0)' : 'translateX(0)',
                    }}
                  >
                    {Math.round(progress)}%
                  </span>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={handleCancelDownload}
                      className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-[rgba(12,15,20,0.58)] px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-[rgba(18,22,28,0.72)]"
                    >
                      <SquareX size={16} />
                      停止下载
                    </button>
                  </div>
                </div>
                {downloadSpeed && (
                  <div className="flex justify-between text-xs text-[var(--text-tertiary)] px-1">
                    <span>速度: {formatSpeed(downloadSpeed)}</span>
                    {downloadEta !== null && <span>剩余: {formatEta(downloadEta)}</span>}
                  </div>
                )}
                {downloadError && (
                  <p className="text-xs text-red-500">{downloadError}</p>
                )}
              </div>
            )}

            {downloadState === 'error' && downloadError && (
              <p className="text-sm text-red-500">{downloadError}</p>
            )}

            {downloadState === 'cancelled' && (
              <p className="text-sm text-[var(--text-secondary)]">任务已取消</p>
            )}
          </div>
        </div>
      </div>

      {downloadState === 'completed' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="card p-6 sm:p-8 w-[90vw] max-w-md mx-4 animate-in fade-in zoom-in duration-200">
            <div className="flex flex-col items-center text-center space-y-5">
              <div className="w-14 h-14 rounded-full bg-green-500/10 flex items-center justify-center">
                <CircleCheck size={36} className="text-green-500" />
              </div>

              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                下载完成
              </h3>

              <div className="w-full space-y-3 text-sm">
                <div className="surface-block flex items-start gap-3 rounded-xl p-3">
                  <FileVideo size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <div className="text-left min-w-0">
                    <span className="text-[var(--text-tertiary)] text-xs">视频标题</span>
                    <p className="text-[var(--text-primary)] font-medium truncate">{videoInfo?.title || '--'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="surface-block flex items-center gap-2 rounded-xl p-3">
                    <HardDrive size={16} className="shrink-0 text-[var(--text-secondary)]" />
                    <div className="text-left min-w-0">
                      <span className="text-[var(--text-tertiary)] text-xs">文件大小</span>
                      <p className="text-[var(--text-primary)] font-medium">--</p>
                    </div>
                  </div>
                  <div className="surface-block flex items-center gap-2 rounded-xl p-3">
                    <Clock size={16} className="shrink-0 text-[var(--text-secondary)]" />
                    <div className="text-left min-w-0">
                      <span className="text-[var(--text-tertiary)] text-xs">时长</span>
                      <p className="text-[var(--text-primary)] font-medium">{videoInfo?.duration || '--'}</p>
                    </div>
                  </div>
                </div>

                <div className="surface-block flex items-center gap-2 rounded-xl p-3">
                  <FolderOpen size={16} className="shrink-0 text-[var(--text-secondary)]" />
                  <div className="text-left min-w-0 flex-1">
                    <span className="text-[var(--text-tertiary)] text-xs">输出路径</span>
                    <p className="text-[var(--text-primary)] font-medium truncate">{downloadFilename || config.outputDir}</p>
                  </div>
                </div>
              </div>

              <button
                onClick={handleConfirm}
                className="w-full h-12 rounded-xl text-sm font-medium text-white bg-[var(--accent)] hover:bg-[var(--accent)]/90 transition-colors duration-150"
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec > 1_000_000) return `${(bytesPerSec / 1_000_000).toFixed(1)} MB/s`
  if (bytesPerSec > 1_000) return `${(bytesPerSec / 1_000).toFixed(0)} KB/s`
  return `${bytesPerSec.toFixed(0)} B/s`
}

function formatEta(seconds: number): string {
  if (seconds < 60) return `${Math.ceil(seconds)}s`
  return `${Math.ceil(seconds / 60)}m ${Math.ceil(seconds % 60)}s`
}

function statusText(status: 'waiting' | 'preparing' | 'downloading' | 'post_processing'): string {
  switch (status) {
    case 'waiting':
      return '排队中...'
    case 'preparing':
      return '准备中...'
    case 'downloading':
      return '下载中...'
    case 'post_processing':
      return '后处理中...'
  }
}
