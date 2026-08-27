import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueryTraceResponse } from '../../api/types';
import { TraceDrawer, WorkflowTimeline } from './TraceDrawer';

const mockTraceData: QueryTraceResponse = {
  query_id: 'test-query-uuid-1234',
  state: 'COMPLETED',
  mode: 'auto',
  version: 2,
  created_at: '2026-08-17T12:00:00Z',
  search_completed_at: '2026-08-17T12:00:07.100Z',
  search_duration_ms: 240,
  query_understanding_latency_ms: 31,
  parsed_query: {
    raw_query: 'Người đi xe đạp áo đỏ', task_type: 'KIS', retrieval_query: 'xe đạp áo đỏ',
    caption_caption_queries: ['người mặc áo đỏ đi xe đạp'], caption_scene_queries: ['đường phố'],
    caption_actions: ['đạp xe'], caption_relations: ['người cạnh xe đạp'],
    caption_unique_clues: ['áo đỏ'], events: ['người đi qua'], ocr_queries: ['Vinamilk'],
    object_queries: ['person', 'bicycle'], understanding_source: 'llm', understanding_model: 'azure_foundry:gpt-5.6-luna', confidence: 0.91,
    search_strategy: { visual: true, caption: true, ocr: false, asr: false, object: true },
  },
  engine_traces: [
    { engine: 'visual', retrieval_mode: 'live', engine_latency_ms: 124.5, result_count: 50, database: 'qdrant:embeddings[siglip2]' },
    { engine: 'caption_qwen', retrieval_mode: 'fake', engine_latency_ms: 45.2, result_count: 20, embedding_mode: 'fake', database: 'qdrant:embeddings[caption]' },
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
    expect(screen.getByText('Total: 7.1s')).toBeInTheDocument();
    expect(screen.getByText('Pipeline: 240ms')).toBeInTheDocument();
    expect(screen.getByText('1/2 engines')).toBeInTheDocument();
    expect(screen.getByText('70 hits')).toBeInTheDocument();
    expect(screen.queryByText('Execution Plan')).not.toBeInTheDocument();
  });

  it('renders trace details and toggles from the inline heading', () => {
    const onToggle = vi.fn();
    render(<TraceDrawer isOpen onToggle={onToggle} traceData={mockTraceData} />);
    expect(screen.getByText('Retrieval Plan & Runtime')).toBeInTheDocument();
    expect(screen.getByText('Query Understanding')).toBeInTheDocument();
    expect(screen.getByText('azure_foundry:gpt-5.6-luna')).toBeInTheDocument();
    expect(screen.getByText('siglip')).toBeInTheDocument();
    expect(screen.getByText('caption_qwen')).toBeInTheDocument();
    expect(screen.getByText('qdrant:embeddings[siglip2]')).toBeInTheDocument();
    expect(screen.getByText('qdrant:embeddings[caption]')).toBeInTheDocument();
    expect(screen.getByText('fake embed')).toBeInTheDocument();
    expect(screen.getByText('raw_query')).toBeInTheDocument();
    expect(screen.getByText('caption.caption')).toBeInTheDocument();
    expect(screen.getByText('Vinamilk')).toBeInTheDocument();
    expect(screen.getByText('vector: siglip2')).toBeInTheDocument();
    expect(screen.getByText('vector: caption')).toBeInTheDocument();
    expect(screen.getByText('object.objects_list')).toBeInTheDocument();
    expect(screen.getByText('person · bicycle')).toBeInTheDocument();
    expect(screen.queryByText('91%')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Debug & Runtime/i }));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('renders an inline empty state when no trace exists', () => {
    render(<TraceDrawer isOpen onToggle={vi.fn()} traceData={null} />);
    expect(screen.getByText('Chưa có dữ liệu trace cho truy vấn này.')).toBeInTheDocument();
  });

  it('renders backend enhancement states and skipped engine traces', () => {
    const { rerender } = render(
      <TraceDrawer
        isOpen
        onToggle={vi.fn()}
        traceData={{
          ...mockTraceData,
          engine_traces: [
            { engine: 'vlm_reranker', retrieval_mode: 'skipped', engine_latency_ms: 0, result_count: 0 },
          ],
          audit_log: [],
        }}
      />
    );

    expect(screen.getByText('skipped')).toBeInTheDocument();
    rerender(
      <WorkflowTimeline
        auditLog={[
          { state: 'ENHANCED', timestamp: '2026-08-17T12:00:01Z', action: 'enhance' },
          { state: 'PENDING_ENHANCEMENT_REVIEW', timestamp: '2026-08-17T12:00:02Z', action: 'review' },
        ]}
      />
    );
    expect(screen.getByText('Đã tăng cường')).toBeInTheDocument();
    expect(screen.getByText('Chờ duyệt tăng cường')).toBeInTheDocument();
  });

});
