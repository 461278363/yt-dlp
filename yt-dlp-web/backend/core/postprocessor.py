from models.download import PostProcessorConfig


def build_postprocessors(config: PostProcessorConfig) -> list[dict[str, str]]:
    pps: list[dict[str, str]] = []

    if config.output_format and not config.audio_only:
        # 视频模式：通过 merge_output_format 设定容器格式（在 downloader 中处理）
        pps.append({
            'key': 'FFmpegVideoConvertor',
            'preferedformat': config.output_format,
        })

    if config.audio_only:
        pps.append({
            'key': 'FFmpegExtractAudio',
            'preferredcodec': config.audio_format,
        })

    if config.subtitle_enabled:
        pps.append({
            'key': 'FFmpegEmbedSubtitle',
        })

    if config.thumbnail_enabled:
        pps.append({
            'key': 'EmbedThumbnail',
        })

    return pps
