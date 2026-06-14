from yt_dlp import YoutubeDL

from core.settings import load_app_config, load_cookies_option, load_proxy_option


def extract_video_info(url: str, options: dict = None) -> dict:
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': False,
        'skip_download': True,
        'socket_timeout': 30,
    }
    config = load_app_config()
    cookies = load_cookies_option(config)
    if cookies:
        ydl_opts['cookiesfrombrowser'] = cookies
    ydl_opts.update(load_proxy_option(config))
    if options:
        ydl_opts.update(options)
    try:
        with YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            return _normalize_info(info)
    except Exception as e:
        raise ValueError(f"解析失败: {str(e)}")


def _normalize_info(info: dict) -> dict:
    formats = info.get('formats', [])
    video_formats = []
    audio_formats = []
    preview_url = ''

    for fmt in formats:
        vcodec = fmt.get('vcodec', 'none')
        acodec = fmt.get('acodec', 'none')

        if vcodec != 'none' and acodec == 'none':
            video_formats.append({
                'id': fmt['format_id'],
                'url': fmt.get('url', ''),
                'resolution': f"{fmt.get('width', '?')}x{fmt.get('height', '?')}",
                'fps': fmt.get('fps') or 0,
                'filesize': _human_size(fmt.get('filesize')),
                'tbr': f"{fmt.get('tbr', 0):.0f}k",
                'vcodec': vcodec,
                'note': fmt.get('format_note', ''),
            })
        elif acodec != 'none' and vcodec == 'none':
            audio_formats.append({
                'id': fmt['format_id'],
                'url': fmt.get('url', ''),
                'bitrate': f"{fmt.get('abr', 0):.0f}kbps",
                'filesize': _human_size(fmt.get('filesize')),
                'acodec': acodec,
                'note': fmt.get('format_note', ''),
            })

    for fmt in formats:
        vc = fmt.get('vcodec', 'none')
        ac = fmt.get('acodec', 'none')
        if vc != 'none' and ac != 'none':
            video_formats.append({
                'id': fmt['format_id'],
                'url': fmt.get('url', ''),
                'resolution': f"{fmt.get('width', '?')}x{fmt.get('height', '?')}",
                'fps': fmt.get('fps') or 0,
                'filesize': _human_size(fmt.get('filesize')),
                'tbr': f"{fmt.get('tbr', 0):.0f}k",
                'vcodec': vc,
                'note': f"{fmt.get('format_note', '')} (含音频)",
            })

    best_height = 0
    for fmt in formats:
        url = fmt.get('url', '')
        height = fmt.get('height') or 0
        if url and 0 < height <= 1080 and height > best_height:
            best_height = height
            preview_url = url

    if not preview_url:
        for fmt in formats:
            url = fmt.get('url', '')
            if url:
                preview_url = url
                break

    subtitle_languages = _collect_subtitle_languages(info)

    return {
        'id': info.get('id', ''),
        'title': info.get('title', ''),
        'description': info.get('description', ''),
        'duration': _format_duration(info.get('duration')),
        'duration_seconds': info.get('duration'),
        'thumbnail': info.get('thumbnail') or None,
        'webpage_url': info.get('webpage_url', ''),
        'preview_url': preview_url,
        'uploader': info.get('uploader', ''),
        'upload_date': info.get('upload_date', ''),
        'view_count': info.get('view_count'),
        'like_count': info.get('like_count'),
        'video_formats': video_formats,
        'audio_formats': audio_formats,
        'subtitles': subtitle_languages,
    }


def _collect_subtitle_languages(info: dict) -> list[str]:
    languages: set[str] = set()
    for key in ('subtitles', 'automatic_captions'):
        tracks = info.get(key) or {}
        if isinstance(tracks, dict):
            languages.update(tracks.keys())
    return sorted(languages)


def _human_size(size):
    if not size:
        return '--'
    for unit in ['B', 'KiB', 'MiB', 'GiB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} GiB"


def _format_duration(seconds):
    if not seconds:
        return '--:--'
    h, r = divmod(int(seconds), 3600)
    m, s = divmod(r, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"
