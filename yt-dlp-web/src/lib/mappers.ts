import type {
  AudioFormatDto,
  HistoryRecordDto,
  ParseResponseDto,
  SettingsDto,
  TaskItemDto,
  VideoFormatDto,
} from '@/lib/dto'
import type {
  AppSettings,
  AudioFormat,
  DownloadConfig,
  HistoryRecord,
  TaskItem,
  VideoFormat,
  VideoInfo,
} from '@/types'

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultOutputDir: '~/Desktop/yt-dlp/downloads',
  defaultFilenameTemplate: '%(title)s-%(id)s.%(ext)s',
  maxConcurrentDownloads: 3,
  proxy: null,
  cookiesFromBrowser: null,
}

export const DEFAULT_DOWNLOAD_CONFIG: DownloadConfig = {
  outputDir: DEFAULT_APP_SETTINGS.defaultOutputDir,
  outputFormat: 'mp4',
  filenameTemplate: DEFAULT_APP_SETTINGS.defaultFilenameTemplate,
  subtitleEnabled: false,
  thumbnailEnabled: false,
  audioOnly: false,
}

export function mapSettingsDtoToAppSettings(dto: SettingsDto): AppSettings {
  return {
    defaultOutputDir: dto.default_output_dir,
    defaultFilenameTemplate: dto.default_filename_template,
    maxConcurrentDownloads: dto.max_concurrent_downloads,
    proxy: dto.proxy,
    cookiesFromBrowser: dto.cookies_from_browser,
  }
}

export function mapAppSettingsToSettingsDto(settings: AppSettings): SettingsDto {
  return {
    default_output_dir: settings.defaultOutputDir,
    default_filename_template: settings.defaultFilenameTemplate,
    max_concurrent_downloads: settings.maxConcurrentDownloads,
    proxy: settings.proxy,
    cookies_from_browser: settings.cookiesFromBrowser,
  }
}

export function mapSettingsToDownloadConfig(
  settings: AppSettings,
  existing?: Partial<DownloadConfig>,
): DownloadConfig {
  return {
    outputDir: settings.defaultOutputDir,
    outputFormat: existing?.outputFormat ?? DEFAULT_DOWNLOAD_CONFIG.outputFormat,
    filenameTemplate: settings.defaultFilenameTemplate,
    subtitleEnabled: existing?.subtitleEnabled ?? DEFAULT_DOWNLOAD_CONFIG.subtitleEnabled,
    thumbnailEnabled: existing?.thumbnailEnabled ?? DEFAULT_DOWNLOAD_CONFIG.thumbnailEnabled,
    audioOnly: existing?.audioOnly ?? DEFAULT_DOWNLOAD_CONFIG.audioOnly,
  }
}

export function mapParseResponse(dto: ParseResponseDto): {
  info: VideoInfo
  videoFormats: VideoFormat[]
  audioFormats: AudioFormat[]
} {
  return {
    info: {
      id: dto.id,
      title: dto.title,
      description: dto.description,
      duration: dto.duration,
      durationSeconds: dto.duration_seconds,
      thumbnail: dto.thumbnail,
      webpageUrl: dto.webpage_url,
      previewUrl: dto.preview_url,
      uploader: dto.uploader,
      uploadDate: dto.upload_date,
      viewCount: dto.view_count,
      likeCount: dto.like_count,
      subtitles: dto.subtitles,
    },
    videoFormats: dto.video_formats.map(mapVideoFormatDto),
    audioFormats: dto.audio_formats.map(mapAudioFormatDto),
  }
}

export function mapHistoryRecords(records: HistoryRecordDto[]): HistoryRecord[] {
  return records.map((record) => ({
    id: record.id,
    title: record.title,
    url: record.url,
    filePath: record.file_path,
    fileSize: record.file_size,
    duration: record.duration,
    thumbnail: record.thumbnail,
    status: record.status,
    downloadedAt: record.downloaded_at,
  }))
}

export function mapTaskItems(tasks: TaskItemDto[]): TaskItem[] {
  return tasks.map((task) => ({ ...task }))
}

function mapVideoFormatDto(dto: VideoFormatDto): VideoFormat {
  return { ...dto }
}

function mapAudioFormatDto(dto: AudioFormatDto): AudioFormat {
  return { ...dto }
}
