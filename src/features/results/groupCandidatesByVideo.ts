import type { Candidate } from '../../api/types';

export interface VideoResultGroup {
  videoId: string;
  primaryFrame: Candidate;
  frames: Candidate[];
  bestRank: number;
  videoScore?: number;
  eventCoverage?: number;
  eventCount?: number;
  temporalMatch?: boolean;
}

const candidateTimestamp = (candidate: Candidate): number => {
  const timestamp = candidate.timestamp ?? candidate.metadata?.pts_time;
  return typeof timestamp === 'number' ? timestamp : Number.POSITIVE_INFINITY;
};

export function groupCandidatesByVideo(candidates: Candidate[]): VideoResultGroup[] {
  const groups = new Map<string, { primaryFrame: Candidate; frames: Candidate[]; bestRank: number }>();

  for (const candidate of candidates) {
    const existing = groups.get(candidate.video_id);
    if (existing) {
      existing.frames.push(candidate);
      existing.bestRank = Math.min(existing.bestRank, candidate.rank);
      continue;
    }

    groups.set(candidate.video_id, {
      primaryFrame: candidate,
      frames: [candidate],
      bestRank: candidate.rank,
    });
  }

  return Array.from(groups, ([videoId, group]) => ({
    videoId,
    primaryFrame: group.primaryFrame,
    bestRank: group.bestRank,
    frames: [...group.frames].sort((left, right) => {
      const timestampDifference = candidateTimestamp(left) - candidateTimestamp(right);
      return timestampDifference || left.frame_id - right.frame_id;
    }),
    videoScore: typeof group.primaryFrame.metadata?.video_score === 'number'
      ? group.primaryFrame.metadata.video_score
      : undefined,
    eventCoverage: typeof group.primaryFrame.metadata?.event_coverage === 'number'
      ? group.primaryFrame.metadata.event_coverage
      : undefined,
    eventCount: typeof group.primaryFrame.metadata?.event_count === 'number'
      ? group.primaryFrame.metadata.event_count
      : undefined,
    temporalMatch: group.primaryFrame.metadata?.temporal_match,
  })).sort((left, right) => {
    if (left.videoScore == null && right.videoScore == null) return 0;
    return (right.videoScore ?? -1) - (left.videoScore ?? -1);
  });
}
