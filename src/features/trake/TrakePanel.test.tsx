import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { TrakePanel } from './TrakePanel';
import { TRAKEResult } from '../../api/types';

describe('TrakePanel Component', () => {
  const mockResult: TRAKEResult = {
    task_type: 'TRAKE',
    query_id: 'trake-test-query-uuid',
    video_id: 'L01_V005',
    frame_ids: [100, 200, 300],
  };

  it('renders TRAKE sequence timeline and event cards', () => {
    render(
      <TrakePanel
        result={mockResult}
        candidates={[]}
        onSelectCandidate={vi.fn()}
        onAddCandidateToSubmission={vi.fn()}
      />
    );

    expect(screen.getByText(/TRAKE Workflow/i)).toBeInTheDocument();
    expect(screen.getByText('L01_V005')).toBeInTheDocument();
  });
});
