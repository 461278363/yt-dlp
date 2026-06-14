import type { DownloadTaskStatus } from '@/lib/dto'

export interface VideoFormat {
  id: string
  url?: string
  resolution: string
  fps: number
  filesize: string
  tbr: string
  vcodec: string
  note: string
  hasAudio?: boolean
  protocol?: string
  height?: number
}

export interface AudioFormat {
  id: string
  url?: string
  bitrate: string
  filesize: string
  acodec: string
  note: string
}

export interface DownloadRecord {
  id: string
  title: string
  url: string
  filePath: string
  duration: string
  status: 'success' | 'failed'
  downloadedAt: string
}

export interface DownloadConfig {
  outputDir: string
  outputFormat: string
  filenameTemplate: string
  subtitleEnabled: boolean
  thumbnailEnabled: boolean
  audioOnly: boolean
}

export interface VideoInfo {
  id: string
  title: string
  description: string
  duration: string
  durationSeconds: number | null
  thumbnail: string | null
  webpageUrl: string
  previewUrl?: string
  uploader: string
  uploadDate: string
  viewCount: number | null
  likeCount: number | null
  subtitles: string[]
}

export interface HistoryRecord {
  id: number
  title: string
  url: string
  filePath: string
  fileSize: number | null
  duration: string
  thumbnail: string | null
  status: 'success' | 'failed'
  downloadedAt: string
}

export interface AppSettings {
  defaultOutputDir: string
  defaultFilenameTemplate: string
  maxConcurrentDownloads: number
  proxy: string | null
  cookiesFromBrowser: string | null
}

export interface TaskItem {
  id: string
  url: string
  status: DownloadTaskStatus
  progress: number
  speed: number | null
  eta: number | null
  filename: string | null
  error: string | null
}

export type DownloadState = 'idle' | DownloadTaskStatus
