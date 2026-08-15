import { describe, it, expect } from 'vitest';
import { getYouTubeThumbnailUrl, getYouTubeVideoId } from '../utils/youtube';

describe('getYouTubeVideoId', () => {
  it('parses standard watch URL', () => {
    expect(getYouTubeVideoId('https://www.youtube.com/watch?v=jRmRk5Fhfnk')).toBe('jRmRk5Fhfnk');
  });

  it('parses short youtu.be URL', () => {
    expect(getYouTubeVideoId('https://youtu.be/jRmRk5Fhfnk')).toBe('jRmRk5Fhfnk');
  });

  it('parses embed URL', () => {
    expect(getYouTubeVideoId('https://www.youtube.com/embed/jRmRk5Fhfnk')).toBe('jRmRk5Fhfnk');
  });

  it('returns null for invalid or non-YouTube URLs', () => {
    expect(getYouTubeVideoId(null)).toBeNull();
    expect(getYouTubeVideoId('')).toBeNull();
    expect(getYouTubeVideoId('https://example.com/watch?v=123')).toBeNull();
    expect(getYouTubeVideoId('not a url')).toBeNull();
  });

  it('builds a 16:9 thumbnail URL', () => {
    expect(getYouTubeThumbnailUrl('https://youtube.com/watch?v=abc123')).toBe(
      'https://i.ytimg.com/vi/abc123/mqdefault.jpg'
    );
    expect(getYouTubeThumbnailUrl('invalid')).toBeNull();
  });
});
