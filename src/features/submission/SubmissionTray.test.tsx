import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SubmissionTray } from './SubmissionTray';
import { Candidate } from '../../api/types';

describe('SubmissionTray Component', () => {
  const mockSubmissions: Candidate[] = [
    {
      candidate_id: 'cand_1',
      keyframe_id: 'L01_V001/0100',
      video_id: 'L01_V001',
      frame_id: 100,
      timestamp: 4.0,
      source: 'visual',
      score: 0.95,
      rank: 1,
    },
  ];

  it('renders submission drawer with candidate items', () => {
    render(
      <SubmissionTray
        isOpen={true}
        onClose={vi.fn()}
        submissionList={mockSubmissions}
        onRemoveCandidate={vi.fn()}
        onClearAll={vi.fn()}
      />
    );

    expect(screen.getByText('Submission Tray')).toBeInTheDocument();
    expect(screen.getByText('L01_V001')).toBeInTheDocument();
  });
});
