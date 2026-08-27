import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VideoScopedResult } from '../../api/types';
import { api } from '../../api/client';
import { ScopedResultsPanel } from './ScopedResultsPanel';

beforeEach(() => {
  vi.restoreAllMocks();
});

const makeResult = (frames: Array<{ frame: number; timestamp: number; rank: number }>): VideoScopedResult => ({
  query_id: 'q1',
  video_id: 'L25_V007',
  scope: 'video',
  cache_status: 'miss',
  video_duration_seconds: 2734,
  results: frames.map((f) => ({
    video_id: 'L25_V007',
    frame_id: f.frame,
    score: 1 - f.rank / 100,
    timestamp: f.timestamp,
    rank: f.rank,
    metadata: {},
  })),
  trace: {
    scope: 'video',
    query_id: 'q1',
    video_id: 'L25_V007',
    retrieval_config: {},
    cache_status: 'miss',
    started_at: '2026-01-01T00:00:00Z',
    completed_at: '2026-01-01T00:00:05Z',
    duration_ms: 5000,
    engine_traces: [],
    fusion: { rrf_k: 60, weights: {}, source_counts: {}, input_frames: 0, output_frames: 0 },
    rerank: { mode: 'off', latency_ms: 0, input_frames: 0, output_frames: 0 },
    candidate_counts: { retrieved_by_engine: {}, fused_unique_frames: 0, reranked_frames: 0 },
  },
});

describe('ScopedResultsPanel', () => {
  it('shows the deep-retrieve button and runs the API', async () => {
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(makeResult([
      { frame: 100, timestamp: 11.2, rank: 1 },
    ]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);

    expect(screen.getByRole('button', { name: /Chạy tìm sâu/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    await waitFor(() => {
      expect(api.retrieveVideoScoped).toHaveBeenCalledWith('q1', 'L25_V007');
    });
    expect(await screen.findByText(/keyframe sắp theo thời gian/i)).toBeInTheDocument();
  });

  it('sorts frames by timestamp ascending and colors rank #1 greener than low rank', async () => {
    // Backend returns rank order; the panel must re-display chronologically.
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(makeResult([
      { frame: 300, timestamp: 1079.5, rank: 1 },
      { frame: 200, timestamp: 54.4, rank: 2 },
      { frame: 100, timestamp: 11.2, rank: 3 },
    ]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    // Wait for the three cards to render.
    await screen.findByText(/Frame 300/);

    // Chronological order: Frame 100 (11s) appears before Frame 200 (54s),
    // which appears before Frame 300 (1079s).
    const frame100 = screen.getByText(/Frame 100/);
    const frame200 = screen.getByText(/Frame 200/);
    const frame300 = screen.getByText(/Frame 300/);
    expect(
      frame100.compareDocumentPosition(frame200) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      frame200.compareDocumentPosition(frame300) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Rank color: the wrapper of rank #1 gets a stronger green borderLeft than
    // the wrapper of the lowest rank. Only the panel wrappers carry an inline
    // border-left, so query them directly (ResultCard has its own .relative).
    const alphaOfFrame = (frameId: number) => {
      const wrapper = Array.from(
        document.querySelectorAll<HTMLElement>('div[style*="border-left"]')
      ).find((el) => el.textContent?.includes(`Frame ${frameId}`));
      // jsdom serializes alpha=1 as rgb(...) and partial alpha as rgba(..., a).
      const match = /rgba?\(\s*22,\s*163,\s*74(?:,\s*([\d.]+)\s*)?\)/.exec(
        wrapper?.style.borderLeft ?? ''
      );
      return match ? (match[1] != null ? parseFloat(match[1]) : 1) : 0;
    };
    expect(alphaOfFrame(300)).toBeGreaterThan(alphaOfFrame(100));

    // The rank legend labels both ends of the gradient.
    expect(screen.getByText('cao')).toBeInTheDocument();
    expect(screen.getByText('thấp')).toBeInTheDocument();
  });

  it('shows the empty state when the video has no matching frames', async () => {
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(makeResult([]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    await waitFor(() => {
      expect(screen.getByText(/Không tìm thấy keyframe phù hợp/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/keyframe sắp theo thời gian/i)).not.toBeInTheDocument();
  });

  it('renders a trace panel with engine details when toggled', async () => {
    const result = makeResult([{ frame: 100, timestamp: 11.2, rank: 1 }]);
    result.trace.engine_traces = [
      {
        engine: 'visual',
        retrieval_mode: 'live',
        engine_latency_ms: 2500,
        result_count: 50,
        database: 'qdrant:embeddings[siglip2]',
      },
    ];
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(result);

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    await screen.findByText(/keyframe sắp theo thời gian/i);
    fireEvent.click(screen.getByRole('button', { name: /Xem trace/i }));
    expect(screen.getByText(/qdrant:embeddings\[siglip2\]/i)).toBeInTheDocument();
    expect(screen.getByText('cache:')).toBeInTheDocument();
    expect(screen.getByText('miss')).toBeInTheDocument();
  });
});
