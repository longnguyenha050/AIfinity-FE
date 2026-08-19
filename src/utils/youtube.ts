/**
 * Helper to parse YouTube video ID from various YouTube URL formats.
 * Supported formats:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 */
export function getYouTubeVideoId(urlStr?: string | null): string | null {
  if (!urlStr || typeof urlStr !== 'string') return null;

  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.toLowerCase();

    if (hostname.includes('youtube.com')) {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v');
        return v && v.trim().length > 0 ? v.trim() : null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        const parts = parsed.pathname.split('/');
        const id = parts[2];
        return id && id.trim().length > 0 ? id.trim() : null;
      }
    } else if (hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      return id && id.trim().length > 0 ? id.trim() : null;
    }
  } catch {
    return null;
  }

  return null;
}

export function getYouTubeThumbnailUrl(urlStr?: string | null): string | null {
  const videoId = getYouTubeVideoId(urlStr);
  return videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg` : null;
}
