import { useEffect, useMemo } from 'react'
import { Film, Monitor, HardDrive, Activity, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useDownloadStore } from '@/store/downloadStore'

export default function VideoFormatPanel() {
  const { selectedVideo, setSelectedVideo, videoFormats, isParsing } = useDownloadStore()

  const sortedFormats = useMemo(() => {
    return [...videoFormats].sort((a, b) => {
      const hA = a.height || parseInt(a.resolution.split('x')[1]) || 0
      const hB = b.height || parseInt(b.resolution.split('x')[1]) || 0
      return hB - hA
    })
  }, [videoFormats])

  useEffect(() => {
    if (sortedFormats.length > 0 && !selectedVideo) {
      setSelectedVideo(sortedFormats[0].id)
    }
  }, [sortedFormats, selectedVideo, setSelectedVideo])

  const isLargeFile = (size: string) => {
    const match = size.match(/^(\d+\.?\d*)\s*(GiB|MiB)/)
    if (!match) return false
    const num = parseFloat(match[1])
    const unit = match[2]
    return unit === 'GiB' || (unit === 'MiB' && num > 1024)
  }

  if (isParsing) {
    return (
      <div className="card h-[400px] xl:h-[410px] flex flex-col p-4 sm:p-6">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">视频格式</h3>
        <div className="flex-1 min-h-0 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
              <div className="w-4 h-4 rounded-full bg-[var(--bg-secondary)]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[var(--bg-secondary)] rounded w-24" />
                <div className="h-3 bg-[var(--bg-secondary)] rounded w-48" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (sortedFormats.length === 0) {
    return (
      <div className="card h-[400px] xl:h-[410px] flex flex-col p-4 sm:p-6">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">视频格式</h3>
        <p className="flex-1 text-xs text-[var(--text-tertiary)] text-center py-6">暂无可用视频格式</p>
      </div>
    )
  }

  return (
    <div className="card h-[400px] xl:h-[410px] flex flex-col p-4 sm:p-6">
      <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">
        视频格式 <span className="text-xs text-[var(--text-tertiary)] ml-1">按分辨率排序</span>
      </h3>

      <div className="flex-1 min-h-0 space-y-2 overflow-y-auto pr-1">
        {sortedFormats.map((format) => {
          const large = isLargeFile(format.filesize)
          return (
            <label
              key={format.id}
              className={cn(
                'flex items-center gap-3 p-3 rounded-xl cursor-pointer',
                'border transition-all duration-150',
                selectedVideo === format.id
                  ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                  : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)]',
                large && 'border-amber-500/30',
              )}
            >
              <input
                type="radio"
                name="videoFormat"
                value={format.id}
                checked={selectedVideo === format.id}
                onChange={() => setSelectedVideo(format.id)}
                className="accent-[var(--accent)]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Film size={14} className="text-[var(--accent)] shrink-0" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {format.note}
                  </span>
                  {format.hasAudio && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium shrink-0">
                      含音频
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                  <span className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                    <Monitor size={12} />
                    {format.resolution}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                    <HardDrive size={12} />
                    {format.filesize}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                    <Activity size={12} />
                    {format.tbr}
                  </span>
                  <span className="text-xs text-[var(--text-tertiary)]">
                    {format.fps}fps
                  </span>
                </div>
                {large && (
                  <div className="flex items-center gap-1 mt-1.5 text-[11px] text-amber-500">
                    <AlertTriangle size={11} />
                    文件较大，请注意磁盘空间
                  </div>
                )}
              </div>
            </label>
          )
        })}
      </div>
    </div>
  )
}
