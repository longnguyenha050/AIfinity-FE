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

    expect(screen.getAllByText('L01_V001').length).toBeGreaterThan(0);
    expect(screen.getByText('Điểm số')).toBeInTheDocument();
    expect(screen.getByText('95.0%')).toBeInTheDocument();
  });

  it('renders all sections simultaneously in side-by-side unified inspector without needing tab clicks', () => {
    const richCand: Candidate = {
      candidate_id: 'cand_rich',
      keyframe_id: 'L05_V020/1425',
      video_id: 'L05_V020',
      frame_id: 1425,
      timestamp: 57.0,
      source: 'caption',
      score: 0.88,
      rank: 2,
      metadata: {
        caption: {
          caption: 'Một con đập lớn đang xả nước trong ngày mưa',
          scene: ['khu vực đập nước'],
          actions: ['xả nước'],
        },
        ocr: {
          ocr_concat: 'HYDROPOWER DAM 2026',
        },
        object: {
          objects_list: ['dam', 'water', 'spillway'],
        },
        retrieval_backend: 'caption',
        embedding_model: 'qwen3-vl',
      },
    };

    render(
      <CandidatePanel
        candidate={richCand}
        onClose={vi.fn()}
        onSelectFrame={vi.fn()}
        onAddToSubmission={vi.fn()}
        isSubmitted={false}
      />
    );

    // Score & Rank
    expect(screen.getByText('88.0%')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();

    // Captions & semantics (directly visible without tab switching)
    expect(screen.getByText('Một con đập lớn đang xả nước trong ngày mưa')).toBeInTheDocument();
    expect(screen.getByText('khu vực đập nước')).toBeInTheDocument();
    expect(screen.getByText('xả nước')).toBeInTheDocument();

    // OCR text (directly visible)
    expect(screen.getByText('HYDROPOWER DAM 2026')).toBeInTheDocument();

    // Objects (directly visible)
    expect(screen.getByText('dam')).toBeInTheDocument();
    expect(screen.getByText('spillway')).toBeInTheDocument();

    // Metadata
    expect(screen.getAllByText('L05_V020').length).toBeGreaterThan(0);
    expect(screen.getByText('57s')).toBeInTheDocument();
  });

  it('safely parses stringified JSON metadata and extracts caption, scene, relations, and objects_list', () => {
    const stringifiedJsonCand: Candidate = {
      candidate_id: 'cand_json',
      keyframe_id: 'L28_V020/2160',
      video_id: 'L28_V020',
      frame_id: 2160,
      timestamp: 86.4,
      source: 'visual',
      score: 0.91,
      rank: 1,
      metadata: {
        caption: JSON.stringify({
          scene: 'satellite map of a river delta region',
          actions: [],
          relations: ['Kênh Rạch Sỏi runs diagonally from bottom-left to top-center', 'Sông Hậu flows horizontally near center-right'],
          unique_clues: ['orange diagonal line highlights Kênh Rạch Sỏi', 'green vegetation covers most land area'],
          objects_list: ['map', 'river', 'road', 'text labels', 'vegetation', 'water body', 'city names'],
          caption: 'Satellite map showing rivers, roads, and cities in a green delta region with an orange highlighted canal.',
        }),
        retrieval_backend: 'visual',
      },
    };

    render(
      <CandidatePanel
        candidate={stringifiedJsonCand}
        onClose={vi.fn()}
        onSelectFrame={vi.fn()}
        onAddToSubmission={vi.fn()}
        isSubmitted={false}
      />
    );

    // 1. Main caption text is cleanly extracted (not raw JSON string)
    expect(screen.getByText('Satellite map showing rivers, roads, and cities in a green delta region with an orange highlighted canal.')).toBeInTheDocument();
    expect(screen.queryByText(/\{ "scene":/i)).not.toBeInTheDocument();

    // 2. Structured semantics are extracted
    expect(screen.getByText('satellite map of a river delta region')).toBeInTheDocument();
    expect(screen.getByText('Kênh Rạch Sỏi runs diagonally from bottom-left to top-center')).toBeInTheDocument();
    expect(screen.getByText('orange diagonal line highlights Kênh Rạch Sỏi')).toBeInTheDocument();

    // 3. Objects list is extracted from the JSON and rendered under Objects
    expect(screen.getByText('map')).toBeInTheDocument();
    expect(screen.getByText('river')).toBeInTheDocument();
    expect(screen.getByText('road')).toBeInTheDocument();
    expect(screen.getByText('text labels')).toBeInTheDocument();
    expect(screen.getByText('city names')).toBeInTheDocument();
    expect(screen.getByText('7 items')).toBeInTheDocument();
  });

  it('renders modal dialog with navigation controls and keyboard shortcuts', () => {
    const onClose = vi.fn();
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onAdd = vi.fn();

    const { unmount } = render(
      <CandidatePanel
        candidate={mockCand}
        onClose={onClose}
        onSelectFrame={vi.fn()}
        onAddToSubmission={onAdd}
        isSubmitted={false}
        onPrevCandidate={onPrev}
        onNextCandidate={onNext}
        candidateIndex={1}
        totalCandidates={5}
      />
    );

    // 1. Modal dialog accessibility role
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Candidate 2 / 5')).toBeInTheDocument();

    // 2. Navigation buttons
    const prevButton = screen.getByLabelText('Candidate trước');
    const nextButton = screen.getByLabelText('Candidate sau');
    expect(prevButton).not.toBeDisabled();
    expect(nextButton).not.toBeDisabled();

    prevButton.click();
    expect(onPrev).toHaveBeenCalledTimes(1);

    nextButton.click();
    expect(onNext).toHaveBeenCalledTimes(1);

    // 3. Keyboard shortcuts (Escape, ArrowLeft, ArrowRight, Enter)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(onPrev).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(onNext).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onAdd).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
  });
});
