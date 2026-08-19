import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { TraceDrawer } from './TraceDrawer';
import { QueryTraceResponse } from '../../api/types';

describe('TraceDrawer Component', () => {
  const mockTraceData: QueryTraceResponse = {
    query_id: 'test-query-uuid-1234',
    state: 'COMPLETED',
    mode: 'auto',
    version: 2,
    parsed_query: {
      raw_query: 'Người đi xe đạp áo đỏ',
      task_type: 'KIS',
      retrieval_query: 'xe đạp áo đỏ',
      caption_caption_queries: ['xe đạp', 'áo đỏ'],
      caption_actions: ['pedaling'],
      ocr_queries: ['Vinamilk'],
      object_queries: ['person', 'bicycle'],
      understanding_source: 'llm',
      search_strategy: {
        visual: true,
        caption: true,
        ocr: false,
        asr: false,
        object: true,
      },
    },
    engine_traces: [
      {
        engine: 'visual',
        retrieval_mode: 'live',
        engine_latency_ms: 124.5,
        result_count: 50,
        database: 'qdrant:embeddings[siglip2]',
        query_used: 'xe đạp áo đỏ',
        embedding_mode: 'remote',
      },
      {
        engine: 'caption',
        retrieval_mode: 'fake',
        engine_latency_ms: 45.2,
        result_count: 20,
        database: 'qdrant:embeddings[caption]+es:extracts',
        query_used: 'người mặc áo đỏ đang đi xe đạp',
        embedding_mode: 'fake',
      },
      {
        engine: 'ocr',
        retrieval_mode: 'empty_result',
        fallback_reason: 'ES returned 0 hits',
        engine_latency_ms: 15.0,
        result_count: 0,
        database: 'es:extracts',
        query_used: '',
      },
    ],
    audit_log: [
      { state: 'CREATED', timestamp: '2026-08-17T12:00:00Z', action: 'create_query' },
      { state: 'COMPLETED', timestamp: '2026-08-17T12:00:01Z', action: 'execute_workflow' },
    ],
  };

  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <TraceDrawer isOpen={false} onClose={vi.fn()} traceData={mockTraceData} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders query metadata and engine traces when open', () => {
    render(<TraceDrawer isOpen={true} onClose={vi.fn()} traceData={mockTraceData} />);

    expect(screen.getByText('Debug Telemetry & Query Trace')).toBeInTheDocument();
    expect(screen.getByText('test-query-uuid-1234')).toBeInTheDocument();
    expect(screen.getAllByText('COMPLETED').length).toBeGreaterThan(0);
    // Verify engines rendered
    expect(screen.getByText('visual')).toBeInTheDocument();
    expect(screen.getByText('caption')).toBeInTheDocument();
    expect(screen.getByText('ocr')).toBeInTheDocument();

    expect(screen.getByTestId('query-understanding-trace')).toHaveTextContent('Query Understanding');
    expect(screen.getByTestId('query-understanding-trace')).toHaveTextContent('Vinamilk');
    expect(screen.getByTestId('query-understanding-trace')).toHaveTextContent('person · bicycle');

    // Verify mode badges
    expect(screen.getByText('live')).toBeInTheDocument();
    expect(screen.getByText('fake embed')).toBeInTheDocument();
    expect(screen.getByText('0 hits')).toBeInTheDocument();

    // Verify latency and candidate counts
    expect(screen.getByText('124.5ms')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
  });

  it('renders friendly empty state when traceData is null', () => {
    render(<TraceDrawer isOpen={true} onClose={vi.fn()} traceData={null} />);

    expect(screen.getByText('Chưa có dữ liệu trace cho truy vấn này.')).toBeInTheDocument();
  });
});
