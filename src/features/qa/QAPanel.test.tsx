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
    evidence_mode: 'visual',
  };

  it('renders QA answer and confidence', () => {
    render(<QAPanel qaResult={mockResult} onAcceptCandidate={vi.fn()} />);

    expect(screen.getByDisplayValue('Xe máy màu xanh dương')).toBeInTheDocument();
    expect(screen.getByText(/QA Answer Solver/i)).toBeInTheDocument();
    expect(screen.getByText('Visual QA')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Accept Answer & Evidence/i })).toBeEnabled();
  });

  it('shows backend failure semantics and blocks submission', () => {
    render(
      <QAPanel
        qaResult={{ ...mockResult, evidence_mode: 'error', answer: 'UNKNOWN', confidence: 0 }}
        onAcceptCandidate={vi.fn()}
      />
    );

    expect(screen.getByText('QA error')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Accept Answer & Evidence/i })).toBeDisabled();
  });
});
