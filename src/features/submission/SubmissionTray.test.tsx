import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubmissionBlock, SubmissionEntry } from '../../api/types';
import {
  buildSubmissionCsv,
  flattenSubmissionBlocks,
  generateTrakeVariants,
  getBlockFrameRange,
  parseEventInput,
  parseFrameIds,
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

  it('parses event inputs with timestamps and frames', () => {
    expect(parseEventInput('100', 25)).toBe(100);
    expect(parseEventInput('00:04', 25)).toBe(100);
    expect(parseEventInput('02:32', 25)).toBe(3800);
    expect(parseEventInput('4s', 25)).toBe(100);
    expect(parseEventInput('invalid', 25)).toBeNull();
  });

  it('generates TRAKE sequence variants with jitter offsets', () => {
    const base = [100, 200, 300, 400];
    const variants = generateTrakeVariants(base, 5, 0, 1000);
    expect(variants).toHaveLength(5);
    expect(variants[0]).toEqual([100, 200, 300, 400]); // anchor
    expect(variants[1]).toEqual([101, 201, 301, 401]); // +1
    expect(variants[2]).toEqual([99, 199, 299, 399]);   // -1
    expect(variants[3]).toEqual([102, 202, 302, 402]); // +2
    expect(variants[4]).toEqual([98, 198, 298, 398]);   // -2
  });

  it('parses frame id sequences from string', () => {
    expect(parseFrameIds('101, 156, 203, 251')).toEqual([101, 156, 203, 251]);
    expect(parseFrameIds('101 156 203 251')).toEqual([101, 156, 203, 251]);
    expect(parseFrameIds('101,156,203,251')).toEqual([101, 156, 203, 251]);
    expect(parseFrameIds('101; 156; 203')).toEqual([101, 156, 203]);
    expect(parseFrameIds('')).toEqual([]);
  });

  it('flattens blocks in TRAKE mode as 1 slot per block with frame sequence', () => {
    const blocks: SubmissionBlock[] = [
      {
        id: 'b1',
        task_type: 'TRAKE',
        video_id: 'L10_V010',
        start_frame: 101,
        k: 1,
        frame_ids: [101, 156, 203, 251],
      },
      {
        id: 'b2',
        task_type: 'TRAKE',
        video_id: 'L10_V010',
        start_frame: 102,
        k: 1,
        frame_ids: [102, 157, 204, 252],
      },
    ];

    const entries = flattenSubmissionBlocks(blocks, fpsMap, 100, 'TRAKE');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual({
      submission_id: 'TRAKE:L10_V010:101:156:203:251',
      task_type: 'TRAKE',
      video_id: 'L10_V010',
      frame_ids: [101, 156, 203, 251],
    });
    expect(entries[1]).toEqual({
      submission_id: 'TRAKE:L10_V010:102:157:204:252',
      task_type: 'TRAKE',
      video_id: 'L10_V010',
      frame_ids: [102, 157, 204, 252],
    });

    const csv = buildSubmissionCsv('TRAKE', entries);
    expect(csv).toBe('L10_V010,101,156,203,251\nL10_V010,102,157,204,252');
  });

  it('flattens blocks in QA mode preserving answer', () => {
    const blocks: SubmissionBlock[] = [
      {
        id: 'b1',
        task_type: 'KIS',
        video_id: 'L05_V005',
        start_frame: 888,
        k: 2,
        answer: 'màu xanh',
      },
    ];

    const entries = flattenSubmissionBlocks(blocks, fpsMap, 100, 'QA');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual({
      submission_id: 'QA:L05_V005:888:màu xanh',
      task_type: 'QA',
      video_id: 'L05_V005',
      frame_id: 888,
      answer: 'màu xanh',
    });

    const csv = buildSubmissionCsv('QA', entries);
    expect(csv).toBe('L05_V005,888,"màu xanh"\nL05_V005,889,"màu xanh"');
  });

  it('builds exact AIC 2026 headerless CSV format for all 3 tasks', () => {
    const kisEntries: SubmissionEntry[] = [
      { submission_id: 'KIS:1', task_type: 'KIS', video_id: 'L01_V001', frame_id: 100 },
    ];
    expect(buildSubmissionCsv('KIS', kisEntries)).toBe('L01_V001,100');

    const qaEntries: SubmissionEntry[] = [
      { submission_id: 'QA:1', task_type: 'QA', video_id: 'L05_V005', frame_id: 888, answer: '5 người' },
    ];
    expect(buildSubmissionCsv('QA', qaEntries)).toBe('L05_V005,888,"5 người"');

    const trakeEntries: SubmissionEntry[] = [
      { submission_id: 'TRAKE:1', task_type: 'TRAKE', video_id: 'L10_V010', frame_ids: [101, 156, 203, 251] },
    ];
    expect(buildSubmissionCsv('TRAKE', trakeEntries)).toBe('L10_V010,101,156,203,251');
  });

  it('sanitizes L26 split batch suffixes into canonical format', () => {
    expect(sanitizeVideoIdForSubmission('L26a_V055')).toBe('L26_V055');
    expect(sanitizeVideoIdForSubmission('L26_a_V055')).toBe('L26_V055');
    expect(sanitizeVideoIdForSubmission('L26b_V105')).toBe('L26_V105');
    expect(sanitizeVideoIdForSubmission('L21_V001')).toBe('L21_V001');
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
    // Copy produces exact CSV format: video_id,frame_id per line
    expect(copiedText).toMatch(/^L27_V004,3822\n/);
    expect(copiedText.split('\n')).toHaveLength(50);
  });

  it('switches between KIS, QA, and TRAKE tabs and updates card controls', () => {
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

    // Default is KIS
    expect(screen.getByText('Tải CSV KIS (50)')).toBeInTheDocument();

    // Switch to QA
    fireEvent.click(screen.getByText('QA'));
    expect(screen.getByText('Tải CSV QA (50)')).toBeInTheDocument();
    expect(screen.getAllByText('Câu trả lời (QA):').length).toBeGreaterThanOrEqual(1);

    // Switch to TRAKE
    fireEvent.click(screen.getByText('TRAKE'));
    expect(screen.getByText('Tải CSV TRAKE (50)')).toBeInTheDocument();
    expect(screen.getAllByText(/Các sự kiện trong chuỗi/).length).toBeGreaterThanOrEqual(1);
  });

  it('allows manual block entry in TRAKE mode with 4 event slots and timestamp input', () => {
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

    // Switch to TRAKE
    fireEvent.click(screen.getByText('TRAKE'));
    fireEvent.click(screen.getByText(/Thêm khối video thủ công/));

    fireEvent.change(screen.getByPlaceholderText(/VD: L10_V010/), { target: { value: 'L10_V010' } });
    const eventInputs = screen.getAllByPlaceholderText('100 hoặc 00:04');
    expect(eventInputs).toHaveLength(4);

    // Enter frame and timestamps
    fireEvent.change(eventInputs[0], { target: { value: '101' } });
    fireEvent.change(eventInputs[1], { target: { value: '00:06' } }); // 6s * 25fps = 150
    fireEvent.change(eventInputs[2], { target: { value: '203' } });
    fireEvent.change(eventInputs[3], { target: { value: '00:10' } }); // 10s * 25fps = 250

    fireEvent.click(screen.getByText('Thêm khối này vào danh sách'));
    expect(onAddBlock).toHaveBeenCalledWith({
      task_type: 'TRAKE',
      video_id: 'L10_V010',
      start_frame: 101,
      k: 1,
      frame_ids: [101, 150, 203, 250],
    });
  });
});
