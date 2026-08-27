import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { buildSubmissionCsv, sanitizeVideoIdForSubmission, SubmissionTray } from './SubmissionTray';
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

  it('sanitizes L26 split batch suffixes into canonical format', () => {
    expect(sanitizeVideoIdForSubmission('L26a_V055')).toBe('L26_V055');
    expect(sanitizeVideoIdForSubmission('L26_a_V055')).toBe('L26_V055');
    expect(sanitizeVideoIdForSubmission('L26b_V105')).toBe('L26_V105');
    expect(sanitizeVideoIdForSubmission('L26_b_V105')).toBe('L26_V105');
    expect(sanitizeVideoIdForSubmission('L26c_V205')).toBe('L26_V205');
    expect(sanitizeVideoIdForSubmission('L26d_V305')).toBe('L26_V305');
    expect(sanitizeVideoIdForSubmission('L26e_V499')).toBe('L26_V499');
    expect(sanitizeVideoIdForSubmission('L21_V001')).toBe('L21_V001');
  });

  it('exports strictly canonical L26 video IDs in KIS, QA, and TRAKE CSVs', () => {
    const splitEntries: SubmissionEntry[] = [
      { submission_id: 'KIS:1', task_type: 'KIS', video_id: 'L26a_V055', frame_id: 120 },
      { submission_id: 'KIS:2', task_type: 'KIS', video_id: 'L26_b_V105', frame_id: 240 },
      { submission_id: 'QA:1', task_type: 'QA', video_id: 'L26c_V210', frame_id: 360, answer: 'áo đỏ' },
      { submission_id: 'TRAKE:1', task_type: 'TRAKE', video_id: 'L26e_V427', frame_ids: [10, 20, 30] },
    ];

    expect(buildSubmissionCsv('KIS', splitEntries)).toBe('L26_V055,120\nL26_V105,240');
    expect(buildSubmissionCsv('QA', splitEntries)).toBe('L26_V210,360,áo đỏ');
    expect(buildSubmissionCsv('TRAKE', splitEntries)).toBe('L26_V427,10,20,30');
  });
});
