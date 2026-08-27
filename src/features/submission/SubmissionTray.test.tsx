import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubmissionBlock, SubmissionEntry } from '../../api/types';
import {
  buildShareableText,
  buildSubmissionCsv,
  flattenSubmissionBlocks,
  getBlockFrameRange,
  sanitizeVideoIdForSubmission,
} from './submissionBlocks';
import { SubmissionTray } from './SubmissionTray';

const fpsMap = {
  L21_V001: { fps: 30, frame_min: 0, frame_max: 37716 },
  L27_V004: { fps: 25, frame_min: 0, frame_max: 14850 },
};

describe('submissionBlocks Utility', () => {
  it('computes block frame range with boundaries', () => {
    const block: SubmissionBlock = {
      id: 'b1',
      task_type: 'KIS',
      video_id: 'L21_V001',
      start_frame: 100,
      k: 20,
      before: 5,
    };
    const { start, end, count } = getBlockFrameRange(block, fpsMap);
    expect(start).toBe(95);
    expect(end).toBe(119);
    expect(count).toBe(25);
  });

  it('flattens blocks into contiguous entries preserving anchor as #1', () => {
    const blocks: SubmissionBlock[] = [
      {
        id: 'b1',
        task_type: 'KIS',
        video_id: 'L27_V004',
        start_frame: 3822,
        k: 3,
        before: 0,
      },
      {
        id: 'b2',
        task_type: 'KIS',
        video_id: 'L21_V001',
        start_frame: 100,
        k: 2,
        before: 0,
      },
    ];

    const entries = flattenSubmissionBlocks(blocks, fpsMap);
    expect(entries).toHaveLength(5);
    expect(entries[0]).toMatchObject({
      submission_id: 'KIS:L27_V004:3822',
      video_id: 'L27_V004',
      frame_id: 3822,
    });
    expect(entries[1]).toMatchObject({ frame_id: 3823 });
    expect(entries[2]).toMatchObject({ frame_id: 3824 });
    expect(entries[3]).toMatchObject({ video_id: 'L21_V001', frame_id: 100 });
    expect(entries[4]).toMatchObject({ video_id: 'L21_V001', frame_id: 101 });
  });

  it('caps total flattened entries at 100 slots', () => {
    const blocks: SubmissionBlock[] = [
      {
        id: 'b1',
        task_type: 'KIS',
        video_id: 'L27_V004',
        start_frame: 1000,
        k: 80,
      },
      {
        id: 'b2',
        task_type: 'KIS',
        video_id: 'L21_V001',
        start_frame: 2000,
        k: 50,
      },
    ];

    const entries = flattenSubmissionBlocks(blocks, fpsMap);
    expect(entries).toHaveLength(100);
    // 80 from block 1, 20 from block 2
    expect(entries.filter((e) => e.video_id === 'L27_V004')).toHaveLength(80);
    expect(entries.filter((e) => e.video_id === 'L21_V001')).toHaveLength(20);
  });

  it('builds exact AIC 2026 headerless CSV format', () => {
    const entries: SubmissionEntry[] = [
      { submission_id: 'KIS:1', task_type: 'KIS', video_id: 'L01_V001', frame_id: 100 },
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
    expect(sanitizeVideoIdForSubmission('L21_V001')).toBe('L21_V001');
  });

  it('builds shareable text with video, frame, and timestamp', () => {
    const entries: SubmissionEntry[] = [
      { submission_id: 'KIS:1', task_type: 'KIS', video_id: 'L27_V004', frame_id: 3800 },
      { submission_id: 'KIS:2', task_type: 'KIS', video_id: 'L27_V004', frame_id: 3801 },
    ];
    const text = buildShareableText('KIS', entries, fpsMap);
    expect(text).toContain('[KIS] 2 câu trả lời');
    expect(text).toContain('#1  L27_V004  f3800  ~02:32');
    expect(text).toContain('#2  L27_V004  f3801  ~02:32');
  });

  it('builds shareable text for QA with answer', () => {
    const entries: SubmissionEntry[] = [
      { submission_id: 'QA:1', task_type: 'QA', video_id: 'L21_V001', frame_id: 900, answer: '5 người' },
    ];
    const text = buildShareableText('QA', entries, fpsMap);
    expect(text).toContain('[QA] 1 câu trả lời');
    expect(text).toContain('f900');
    expect(text).toContain('"5 người"');
  });

  it('returns null for empty entries', () => {
    expect(buildShareableText('KIS', [], fpsMap)).toBeNull();
  });
});

describe('SubmissionTray Component', () => {
  const mockBlocks: SubmissionBlock[] = [
    {
      id: 'b1',
      task_type: 'KIS',
      video_id: 'L27_V004',
      start_frame: 3822,
      k: 30,
      fps: 25,
    },
    {
      id: 'b2',
      task_type: 'KIS',
      video_id: 'L22_V008',
      start_frame: 4620,
      k: 20,
      fps: 29.97,
    },
  ];

  const mockEntries = flattenSubmissionBlocks(mockBlocks);

  it('renders submission blocks and visual budget bar', () => {
    render(
      <SubmissionTray
        isOpen={true}
        onClose={vi.fn()}
        blocks={mockBlocks}
        submissionList={mockEntries}
      />
    );

    expect(screen.getByText('Submission Tray')).toBeInTheDocument();
    expect(screen.getAllByText(/50\/100 slots/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('L27_V004')).toBeInTheDocument();
    expect(screen.getByText('L22_V008')).toBeInTheDocument();
    expect(screen.getByText(/Slots #1 – #30/)).toBeInTheDocument();
    expect(screen.getByText(/Slots #31 – #50/)).toBeInTheDocument();
  });

  it('triggers move up/down on block reorder buttons', () => {
    const onMoveBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        onMoveBlock={onMoveBlock}
      />
    );

    // Block 1 down button
    const downButtons = screen.getAllByLabelText(/Di chuyển khối .* xuống/);
    fireEvent.click(downButtons[0]);
    expect(onMoveBlock).toHaveBeenCalledWith(0, 1);
  });

  it('triggers update on anchor and k stepper buttons', () => {
    const onUpdateBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        onUpdateBlock={onUpdateBlock}
      />
    );

    // Click +1 frame button on block 1
    const plus1Buttons = screen.getAllByTitle('Dịch tiến 1 frame');
    fireEvent.click(plus1Buttons[0]);
    expect(onUpdateBlock).toHaveBeenCalledWith('b1', { start_frame: 3823 });

    // Click +10 frames button on block 1
    const plus10Buttons = screen.getAllByTitle('Tăng 10 frames');
    fireEvent.click(plus10Buttons[0]);
    expect(onUpdateBlock).toHaveBeenCalledWith('b1', { k: 40 });
  });

  it('triggers delete on block remove button', () => {
    const onRemoveBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        onRemoveBlock={onRemoveBlock}
      />
    );

    const deleteButtons = screen.getAllByLabelText(/Xóa khối/);
    fireEvent.click(deleteButtons[0]);
    expect(onRemoveBlock).toHaveBeenCalledWith('b1');
  });

  it('allows manual block entry fallback', () => {
    const onAddBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        onAddBlock={onAddBlock}
      />
    );

    fireEvent.click(screen.getByText(/Thêm khối video thủ công/));
    fireEvent.change(screen.getByPlaceholderText(/VD: L21_V001/), { target: { value: 'L21_V005' } });
    fireEvent.change(screen.getByPlaceholderText(/3822/), { target: { value: '500' } });

    fireEvent.click(screen.getByText('Thêm khối này vào danh sách'));
    expect(onAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        video_id: 'L21_V005',
        start_frame: 500,
        k: 20,
      })
    );
  });

  it('supports direct timestamp input in manual add and converts via fps', () => {
    const onAddBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        fpsMap={fpsMap}
        onAddBlock={onAddBlock}
      />
    );

    fireEvent.click(screen.getByText(/Thêm khối video thủ công/));
    fireEvent.change(screen.getByPlaceholderText(/VD: L21_V001/), { target: { value: 'L27_V004' } });
    // 02:32 = 152s; L27_V004 fps=25 -> 152 * 25 = 3800
    fireEvent.change(screen.getByPlaceholderText(/3822/), { target: { value: '02:32' } });

    fireEvent.click(screen.getByText('Thêm khối này vào danh sách'));
    expect(onAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        video_id: 'L27_V004',
        start_frame: 3800,
        k: 20,
      })
    );
  });

  it('supports editing timestamp directly on block card and live converts to frame', () => {
    const onUpdateBlock = vi.fn();
    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        fpsMap={fpsMap}
        onUpdateBlock={onUpdateBlock}
      />
    );

    // L27_V004 block 1: fps=25
    const timeInputs = screen.getAllByPlaceholderText('02:32');
    fireEvent.change(timeInputs[0], { target: { value: '01:00' } }); // 60s * 25 = 1500
    fireEvent.blur(timeInputs[0]);

    expect(onUpdateBlock).toHaveBeenCalledWith('b1', { start_frame: 1500 });
  });

  it('renders copy button and shows feedback on click', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <SubmissionTray
        isOpen={true}
        blocks={mockBlocks}
        submissionList={mockEntries}
        fpsMap={fpsMap}
      />
    );

    const copyBtn = screen.getByTitle(/Copy danh sách đáp án/);
    expect(copyBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain('[KIS]');
    expect(copiedText).toContain('L27_V004');
  });
});
