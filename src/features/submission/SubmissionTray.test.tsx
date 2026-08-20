import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { buildSubmissionCsv, SubmissionTray } from './SubmissionTray';
import { SubmissionEntry } from '../../api/types';

describe('SubmissionTray Component', () => {
  const mockSubmissions: SubmissionEntry[] = [
    {
      submission_id: 'KIS:L01_V001:100',
      task_type: 'KIS',
      video_id: 'L01_V001',
      frame_id: 100,
    },
  ];

  it('renders submission drawer with candidate items', () => {
    render(
      <SubmissionTray
        isOpen={true}
        onClose={vi.fn()}
        submissionList={mockSubmissions}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
      />
    );

    expect(screen.getByText('Submission Tray')).toBeInTheDocument();
    expect(screen.getByText(/L01_V001/)).toBeInTheDocument();
  });

  it('builds the exact headerless AIC 2026 formats', () => {
    const entries: SubmissionEntry[] = [
      ...mockSubmissions,
      { submission_id: 'QA:1', task_type: 'QA', video_id: 'L05_V005', frame_id: 888, answer: 'màu xanh, đậm' },
      { submission_id: 'TRAKE:1', task_type: 'TRAKE', video_id: 'L10_V010', frame_ids: [101, 156, 203, 251] },
    ];

    expect(buildSubmissionCsv('KIS', entries)).toBe('L01_V001,100');
    expect(buildSubmissionCsv('QA', entries)).toBe('L05_V005,888,"màu xanh, đậm"');
    expect(buildSubmissionCsv('TRAKE', entries)).toBe('L10_V010,101,156,203,251');
  });
});
