import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueryTraceResponse } from '../../api/types';
import { TraceDrawer } from './TraceDrawer';

const mockTraceData: QueryTraceResponse = {
  query_id: 'test-query-uuid-1234',
  state: 'COMPLETED',
  mode: 'auto',
  version: 2,
  search_duration_ms: 240,
  query_understanding_latency_ms: 31,
  parsed_query: {
    raw_query: 'Người đi xe đạp áo đỏ', task_type: 'KIS', retrieval_query: 'xe đạp áo đỏ',
    caption_caption_queries: ['người mặc áo đỏ đi xe đạp'], caption_scene_queries: ['đường phố'],
    caption_actions: ['đạp xe'], caption_relations: ['người cạnh xe đạp'],
    caption_unique_clues: ['áo đỏ'], events: ['người đi qua'], ocr_queries: ['Vinamilk'],
    object_queries: ['person', 'bicycle'], understanding_source: 'llm', confidence: 0.91,
    search_strategy: { visual: true, caption: true, ocr: false, asr: false, object: true },
  },
  engine_traces: [
    { engine: 'visual', retrieval_mode: 'live', engine_latency_ms: 124.5, result_count: 50 },
    { engine: 'caption', retrieval_mode: 'fake', engine_latency_ms: 45.2, result_count: 20, embedding_mode: 'fake' },
  ],
  audit_log: [
    { state: 'CREATED', timestamp: '2026-08-17T12:00:00Z', action: 'create' },
    { state: 'QUERY_PARSED', timestamp: '2026-08-17T12:00:01Z', action: 'parse_query' },
    { state: 'SEARCHING', timestamp: '2026-08-17T12:00:02Z', action: 'retrieve' },
    { state: 'COMPLETED', timestamp: '2026-08-17T12:00:03Z', action: 'complete' },
  ],
};

describe('TraceDrawer inline debug console', () => {
  it('keeps runtime summary visible while its details are collapsed', () => {
    render(<TraceDrawer isOpen={false} onToggle={vi.fn()} traceData={mockTraceData} />);
    expect(screen.getByText('Debug & Runtime')).toBeInTheDocument();
    expect(screen.getByText('1/2 engines')).toBeInTheDocument();
    expect(screen.getByText('Hoàn tất')).toBeInTheDocument();
    expect(screen.queryByText('Execution Plan')).not.toBeInTheDocument();
  });

  it('renders trace details and toggles from the inline heading', () => {
    const onToggle = vi.fn();
    render(<TraceDrawer isOpen onToggle={onToggle} traceData={mockTraceData} />);
    expect(screen.getByText('Execution Plan')).toBeInTheDocument();
    expect(screen.getByText('Workflow Timeline')).toBeInTheDocument();
    expect(screen.getByText('Engine Runtime')).toBeInTheDocument();
    expect(screen.getByText('visual')).toBeInTheDocument();
    expect(screen.getByText('fake embed')).toBeInTheDocument();
    expect(screen.getByText('raw_query')).toBeInTheDocument();
    expect(screen.getByText('caption.caption')).toBeInTheDocument();
    expect(screen.getByText('Vinamilk')).toBeInTheDocument();
    expect(screen.getByText('vector: siglip2')).toBeInTheDocument();
    expect(screen.getByText('vector: caption')).toBeInTheDocument();
    expect(screen.getByText('object.objects_list')).toBeInTheDocument();
    expect(screen.getByText('person · bicycle')).toBeInTheDocument();
    expect(screen.getByText('Query understanding')).toBeInTheDocument();
    expect(screen.getByText('Search pipeline')).toBeInTheDocument();
    expect(screen.getByText('Đã phân tích')).toBeInTheDocument();
    expect(screen.queryByText('91%')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Debug & Runtime/i }));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('renders an inline empty state when no trace exists', () => {
    render(<TraceDrawer isOpen onToggle={vi.fn()} traceData={null} />);
    expect(screen.getByText('Chưa có dữ liệu trace cho truy vấn này.')).toBeInTheDocument();
  });

  it('prioritizes a warning in the operational summary', () => {
    render(<TraceDrawer isOpen={false} onToggle={vi.fn()} traceData={{
      ...mockTraceData,
      state: 'COMPLETED_WITH_ERRORS',
      engine_traces: [{ ...mockTraceData.engine_traces![0], retrieval_mode: 'fallback', fallback_reason: 'Database timeout' }],
    }} />);
    expect(screen.getByText('Có cảnh báo')).toBeInTheDocument();
  });
});
