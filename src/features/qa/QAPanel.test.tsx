import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { QAPanel } from './QAPanel';
import { QAResult } from '../../api/types';

describe('QAPanel Component', () => {
  const mockResult: QAResult = {
    task_type: 'QA',
    query_id: 'qa-test-query-uuid',
    video_id: 'L01_V002',
    frame_id: 150,
    answer: 'Xe máy màu xanh dương',
    confidence: 0.94,
  };

  it('renders QA answer and confidence', () => {
    render(<QAPanel qaResult={mockResult} onAcceptCandidate={vi.fn()} />);

    expect(screen.getByDisplayValue('Xe máy màu xanh dương')).toBeInTheDocument();
    expect(screen.getByText(/QA Answer Solver/i)).toBeInTheDocument();
  });
});
