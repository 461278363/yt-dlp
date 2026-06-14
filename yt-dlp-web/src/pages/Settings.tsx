import { ArrowLeft, Cookie, Folder, Hash, Info, Layers, Save, Trash2, Wifi, Zap } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/lib/api'
import {
  DEFAULT_APP_SETTINGS,
  mapAppSettingsToSettingsDto,
  mapSettingsDtoToAppSettings,
} from '@/lib/mappers'
import { useDownloadStore } from '@/store/downloadStore'
import type { AppSettings } from '@/types'
import { cn } from '@/lib/utils'

export default function Settings() {
  const navigate = useNavigate()
  const { settings, settingsError, settingsLoading, setHistory, syncSettings } = useDownloadStore()
  const [form, setForm] = useState<AppSettings>(settings ?? DEFAULT_APP_SETTINGS)
  const [original, setOriginal] = useState<AppSettings>(settings ?? DEFAULT_APP_SETTINGS)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (!settings) return
    setForm(settings)
    setOriginal(settings)
  }, [settings])

  const isDirty = JSON.stringify(form) !== JSON.stringify(original)

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const restartRequired = form.maxConcurrentDownloads !== original.maxConcurrentDownloads
      const saved = mapSettingsDtoToAppSettings(await api.saveConfig(mapAppSettingsToSettingsDto(form)))
      syncSettings(saved)
      setForm(saved)
      setOriginal(saved)
      setMessage({
        type: 'success',
        text: restartRequired
          ? '设置已保存，最大并发下载数将在重启应用后生效'
          : '设置已保存',
      })
    } catch {
      setMessage({ type: 'error', text: '保存失败，请重试' })
    } finally {
      setSaving(false)
      setTimeout(() => setMessage(null), 3200)
    }
  }

  const field = (
    label: string,
    key: keyof AppSettings,
    icon: ReactNode,
    opts?: { type?: string; placeholder?: string; min?: number; max?: number; help?: string },
  ) => (
    <div className="space-y-2.5">
      <label className="section-label">
        {icon}
        {label}
      </label>
      <input
        type={opts?.type || 'text'}
        value={form[key] ?? ''}
        placeholder={opts?.placeholder}
        min={opts?.min}
        max={opts?.max}
        onChange={(e) => {
          const val = opts?.type === 'number' ? parseInt(e.target.value, 10) || 0 : e.target.value
          setForm({ ...form, [key]: val === '' && opts?.type !== 'number' ? null : val } as AppSettings)
        }}
        className="field-input"
      />
      {opts?.help && (
        <p className="text-xs leading-6 text-[var(--text-tertiary)]">{opts.help}</p>
      )}
    </div>
  )

  if (settingsLoading && !settings) {
    return (
      <div className="page-shell">
        <div className="hero-panel animate-pulse space-y-4">
          <div className="h-6 w-28 rounded bg-[var(--bg-secondary)]" />
          <div className="h-12 w-2/3 rounded bg-[var(--bg-secondary)]" />
          <div className="h-4 w-full rounded bg-[var(--bg-secondary)]" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-[22px] bg-[var(--bg-secondary)]" />
            ))}
          </div>
        </div>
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
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-5">
            <span className="page-kicker">Local Preferences</span>
            <div className="space-y-4">
              <h1 className="page-display !text-3xl sm:!text-4xl lg:!text-5xl">
                让下载工作台，更像你自己的桌面工具。
              </h1>
              <p className="page-lead">
                这里控制输出路径、默认命名、并发偏好、代理与浏览器 Cookies。
                它们决定了你每次开始下载时的默认工作方式。
              </p>
            </div>
          </div>

          <div className="panel-soft space-y-4">
            <p className="section-label">Profile Snapshot</p>
            <div className="stat-tile">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
                输出目录
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--text-primary)]">
                {form.defaultOutputDir}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="stat-tile">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
                  并发下载
                </p>
                <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                  {form.maxConcurrentDownloads}
                </p>
              </div>
              <div className="stat-tile">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
                  Cookies 来源
                </p>
                <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                  {form.cookiesFromBrowser || '未启用'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="relative z-10 space-y-6">
          {settingsError && (
            <div className="rounded-[22px] border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-600">
              <div className="flex items-start gap-2">
                <Info size={16} className="mt-0.5 shrink-0" />
                <span>{settingsError}，当前显示的是本地兜底配置。</span>
              </div>
            </div>
          )}

          {message && (
            <div
              className={cn(
                'rounded-[22px] border px-4 py-3 text-sm',
                message.type === 'success'
                  ? 'border-green-500/20 bg-green-500/10 text-green-600'
                  : 'border-red-500/20 bg-red-500/10 text-red-500'
              )}
            >
              {message.text}
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-6">
              <div className="panel-soft space-y-5">
                <div>
                  <p className="section-label">Output Defaults</p>
                  <h2 className="section-title mt-2">默认输出与命名</h2>
                </div>
                <div className="grid gap-5">
                  {field('默认输出目录', 'defaultOutputDir', <Folder size={14} />, {
                    help: '保存时会自动转换为绝对路径，避免产生错误的 `~` 目录。',
                  })}
                  {field('默认文件名模板', 'defaultFilenameTemplate', <Hash size={14} />)}
                </div>
              </div>

              <div className="panel-soft space-y-5">
                <div>
                  <p className="section-label">Network & Performance</p>
                  <h2 className="section-title mt-2">并发与网络</h2>
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                  {field('最大并发下载数', 'maxConcurrentDownloads', <Layers size={14} />, {
                    type: 'number',
                    min: 1,
                    max: 10,
                    help: '修改后需要重启应用才会生效。',
                  })}
                  {field('HTTP 代理', 'proxy', <Wifi size={14} />, {
                    placeholder: '例如：http://127.0.0.1:8080',
                    help: '为空时直接走本机网络。',
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="panel-soft space-y-5">
                <div>
                  <p className="section-label">Browser Session</p>
                  <h2 className="section-title mt-2">浏览器 Cookies</h2>
                </div>

                <div className="space-y-2.5">
                  <label className="section-label">
                    <Cookie size={14} />
                    Cookies 来源
                  </label>
                  <select
                    value={form.cookiesFromBrowser || ''}
                    onChange={(e) => setForm({ ...form, cookiesFromBrowser: e.target.value || null })}
                    className="field-input appearance-none"
                  >
                    <option value="">不启用</option>
                    <option value="chrome">Chrome</option>
                    <option value="firefox">Firefox</option>
                    <option value="safari">Safari</option>
                    <option value="edge">Edge</option>
                    <option value="brave">Brave</option>
                    <option value="chromium">Chromium</option>
                    <option value="opera">Opera</option>
                  </select>
                  <p className="text-xs leading-6 text-[var(--text-tertiary)]">
                    当站点需要登录态时，可从已登录的浏览器读取 Cookies。
                  </p>
                </div>
              </div>

              <div className="panel-soft space-y-5">
                <div>
                  <p className="section-label">Data Management</p>
                  <h2 className="section-title mt-2">记录与维护</h2>
                </div>

                <div className="surface-block rounded-[22px] p-4 text-sm leading-7 text-[var(--text-secondary)]">
                  当前版本会保留历史记录，方便你重新解析同一链接。清空后不可恢复。
                </div>

                <button
                  onClick={async () => {
                    if (!window.confirm('确定要清除所有下载记录吗？此操作不可恢复。')) return
                    try {
                      await api.clearHistory()
                      setHistory([])
                      setMessage({ type: 'success', text: '下载记录已清除' })
                    } catch {
                      setMessage({ type: 'error', text: '清除失败，请重试' })
                    }
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-5 py-3 text-sm font-medium text-red-500 transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-500/16"
                >
                  <Trash2 size={16} />
                  清除所有下载记录
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--border-color)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Zap size={16} className="text-[var(--accent)]" />
              {isDirty ? '你有尚未保存的变更' : '当前设置已同步'}
            </div>
            <button
              onClick={handleSave}
              disabled={!isDirty || saving}
              className="btn-primary h-12 px-6"
            >
              <Save size={16} />
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
