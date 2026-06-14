import { create } from 'zustand'
import { DEFAULT_APP_SETTINGS, DEFAULT_DOWNLOAD_CONFIG, mapSettingsToDownloadConfig } from '@/lib/mappers'
import type {
  AppSettings,
  AudioFormat,
  DownloadConfig,
  DownloadState,
  HistoryRecord,
  TaskItem,
  VideoFormat,
  VideoInfo,
} from '@/types'

const PENDING_PARSE_KEY = 'yt-dlp-web:pending-parse'

function readPendingParseState(): { currentUrl: string; inputUrl: string; isParsing: boolean } {
  if (typeof window === 'undefined') {
    return { currentUrl: '', inputUrl: '', isParsing: false }
  }

  try {
    const raw = window.sessionStorage.getItem(PENDING_PARSE_KEY)
    if (!raw) return { currentUrl: '', inputUrl: '', isParsing: false }
    const parsed = JSON.parse(raw) as Partial<{ currentUrl: string; inputUrl: string; isParsing: boolean }>
    return {
      currentUrl: parsed.currentUrl ?? '',
      inputUrl: parsed.inputUrl ?? '',
      isParsing: parsed.isParsing === true,
    }
  } catch {
    return { currentUrl: '', inputUrl: '', isParsing: false }
  }
}

interface DownloadStore {
  currentUrl: string
  setCurrentUrl: (url: string) => void
  inputUrl: string
  setInputUrl: (url: string) => void
  selectedVideo: string | null
  setSelectedVideo: (id: string | null) => void
  selectedAudio: string | null
  setSelectedAudio: (id: string | null) => void
  config: DownloadConfig
  updateConfig: (partial: Partial<DownloadConfig>) => void
  reset: () => void

  settings: AppSettings | null
  settingsLoading: boolean
  settingsError: string | null
  syncSettings: (settings: AppSettings) => void
  setSettingsLoading: (loading: boolean) => void
  setSettingsError: (error: string | null) => void

  videoInfo: VideoInfo | null
  videoFormats: VideoFormat[]
  audioFormats: AudioFormat[]
  isParsing: boolean
  parseError: string | null
  clearParsedMedia: () => void
  setVideoInfo: (info: VideoInfo, vf: VideoFormat[], af: AudioFormat[]) => void
  setParsing: (p: boolean) => void
  setParseError: (e: string | null) => void

  downloadTaskId: string | null
  downloadFilename: string | null
  downloadProgress: number
  downloadSpeed: number | null
  downloadEta: number | null
  downloadState: DownloadState
  downloadError: string | null
  setDownloadTaskId: (id: string | null) => void
  setDownloadFilename: (filename: string | null) => void
  setDownloadProgress: (data: {
    progress: number
    speed: number | null
    eta: number | null
    filename?: string | null
  }) => void
  setDownloadState: (state: DownloadState) => void
  setDownloadError: (error: string | null) => void
  resetDownloadState: () => void

  history: HistoryRecord[]
  historyLoading: boolean
  historyError: string | null
  setHistory: (records: HistoryRecord[]) => void
  setHistoryLoading: (loading: boolean) => void
  setHistoryError: (error: string | null) => void

  taskList: TaskItem[]
  setTaskList: (tasks: TaskItem[]) => void
}
export const useDownloadStore = create<DownloadStore>((set) => ({
  ...readPendingParseState(),
  setCurrentUrl: (url) => set({ currentUrl: url }),
  inputUrl: readPendingParseState().inputUrl,
  setInputUrl: (url) => set({ inputUrl: url }),
  selectedVideo: null,
  setSelectedVideo: (id) => set({ selectedVideo: id }),
  selectedAudio: null,
  setSelectedAudio: (id) => set({ selectedAudio: id }),
  config: { ...DEFAULT_DOWNLOAD_CONFIG },
  updateConfig: (partial) =>
    set((state) => ({ config: { ...state.config, ...partial } })),
  settings: null,
  settingsLoading: false,
  settingsError: null,
  syncSettings: (settings) =>
    set((state) => ({
      settings,
      settingsError: null,
      config: mapSettingsToDownloadConfig(settings, state.config),
    })),
  setSettingsLoading: (loading) => set({ settingsLoading: loading }),
  setSettingsError: (error) => set({ settingsError: error }),
  reset: () =>
    set((state) => ({
      currentUrl: '',
      inputUrl: '',
      selectedVideo: null,
      selectedAudio: null,
      config: mapSettingsToDownloadConfig(state.settings ?? DEFAULT_APP_SETTINGS, state.config),
      videoInfo: null,
      videoFormats: [],
      audioFormats: [],
      isParsing: false,
      parseError: null,
      downloadTaskId: null,
      downloadFilename: null,
      downloadProgress: 0,
      downloadSpeed: null,
      downloadEta: null,
      downloadState: 'idle',
      downloadError: null,
    })),

  videoInfo: null,
  videoFormats: [],
  audioFormats: [],
  isParsing: readPendingParseState().isParsing,
  parseError: null,
  clearParsedMedia: () =>
    set({
      videoInfo: null,
      videoFormats: [],
      audioFormats: [],
      selectedVideo: null,
      selectedAudio: null,
    }),
  setVideoInfo: (info, vf, af) =>
    set({
      videoInfo: info,
      videoFormats: vf,
      audioFormats: af,
      selectedVideo: null,
      selectedAudio: null,
    }),
  setParsing: (p) => set({ isParsing: p }),
  setParseError: (e) => set({ parseError: e }),

  downloadTaskId: null,
  downloadFilename: null,
  downloadProgress: 0,
  downloadSpeed: null,
  downloadEta: null,
  downloadState: 'idle',
  downloadError: null,
  setDownloadTaskId: (id) => set({ downloadTaskId: id }),
  setDownloadFilename: (filename) => set({ downloadFilename: filename }),
  setDownloadProgress: (data) =>
    set((state) => ({
      downloadProgress: data.progress,
      downloadSpeed: data.speed,
      downloadEta: data.eta,
      downloadFilename: data.filename ?? state.downloadFilename,
    })),
  setDownloadState: (state) => set({ downloadState: state }),
  setDownloadError: (error) => set({ downloadError: error }),
  resetDownloadState: () =>
    set({
      downloadTaskId: null,
      downloadFilename: null,
      downloadProgress: 0,
      downloadSpeed: null,
      downloadEta: null,
      downloadState: 'idle',
      downloadError: null,
    }),

  history: [],
  historyLoading: false,
  historyError: null,
  setHistory: (records) => set({ history: records }),
  setHistoryLoading: (loading) => set({ historyLoading: loading }),
  setHistoryError: (error) => set({ historyError: error }),

  taskList: [],
  setTaskList: (tasks) => set({ taskList: tasks }),
}))
