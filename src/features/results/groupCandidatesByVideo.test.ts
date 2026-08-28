import { describe, expect, it } from 'vitest';
import type { Candidate } from '../../api/types';
import { groupCandidatesByVideo } from './groupCandidatesByVideo';

const candidate = (
  candidateId: string,
  videoId: string,
  frameId: number,
  timestamp: number,
  rank: number
): Candidate => ({
  candidate_id: candidateId,
  keyframe_id: candidateId,
  video_id: videoId,
  frame_id: frameId,
  timestamp,
  source: 'visual',
  score: 1,
  rank,
});

describe('groupCandidatesByVideo', () => {
  it('preserves top-video order and sorts every frame by timestamp', () => {
    const groups = groupCandidatesByVideo([
      candidate('v2-late', 'V002', 20, 20, 1),
      candidate('v1-only', 'V001', 10, 10, 2),
      candidate('v2-early', 'V002', 5, 5, 3),
    ]);

    expect(groups.map((group) => group.videoId)).toEqual(['V002', 'V001']);
    expect(groups[0].primaryFrame.candidate_id).toBe('v2-late');
    expect(groups[0].frames.map((frame) => frame.candidate_id)).toEqual([
      'v2-early',
      'v2-late',
    ]);
  });

  it('sorts top videos by multi-event video score when available', () => {
    const lower = candidate('lower', 'V001', 1, 1, 1);
    lower.metadata = { video_score: 0.6, event_coverage: 0.5, event_count: 2 };
    const higher = candidate('higher', 'V002', 2, 2, 2);
    higher.metadata = { video_score: 0.9, event_coverage: 1, event_count: 2 };

    const groups = groupCandidatesByVideo([lower, higher]);

    expect(groups.map((group) => group.videoId)).toEqual(['V002', 'V001']);
    expect(groups[0].eventCoverage).toBe(1);
  });
});
