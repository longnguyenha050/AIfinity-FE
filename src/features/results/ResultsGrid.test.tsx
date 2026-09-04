import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Candidate } from '../../api/types';
import { ResultsGrid } from './ResultsGrid';

const makeCandidate = (
  candidateId: string,
  videoId: string,
  frameId: number,
  timestamp: number,
  rank: number
): Candidate => ({
  candidate_id: candidateId,
  keyframe_id: `${videoId}/${frameId}`,
  video_id: videoId,
  frame_id: frameId,
  timestamp,
  source: 'visual',
  score: 1 - rank / 100,
  rank,
  metadata: {},
});

describe('ResultsGrid', () => {
  const candidates = [
    makeCandidate('cand_v1_100', 'L01_V001', 100, 8, 1),
    makeCandidate('cand_v1_50', 'L01_V001', 50, 3, 4),
    makeCandidate('cand_v2_300', 'L02_V002', 300, 12, 2),
  ];

  it('groups top videos and shows each selected video frame in timestamp order', () => {
    render(
      <ResultsGrid
        candidates={candidates}
        selectedCandidate={candidates[0]}
        onSelectCandidate={vi.fn()}
        onAcceptCandidate={vi.fn()}
        onRejectCandidate={vi.fn()}
      />
    );

    expect(screen.getByText('2 videos')).toBeInTheDocument();
    expect(screen.getByText('2 matching frames')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /video L01_V001/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const frame50 = screen.getByText(/Frame 50/);
    const frame100 = screen.getByText(/Frame 100/);
    expect(
      frame50.compareDocumentPosition(frame100) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Đóng danh sách frame/i }));
    fireEvent.click(screen.getByRole('button', { name: /video L02_V002/i }));
    expect(screen.getByText(/Frame 300/)).toBeInTheDocument();
    expect(screen.queryByText(/Frame 50/)).not.toBeInTheDocument();
  });

  it('keeps frame selection at candidate level', () => {
    const onSelectCandidate = vi.fn();
    render(
      <ResultsGrid
        candidates={candidates}
        selectedCandidate={candidates[0]}
        onSelectCandidate={onSelectCandidate}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /video L01_V001/i }));
    fireEvent.click(screen.getByText(/Frame 50/));
    expect(onSelectCandidate).toHaveBeenCalledWith(candidates[1]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('supports closing video frames dialog with Escape key when no candidate is selected', () => {
    render(
      <ResultsGrid
        candidates={candidates}
        selectedCandidate={null}
        onSelectCandidate={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /video L01_V001/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('skips the frames dialog when inspection has no database frames', () => {
    const unavailable = {
      ...makeCandidate('missing', 'L03_V003', 625, 25, 1),
      metadata: { exact_metadata_match: false },
    };
    const onSelectCandidate = vi.fn();

    render(
      <ResultsGrid
        candidates={[unavailable]}
        selectedCandidate={null}
        onSelectCandidate={onSelectCandidate}
        highlightMetadataMatches
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /video L03_V003/i }));

    expect(onSelectCandidate).toHaveBeenCalledWith(unavailable);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('also skips the frames dialog when inspection has database frames', () => {
    const available = {
      ...makeCandidate('available', 'L04_V004', 750, 30, 1),
      metadata: { exact_metadata_match: true },
    };
    const onSelectCandidate = vi.fn();

    render(
      <ResultsGrid
        candidates={[available]}
        selectedCandidate={null}
        onSelectCandidate={onSelectCandidate}
        highlightMetadataMatches
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /video L04_V004/i }));

    expect(onSelectCandidate).toHaveBeenCalledWith(available);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
