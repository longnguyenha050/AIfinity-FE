import { describe, expect, it } from 'vitest';
import { parseFrameReferences } from './InspectionPage';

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
});
