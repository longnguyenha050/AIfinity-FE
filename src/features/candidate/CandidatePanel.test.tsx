import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CandidatePanel } from './CandidatePanel';
import { Candidate } from '../../api/types';

vi.mock('../../api/client', () => ({
  api: { getKeyframeNeighbors: vi.fn(() => new Promise(() => undefined)) },
  getKeyframeImageUrl: (vid: string, fid: number) => `/api/v1/keyframes/${vid}/${fid}/image`,
  withFreshKeyframeImageUrl: (url: string) => url,
}));

describe('CandidatePanel Component', () => {
  const mockCand: Candidate = {
    candidate_id: 'cand_1',
    keyframe_id: 'L01_V001/0100',
    video_id: 'L01_V001',
    frame_id: 100,
    timestamp: 4.0,
    source: 'visual',
    score: 0.95,
    rank: 1,
  };

  it('renders localized candidate details and tabs', () => {
    render(
      <CandidatePanel
        candidate={mockCand}
        onClose={vi.fn()}
        onSelectFrame={vi.fn()}
        onAddToSubmission={vi.fn()}
        isSubmitted={false}
      />
    );

    expect(screen.getByText('L01_V001')).toBeInTheDocument();
    expect(screen.getByText('Điểm số')).toBeInTheDocument();
    expect(screen.getByText('95.0%')).toBeInTheDocument();
  });
});
