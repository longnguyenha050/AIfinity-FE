import { describe, expect, it } from 'vitest';
import { parseFrameReferences, resolveFrameTimestamp, resolveInspectionVideoId } from './InspectionPage';

describe('parseFrameReferences', () => {
  it('parses and de-duplicates submission lines', () => {
    expect(parseFrameReferences('L25_V001,1250\nL25_V007,28719\nL25_V001,1250')).toEqual([
      { videoId: 'L25_V001', frameId: 1250, keyframeIndex: undefined },
      { videoId: 'L25_V007', frameId: 28719, keyframeIndex: undefined },
    ]);
  });

  it('parses a CSV with named columns', () => {
    expect(parseFrameReferences('rank,video_id,frame_id,keyframe_index\n1,L25_V001,1250,25')).toEqual([
      { videoId: 'L25_V001', frameId: 1250, keyframeIndex: 25 },
    ]);
  });

  it('ignores extra columns in headerless submission output', () => {
    expect(parseFrameReferences([
      'L25_V012,14400,"20"',
      'L25_V012,14401,"20"',
      'L25_V012,14402,"20"',
    ].join('\n'))).toEqual([
      { videoId: 'L25_V012', frameId: 14400, keyframeIndex: undefined },
      { videoId: 'L25_V012', frameId: 14401, keyframeIndex: undefined },
      { videoId: 'L25_V012', frameId: 14402, keyframeIndex: undefined },
    ]);
  });
});

describe('resolveFrameTimestamp', () => {
  it('keeps the indexed keyframe timestamp instead of recalculating it from FPS', () => {
    expect(resolveFrameTimestamp(18.24, 500, 25)).toBe(18.24);
  });

  it('falls back to frame/FPS when the indexed timestamp is missing', () => {
    expect(resolveFrameTimestamp(null, 500, 25)).toBe(20);
  });
});

describe('resolveInspectionVideoId', () => {
  it.each([
    ['L26_V001', 'L26a_V001'],
    ['L26_V099', 'L26a_V099'],
    ['L26_V100', 'L26b_V100'],
    ['L26_V199', 'L26b_V199'],
    ['L26_V200', 'L26c_V200'],
    ['L26_V300', 'L26d_V300'],
    ['L26_V400', 'L26e_V400'],
    ['L26_V499', 'L26e_V499'],
  ])('maps %s to its indexed split alias', (input, expected) => {
    expect(resolveInspectionVideoId(input)).toBe(expected);
  });

  it('keeps existing aliases and other batches unchanged', () => {
    expect(resolveInspectionVideoId('L26a_V078')).toBe('L26a_V078');
    expect(resolveInspectionVideoId('L25_V078')).toBe('L25_V078');
  });

  it('applies the alias while parsing inspection input', () => {
    expect(parseFrameReferences('L26_V078,14400')).toEqual([
      { videoId: 'L26a_V078', frameId: 14400, keyframeIndex: undefined },
    ]);
  });
});
