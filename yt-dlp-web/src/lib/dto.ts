export type DownloadTaskStatus =
  | 'waiting'
  | 'preparing'
  | 'downloading'
  | 'post_processing'
  | 'completed'
  | 'error'
  | 'cancelled'

export interface ParseResponseDto {
  id: string
  title: string
  description: string
  duration: string
  duration_seconds: number | null
  thumbnail: string | null
  webpage_url: string
  preview_url: string
  uploader: string
  upload_date: string
  view_count: number | null
  like_count: number | null
  video_formats: VideoFormatDto[]
  audio_formats: AudioFormatDto[]
  subtitles: string[]
}

export interface VideoFormatDto {
  id: string
  url?: string
  resolution: string
  fps: number
  filesize: string
  tbr: string
  vcodec: string
  note: string
}

export interface AudioFormatDto {
  id: string
  url?: string
  bitrate: string
  filesize: string
  acodec: string
  note: string
}

export interface HistoryRecordDto {
  id: number
  title: string
  url: string
  file_path: string
  file_size: number | null
  duration: string
  thumbnail: string | null
  status: 'success' | 'failed'
  downloaded_at: string
}

export interface HistoryResponseDto {
  records: HistoryRecordDto[]
  total: number
}

export interface SettingsDto {
  default_output_dir: string
  default_filename_template: string
  max_concurrent_downloads: number
  proxy: string | null
  cookies_from_browser: string | null
}

export interface StartDownloadRequestDto {
  url: string
  video_format_id: string
  output_dir: string
  filename_template: string
  audio_only: boolean
  audio_format?: string
  subtitle_enabled?: boolean
  subtitle_languages?: string[]
  thumbnail_enabled?: boolean
  output_format?: string
}

export interface StartDownloadResponseDto {
  task_id: string
  status: 'waiting'
}

export interface TaskItemDto {
  id: string
  url: string
  status: DownloadTaskStatus
  progress: number
  speed: number | null
  eta: number | null
  filename: string | null
  error: string | null
}

export interface DownloadStateEventDto {
  type: 'state'
  task_id: string
  status: 'waiting' | 'preparing' | 'post_processing'
  filename?: string | null
}

export interface DownloadProgressEventDto {
  type: 'progress'
  task_id: string
  status: 'downloading'
  progress: number
  speed: number | null
  eta: number | null
  filename?: string | null
  downloaded_bytes?: number | null
  total_bytes?: number | null
}

export interface DownloadCompletedEventDto {
  type: 'completed'
  task_id: string
  status: 'completed'
  filename?: string | null
}

export interface DownloadErrorEventDto {
  type: 'error'
  task_id: string
  status: 'error'
  error: string
}

export interface DownloadCancelledEventDto {
  type: 'cancelled'
  task_id: string
  status: 'cancelled'
}

export type DownloadEventDto =
  | DownloadStateEventDto
  | DownloadProgressEventDto
  | DownloadCompletedEventDto
  | DownloadErrorEventDto
  | DownloadCancelledEventDto
