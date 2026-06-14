import { ArrowDownToLine, Moon, Settings, Sun } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

const routeMeta = {
  '/': { label: '工作台', hint: '解析链接与下载历史' },
  '/download': { label: '导出流程', hint: '格式筛选与输出配置' },
  '/settings': { label: '偏好设置', hint: '本地路径、网络与浏览器 Cookies' },
} as const

interface NavbarProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

export default function Navbar({ theme, onToggleTheme }: NavbarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const current = routeMeta[location.pathname as keyof typeof routeMeta] ?? routeMeta['/']

  return (
    <nav className="sticky top-0 z-50 px-4 pt-4 sm:px-6 sm:pt-5">
      <div className="mx-auto flex max-w-6xl items-center gap-3 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)]/88 px-4 py-3 shadow-[var(--shadow-md)] backdrop-blur-2xl">
        <button
          onClick={() => navigate('/')}
          className="group flex min-w-0 items-center gap-3"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/40 bg-[linear-gradient(135deg,var(--accent),var(--accent-hover))] text-white shadow-[0_16px_32px_rgba(116,76,39,0.22)] transition-transform duration-200 group-hover:scale-[1.04]">
            <ArrowDownToLine size={18} />
          </div>
          <div className="hidden text-left sm:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--text-tertiary)]">
              Desktop Download Studio
            </p>
            <p className="font-display text-lg text-[var(--text-primary)]">
              yt-dlp Atelier
            </p>
          </div>
        </button>

        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <div className="surface-pill flex min-w-0 items-center gap-3 rounded-full px-4 py-2">
            <span className="page-kicker !px-2.5 !py-1 !text-[10px]">
              {current.label}
            </span>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {current.hint}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onToggleTheme}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
            title={theme === 'light' ? '切换至深色模式' : '切换至亮色模式'}
            aria-label={theme === 'light' ? '切换至深色模式' : '切换至亮色模式'}
          >
            {theme === 'light' ? <Moon size={22} strokeWidth={1.85} /> : <Sun size={22} strokeWidth={1.85} />}
          </button>

          <button
            onClick={() => navigate('/settings')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
            title="设置"
            aria-label="设置"
          >
            <Settings size={22} strokeWidth={1.85} />
          </button>
        </div>
      </div>
    </nav>
  )
}
