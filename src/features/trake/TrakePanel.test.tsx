import { render, screen, fireEvent } from '@testing-library/react';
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
        onAddSequenceToSubmission={vi.fn()}
      />
    );

    expect(screen.getByText(/TRAKE Workflow/i)).toBeInTheDocument();
    expect(screen.getByTestId('trake-viewed-video')).toHaveTextContent('L01_V005');
  });

  it('shows the frames of whichever ranked row the operator selects', () => {
    const onAdd = vi.fn();
    const ranked: TRAKEResult = {
      ...mockResult,
      sequences: [
        { video_id: 'L01_V005', frame_ids: [100, 200, 300], score: 1, source: 'dp', event_coverage: 3 },
        { video_id: 'L02_V009', frame_ids: [5, 6, 7], score: 0.9, source: 'judge', event_coverage: 3 },
      ],
    };
    render(
      <TrakePanel
        result={ranked}
        candidates={[]}
        onSelectCandidate={vi.fn()}
        onAddSequenceToSubmission={onAdd}
      />
    );

    // Top row is shown first.
    expect(screen.getByTestId('trake-viewed-video')).toHaveTextContent('L01_V005');
    expect(screen.getByText('Frame ID: 100')).toBeInTheDocument();

    // Selecting rank #2 swaps the header and the event cards to that row.
    fireEvent.click(screen.getByLabelText('Xem phương án #2: L02_V009'));
    expect(screen.getByTestId('trake-viewed-video')).toHaveTextContent('L02_V009');
    expect(screen.getByText('Frame ID: 5')).toBeInTheDocument();
    expect(screen.queryByText('Frame ID: 100')).not.toBeInTheDocument();

    // The primary action submits the row being viewed, not the top-1.
    fireEvent.click(screen.getByText(/Thêm Phương Án #2 Vào Nộp Bài/));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ video_id: 'L02_V009', frame_ids: [5, 6, 7] })
    );

    // The row's own "+" adds it without changing the selection.
    fireEvent.click(screen.getByLabelText('Thêm phương án #1 vào nộp bài'));
    expect(onAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({ video_id: 'L01_V005', frame_ids: [100, 200, 300] })
    );
    expect(screen.getByTestId('trake-viewed-video')).toHaveTextContent('L02_V009');
  });
});
