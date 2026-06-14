import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { useTheme } from '@/hooks/useTheme'
import { api } from '@/lib/api'
import { mapSettingsDtoToAppSettings } from '@/lib/mappers'
import Navbar from '@/components/Navbar'
import Home from '@/pages/Home'
import Download from '@/pages/Download'
import Settings from '@/pages/Settings'
import { useDownloadStore } from '@/store/downloadStore'

export default function App() {
  const { theme, toggleTheme } = useTheme()
  const {
    downloadTaskId,
    setDownloadError,
    setDownloadFilename,
    setDownloadProgress,
    setDownloadState,
    setSettingsError,
    setSettingsLoading,
    syncSettings,
  } = useDownloadStore()

  useEffect(() => {
    let active = true
    setSettingsLoading(true)
    setSettingsError(null)

    api.getConfig()
      .then((data) => {
        if (!active) return
        syncSettings(mapSettingsDtoToAppSettings(data))
      })
      .catch((err) => {
        if (!active) return
        setSettingsError(err instanceof Error ? err.message : '加载设置失败')
      })
      .finally(() => {
        if (active) setSettingsLoading(false)
      })

    return () => {
      active = false
    }
  }, [setSettingsError, setSettingsLoading, syncSettings])

  useEffect(() => {
    if (!downloadTaskId) return

    return api.subscribeProgress(downloadTaskId, {
      onEvent: (event) => {
        switch (event.type) {
          case 'state':
            setDownloadState(event.status)
            setDownloadFilename(event.filename ?? null)
            break
          case 'progress':
            setDownloadState(event.status)
            setDownloadProgress({
              progress: event.progress,
              speed: event.speed,
              eta: event.eta,
              filename: event.filename ?? null,
            })
            break
          case 'completed':
            setDownloadProgress({
              progress: 100,
              speed: null,
              eta: null,
              filename: event.filename ?? null,
            })
            setDownloadFilename(event.filename ?? null)
            setDownloadError(null)
            setDownloadState('completed')
            break
          case 'error':
            setDownloadError(event.error)
            setDownloadState('error')
            break
          case 'cancelled':
            setDownloadError(null)
            setDownloadState('cancelled')
            break
        }
      },
      onConnectionError: (error) => {
        const currentState = useDownloadStore.getState().downloadState
        if (currentState === 'completed' || currentState === 'error' || currentState === 'cancelled') {
          return
        }
        setDownloadError(error)
        setDownloadState('error')
      },
    })
  }, [downloadTaskId, setDownloadError, setDownloadFilename, setDownloadProgress, setDownloadState])

  return (
    <Router>
      <div className="app-shell transition-colors duration-300">
        <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute left-[6%] top-20 h-64 w-64 rounded-full bg-[var(--accent-glow)] blur-3xl opacity-90" />
          <div className="absolute right-[-6%] top-52 h-80 w-80 rounded-full bg-[var(--accent-secondary-glow)] blur-3xl opacity-70" />
          <div className="absolute bottom-[-10rem] left-1/2 h-[24rem] w-[24rem] -translate-x-1/2 rounded-full bg-[var(--hero-highlight)] blur-3xl opacity-70" />
        </div>
        <Navbar theme={theme} onToggleTheme={toggleTheme} />
        <main className="relative z-10 pb-10">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/download" element={<Download />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}
