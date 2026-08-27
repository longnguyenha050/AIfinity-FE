import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { VideoScopedResult } from '../../api/types';
import { api } from '../../api/client';
import { ScopedResultsPanel } from './ScopedResultsPanel';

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
      { frame: 200, timestamp: 54.4, rank: 2 },
    ]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);

    expect(screen.getByRole('button', { name: /Chạy tìm sâu/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    await waitFor(() => {
      expect(api.retrieveVideoScoped).toHaveBeenCalledWith('q1', 'L25_V007');
    });
    expect(await screen.findByText(/Timeline/i)).toBeInTheDocument();
  });

  it('renders a timeline with rank markers positioned by timestamp and a duration label', async () => {
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(makeResult([
      { frame: 100, timestamp: 11.2, rank: 1 },
      { frame: 200, timestamp: 54.4, rank: 2 },
      { frame: 300, timestamp: 1079.5, rank: 3 },
    ]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    // Duration label (0:00 … 45:34) proves the video-wide timeline span.
    expect(await screen.findByText('45:34')).toBeInTheDocument();
    expect(screen.getByText('Timeline · vị trí các frame theo thời gian')).toBeInTheDocument();

    // Rank legend lists each frame's local rank + timestamp. `#1` also appears
    // on the ResultCard rank badge, so scope the legend assertions to the
    // timeline's legend text.
    expect(screen.getAllByText('#1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('#2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('#3').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('00:11')).toBeInTheDocument();
    expect(screen.getByText('17:59')).toBeInTheDocument();

    // Markers render one per result inside the timeline bar.
    const markers = document.querySelectorAll('[title*="% video"]');
    expect(markers.length).toBe(3);
  });

  it('hides the timeline when the video has no duration or no results', async () => {
    vi.spyOn(api, 'retrieveVideoScoped').mockResolvedValue(makeResult([]));

    render(<ScopedResultsPanel queryId="q1" videoId="L25_V007" />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy tìm sâu/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Timeline/i)).not.toBeInTheDocument();
    });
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

    await screen.findByText(/Timeline/i);
    fireEvent.click(screen.getByRole('button', { name: /Xem trace/i }));
    expect(screen.getByText(/qdrant:embeddings\[siglip2\]/i)).toBeInTheDocument();
    expect(screen.getByText('cache:')).toBeInTheDocument();
    expect(screen.getByText('miss')).toBeInTheDocument();
  });
});
