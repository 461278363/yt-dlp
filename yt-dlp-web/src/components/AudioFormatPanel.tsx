import { useEffect, useMemo } from 'react'
import { Music, HardDrive } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useDownloadStore } from '@/store/downloadStore'

export default function AudioFormatPanel() {
  const { selectedAudio, setSelectedAudio, audioFormats, isParsing } = useDownloadStore()

  const sortedFormats = useMemo(() => {
    return [...audioFormats].sort((a, b) => {
      const aAbr = parseInt(a.bitrate) || 0
      const bAbr = parseInt(b.bitrate) || 0
      return bAbr - aAbr
    })
  }, [audioFormats])

  useEffect(() => {
    if (sortedFormats.length > 0 && !selectedAudio) {
      setSelectedAudio(sortedFormats[0].id)
    }
  }, [sortedFormats, selectedAudio, setSelectedAudio])

  if (isParsing) {
    return (
      <div className="card h-[400px] xl:h-[380px] flex flex-col p-4 sm:p-6">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">音频格式</h3>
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
      <div className="card h-[400px] xl:h-[380px] flex flex-col p-4 sm:p-6">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">音频格式</h3>
        <p className="flex-1 text-xs text-[var(--text-tertiary)] text-center py-6">暂无可用音频格式</p>
      </div>
    )
  }

  return (
    <div className="card h-[400px] xl:h-[380px] flex flex-col p-4 sm:p-6">
      <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">
        音频格式 <span className="text-xs text-[var(--text-tertiary)] ml-1">按比特率排序</span>
      </h3>

      <div className="flex-1 min-h-0 space-y-2 overflow-y-auto pr-1">
        {sortedFormats.map((format) => (
          <label
            key={format.id}
            className={cn(
              'flex items-center gap-3 p-3 rounded-xl cursor-pointer',
              'border transition-all duration-150',
              selectedAudio === format.id
                ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                : 'border-[var(--border-color)] hover:bg-[var(--bg-secondary)]'
            )}
          >
            <input
              type="radio"
              name="audioFormat"
              value={format.id}
              checked={selectedAudio === format.id}
              onChange={() => setSelectedAudio(format.id)}
              className="accent-[var(--accent)]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Music size={14} className="text-[var(--accent)] shrink-0" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {format.note}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                <span className="text-xs text-[var(--text-tertiary)]">
                  {format.bitrate}
                </span>
                <span className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                  <HardDrive size={12} />
                  {format.filesize}
                </span>
                <span className="text-xs text-[var(--text-tertiary)]">
                  {format.acodec}
                </span>
              </div>
            </div>
          </label>
        ))}
      </div>
    </div>
  )
}
