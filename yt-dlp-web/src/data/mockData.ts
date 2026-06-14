import type { VideoFormat, AudioFormat, DownloadRecord } from '@/types'

export const mockVideoFormats: VideoFormat[] = [
  { id: '137', resolution: '1920x1080', fps: 30, filesize: '285.3 MiB', tbr: '4500k', vcodec: 'avc1.640028', note: '1080p' },
  { id: '136', resolution: '1280x720', fps: 30, filesize: '142.1 MiB', tbr: '2500k', vcodec: 'avc1.4d401f', note: '720p' },
  { id: '135', resolution: '854x480', fps: 30, filesize: '68.5 MiB', tbr: '1200k', vcodec: 'avc1.4d401e', note: '480p' },
  { id: '134', resolution: '640x360', fps: 30, filesize: '35.2 MiB', tbr: '600k', vcodec: 'avc1.4d401e', note: '360p' },
  { id: '298', resolution: '1920x1080', fps: 60, filesize: '412.8 MiB', tbr: '6800k', vcodec: 'avc1.640028', note: '1080p60' },
  { id: '299', resolution: '1920x1080', fps: 60, filesize: '523.1 MiB', tbr: '8500k', vcodec: 'vp9', note: '1080p60 HDR' },
]

export const mockAudioFormats: AudioFormat[] = [
  { id: '140', bitrate: '128kbps', filesize: '8.2 MiB', acodec: 'mp4a.40.2', note: 'AAC 128k' },
  { id: '141', bitrate: '256kbps', filesize: '16.5 MiB', acodec: 'mp4a.40.2', note: 'AAC 256k' },
  { id: '251', bitrate: '160kbps', filesize: '10.1 MiB', acodec: 'opus', note: 'Opus 160k' },
  { id: '250', bitrate: '70kbps', filesize: '4.5 MiB', acodec: 'opus', note: 'Opus 70k' },
  { id: '249', bitrate: '50kbps', filesize: '3.2 MiB', acodec: 'opus', note: 'Opus 50k' },
]

export const mockHistory: DownloadRecord[] = [
  {
    id: '1',
    title: '【4K】绝美自然风光纪录片 - 生命的奇迹',
    url: 'https://youtube.com/watch?v=abc123',
    filePath: '~/Downloads/videos/生命的奇迹.mp4',
    duration: '45:32',
    status: 'success',
    downloadedAt: '2026-05-18 14:30',
  },
  {
    id: '2',
    title: 'React 19 新特性全面解析教程',
    url: 'https://youtube.com/watch?v=def456',
    filePath: '~/Downloads/videos/React19教程.mp4',
    duration: '28:15',
    status: 'success',
    downloadedAt: '2026-05-17 09:20',
  },
  {
    id: '3',
    title: 'Taylor Swift - Love Story (Official Music Video)',
    url: 'https://youtube.com/watch?v=ghi789',
    filePath: '~/Downloads/videos/Love_Story.mp4',
    duration: '4:02',
    status: 'failed',
    downloadedAt: '2026-05-16 22:10',
  },
  {
    id: '4',
    title: '机器学习入门 - 线性回归详解（全程干货）',
    url: 'https://youtube.com/watch?v=jkl012',
    filePath: '~/Downloads/videos/机器学习_线性回归.mp4',
    duration: '1:12:48',
    status: 'success',
    downloadedAt: '2026-05-15 16:45',
  },
  {
    id: '5',
    title: '【BBC纪录片】蓝色星球第二季 - 第一集',
    url: 'https://youtube.com/watch?v=mno345',
    filePath: '~/Downloads/videos/蓝色星球_S02E01.mp4',
    duration: '58:20',
    status: 'success',
    downloadedAt: '2026-05-14 11:00',
  },
]

export const mockVideoInfo = {
  title: '【4K】绝美自然风光纪录片 - 生命的奇迹',
  duration: '45:32',
  thumbnail: 'https://picsum.photos/seed/nature/1280/720',
}