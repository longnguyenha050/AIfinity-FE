import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ResultsGrid } from './ResultsGrid';
import { Candidate } from '../../api/types';

describe('ResultsGrid Component', () => {
  const mockCandidates: Candidate[] = [
    {
      candidate_id: 'cand_v1_100',
      keyframe_id: 'v1/0100',
      video_id: 'L01_V001',
      frame_id: 100,
      timestamp: 4.0,
      source: 'visual',
      score: 0.92,
      final_score: 0.92,
      rank: 1,
      metadata: { watch_url: 'https://youtube.com/watch?v=abc123' },
    },
  ];

  it('renders candidates list properly', () => {
    const onSelectCandidate = vi.fn();
    render(
      <ResultsGrid
        candidates={mockCandidates}
        selectedCandidate={mockCandidates[0]}
        onSelectCandidate={onSelectCandidate}
        onAcceptCandidate={vi.fn()}
        onRejectCandidate={vi.fn()}
        acceptedIds={[]}
        rejectedIds={[]}
      />
    );

    expect(screen.getByText('L01_V001')).toBeInTheDocument();
    expect(screen.getByText('Backend rank')).toBeInTheDocument();
    expect(screen.getByText('Đang tải frame…')).toBeInTheDocument();
    const image = screen.getByRole('img');
    expect(image).toHaveAttribute(
      'src',
      '/api/v1/keyframes/L01_V001/100/image?image_revision=20260820'
    );
    fireEvent.error(image);
    expect(screen.getByText('Không tải được frame')).toBeInTheDocument();
  });
});
