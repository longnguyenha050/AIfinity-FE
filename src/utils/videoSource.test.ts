import { describe, it, expect } from 'vitest';
import { getR2VideoUrl } from './videoSource';

describe('getR2VideoUrl', () => {
  it('returns R2 URL for uploaded L28 video', () => {
    expect(getR2VideoUrl('L28_V001')).toBe('https://r2.huudung.codes/L28/L28_V001.mp4');
    expect(getR2VideoUrl('L28_V024')).toBe('https://r2.huudung.codes/L28/L28_V024.mp4');
  });

  it('returns null for videos not uploaded to R2', () => {
    expect(getR2VideoUrl('L21_V001')).toBeNull();
    expect(getR2VideoUrl('L28_V025')).toBeNull();
    expect(getR2VideoUrl(null)).toBeNull();
    expect(getR2VideoUrl(undefined)).toBeNull();
  });

  it('derives folder from the video_id prefix', () => {
    expect(getR2VideoUrl('L28_V010')).toBe('https://r2.huudung.codes/L28/L28_V010.mp4');
  });
});
