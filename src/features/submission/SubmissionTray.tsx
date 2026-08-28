import React, { memo, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Clock,
  Download,
  Eye,
  EyeOff,
  Film,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { FpsMap, SubmissionBlock, SubmissionEntry, TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import {
  buildSubmissionCsv,
  downloadCsv,
  flattenSubmissionBlocks,
  getBlockFrameRange,
  parseEventInput,
  parseTimestampSafe,
  sanitizeVideoIdForSubmission,
} from './submissionBlocks';
export interface SubmissionTrayProps {
  isOpen?: boolean;
  onClose?: () => void;
  blocks?: SubmissionBlock[];
  submissionList: SubmissionEntry[];
  fpsMap?: FpsMap | null;
  onUpdateBlock?: (id: string, patch: Partial<SubmissionBlock>) => void;
  onRemoveBlock?: (id: string) => void;
  onMoveBlock?: (index: number, delta: -1 | 1) => void;
  onClearAll?: () => void;
  onAddBlock?: (block: Omit<SubmissionBlock, 'id'>) => void;
  taskType?: TaskType;
}

const formatSeconds = (seconds?: number | null): string => {
  if (seconds == null || Number.isNaN(seconds)) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const BlockTimeInput: React.FC<{
  blockId: string;
  startFrame: number;
  fps: number;
  onUpdate?: (frame: number) => void;
}> = ({ blockId, startFrame, fps, onUpdate }) => {
  const [localVal, setLocalVal] = useState(() => formatSeconds(startFrame / fps));

  React.useEffect(() => {
    setLocalVal(formatSeconds(startFrame / fps));
  }, [startFrame, fps]);

  const commit = (val: string) => {
    const parsed = parseTimestampSafe(val);
    if (parsed != null && parsed >= 0) {
      onUpdate?.(Math.max(0, Math.round(parsed * fps)));
    } else {
      setLocalVal(formatSeconds(startFrame / fps));
    }
  };

  return (
    <input
      id={`time-input-${blockId}`}
      type="text"
      value={localVal}
      onChange={(e) => setLocalVal(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit(localVal);
          (e.target as HTMLInputElement).blur();
        }
      }}
      placeholder="02:32"
      className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
    />
  );
};
const TrakeEventInput: React.FC<{
  eventIndex: number;
  frameId: number;
  fps: number;
  canRemove: boolean;
  onUpdate: (newFrame: number) => void;
  onRemove: () => void;
}> = ({ eventIndex, frameId, fps, canRemove, onUpdate, onRemove }) => {
  const [localText, setLocalText] = useState(() => String(frameId));

  React.useEffect(() => {
    setLocalText(String(frameId));
  }, [frameId]);

  const commit = (val: string) => {
    const parsed = parseEventInput(val, fps);
    if (parsed != null && parsed >= 0) {
      onUpdate(parsed);
      setLocalText(String(parsed));
    } else {
      setLocalText(String(frameId));
    }
  };

  const timeSec = frameId / fps;

  return (
    <div className="flex flex-col rounded-lg border border-purple-200 bg-white p-2 shadow-2xs">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold text-purple-900">
          Event {eventIndex + 1}
        </span>
        <div className="flex items-center gap-1">
          <span className="font-mono text-[10px] text-purple-600">
            ~{formatSeconds(timeSec)}
          </span>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              title={`Xóa Event ${eventIndex + 1}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-1">
        <button
          type="button"
          onClick={() => onUpdate(Math.max(0, frameId - 1))}
          className="rounded border border-purple-200 bg-purple-50/50 px-1 py-0.5 font-mono text-[10px] font-bold text-purple-800 hover:bg-purple-100"
          title="Lùi 1 frame"
        >
          -1
        </button>
        <input
          type="text"
          value={localText}
          onChange={(e) => setLocalText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit(localText);
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="Frame hoặc 00:04"
          className="w-full rounded border border-purple-200 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-purple-950 focus:border-purple-500 focus:outline-none"
          title="Nhập số frame (ví dụ: 100) hoặc timestamp (ví dụ: 00:04 hoặc 4.5s)"
        />
        <button
          type="button"
          onClick={() => onUpdate(frameId + 1)}
          className="rounded border border-purple-200 bg-purple-50/50 px-1 py-0.5 font-mono text-[10px] font-bold text-purple-800 hover:bg-purple-100"
          title="Tiến 1 frame"
        >
          +1
        </button>
      </div>
    </div>
  );
};

const TrakeEventsEditor: React.FC<{
  blockId?: string;
  frameIds: number[];
  fps: number;
  k: number;
  onUpdateFrames: (ids: number[]) => void;
  onUpdateK: (newK: number) => void;
}> = ({ frameIds, fps, k, onUpdateFrames, onUpdateK }) => {
  const events = useMemo(() => {
    if (!frameIds || frameIds.length === 0) return [100, 200, 300, 400];
    return frameIds;
  }, [frameIds]);

  const handleUpdateEvent = (idx: number, newFrame: number) => {
    const next = [...events];
    next[idx] = newFrame;
    onUpdateFrames(next);
  };

  const handleAddEvent = () => {
    const lastFrame = events[events.length - 1] ?? 100;
    const next = [...events, lastFrame + 100];
    onUpdateFrames(next);
  };

  const handleRemoveEvent = (idx: number) => {
    if (events.length <= 1) return;
    const next = events.filter((_, i) => i !== idx);
    onUpdateFrames(next);
  };

  return (
    <div className="mt-3 rounded-lg border border-purple-100 bg-purple-50/50 p-2.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-900">
          Các sự kiện trong chuỗi ({events.length} events)
        </span>
        <button
          type="button"
          onClick={handleAddEvent}
          className="flex items-center gap-1 rounded bg-purple-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-2xs hover:bg-purple-700"
          title="Thêm một sự kiện mới vào chuỗi"
        >
          <Plus className="h-3 w-3" />
          Thêm Event
        </button>
      </div>

      {/* Grid of Event Inputs */}
      <div className="grid grid-cols-2 gap-2">
        {events.map((fid, idx) => (
          <TrakeEventInput
            key={idx}
            eventIndex={idx}
            frameId={fid}
            fps={fps}
            canRemove={events.length > 1}
            onUpdate={(newF) => handleUpdateEvent(idx, newF)}
            onRemove={() => handleRemoveEvent(idx)}
          />
        ))}
      </div>

      {/* TRAKE Variant Stepper k */}
      <div className="flex items-center justify-between border-t border-purple-100 pt-2 font-mono text-xs">
        <div className="text-[11px] text-purple-900 font-medium">
          Số biến thể dải frame (k):
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdateK(Math.max(1, k - 5))}
            className="rounded border border-purple-200 bg-white px-1.5 py-0.5 text-xs font-bold text-purple-800 hover:bg-purple-100"
            title="Giảm 5 biến thể"
          >
            -5
          </button>
          <input
            type="number"
            min={1}
            max={100}
            value={k}
            onChange={(e) => {
              const val = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(val) && val >= 1) {
                onUpdateK(Math.min(100, val));
              }
            }}
            className="w-12 rounded border border-purple-200 bg-white px-1 py-0.5 text-center font-mono text-xs font-bold text-purple-950 focus:border-purple-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onUpdateK(Math.min(100, k + 5))}
            className="rounded border border-purple-200 bg-white px-1.5 py-0.5 text-xs font-bold text-purple-800 hover:bg-purple-100"
            title="Tăng 5 biến thể"
          >
            +5
          </button>
        </div>
      </div>
    </div>
  );
};

export const SubmissionTray: React.FC<SubmissionTrayProps> = memo(({
  isOpen = true,
  onClose,
  blocks = [],
  submissionList: _submissionList,
  fpsMap,
  onUpdateBlock,
  onRemoveBlock,
  onMoveBlock,
  onClearAll,
  onAddBlock,
  taskType = 'KIS',
}) => {
  const [submissionMode, setSubmissionMode] = useState<TaskType>(taskType);
  const [showDetailedList, setShowDetailedList] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);

  // Manual fallback form state
  const [manualVideoId, setManualVideoId] = useState('');
  const [manualStartFrame, setManualStartFrame] = useState('100');
  const [manualK, setManualK] = useState(20);
  const [manualAnswer, setManualAnswer] = useState('');
  const [manualTrakeEvents, setManualTrakeEvents] = useState<string[]>(['100', '200', '300', '400']);
  const [manualTrakeK, setManualTrakeK] = useState(1);
  const [manualError, setManualError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Compute active submission entries based on current submissionMode
  const effectiveSubmissionList = useMemo(
    () => flattenSubmissionBlocks(blocks, fpsMap, 100, submissionMode),
    [blocks, fpsMap, submissionMode]
  );

  const totalSlots = effectiveSubmissionList.length;
  const remainingSlots = Math.max(0, 100 - totalSlots);

  // Compute slot ranges per block for visual labeling
  const blockSlotRanges = useMemo(() => {
    let currentSlot = 1;
    return blocks.map((block) => {
      let count: number;
      if (submissionMode === 'TRAKE') {
        count = Math.max(1, block.k ?? 1);
      } else {
        count = getBlockFrameRange(block, fpsMap).count;
      }
      const effectiveCount = Math.min(count, Math.max(0, 101 - currentSlot));
      const startSlot = currentSlot;
      const endSlot = currentSlot + effectiveCount - 1;
      currentSlot += effectiveCount;
      return { startSlot, endSlot, effectiveCount };
    });
  }, [blocks, fpsMap, submissionMode]);

  const handleManualAdd = () => {
    const cleanVid = sanitizeVideoIdForSubmission(manualVideoId);
    if (!cleanVid) {
      setManualError('Vui lòng nhập Video ID hợp lệ (ví dụ: L21_V001).');
      return;
    }
    const info = fpsMap?.[cleanVid] || fpsMap?.[manualVideoId];
    const fps = info?.fps ?? 25;

    if (submissionMode === 'TRAKE') {
      const parsedFrames: number[] = [];
      for (let i = 0; i < manualTrakeEvents.length; i += 1) {
        const evStr = manualTrakeEvents[i];
        const f = parseEventInput(evStr, fps);
        if (f == null || f < 0) {
          setManualError(`Event ${i + 1} ("${evStr}") không hợp lệ (nhập frame ví dụ 100 hoặc timestamp 00:04).`);
          return;
        }
        parsedFrames.push(f);
      }
      if (parsedFrames.length === 0) {
        setManualError('Vui lòng nhập ít nhất 1 sự kiện.');
        return;
      }
      onAddBlock?.({
        task_type: 'TRAKE',
        video_id: cleanVid,
        start_frame: parsedFrames[0],
        k: Math.max(1, manualTrakeK),
        frame_ids: parsedFrames,
      });
      setManualVideoId('');
      setManualError(null);
      setShowManualAdd(false);
      return;
    }

    let frameNum: number;
    const rawInput = manualStartFrame.trim();
    const parsedSec = parseTimestampSafe(rawInput);
    if (rawInput.includes(':') || /^\d+(\.\d+)?s$/i.test(rawInput)) {
      if (parsedSec == null) {
        setManualError('Timestamp không hợp lệ (dùng 02:32 hoặc 152s).');
        return;
      }
      frameNum = Math.round(parsedSec * fps);
    } else {
      frameNum = Number.parseInt(rawInput, 10);
    }

    if (Number.isNaN(frameNum) || frameNum < 0) {
      setManualError('Frame đầu hoặc timestamp không hợp lệ.');
      return;
    }
    if (manualK < 1) {
      setManualError('Số lượng frame (k) phải >= 1.');
      return;
    }

    onAddBlock?.({
      task_type: submissionMode,
      video_id: cleanVid,
      start_frame: frameNum,
      k: manualK,
      before: 0,
      answer: manualAnswer.trim(),
    });

    setManualVideoId('');
    setManualError(null);
    setShowManualAdd(false);
  };

  if (!isOpen) return null;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col overscroll-contain border-l border-slate-200 bg-slate-50 shadow-2xl"
      aria-label="Submission tray"
      role="dialog"
      aria-modal="true"
    >
      {/* 1. Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-slate-900">Submission Tray</h2>
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${
              totalSlots === 0
                ? 'border-slate-200 bg-slate-100 text-slate-500'
                : totalSlots >= 100
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
            }`}
          >
            {totalSlots}/100 slots
          </span>
        </div>

        <div className="flex items-center gap-1">
          {blocks.length > 0 && onClearAll && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Xóa toàn bộ khối nộp bài của truy vấn hiện tại?')) {
                  onClearAll();
                }
              }}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
              title="Xóa tất cả các khối"
              aria-label="Xóa tất cả các khối nộp bài"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              aria-label="Đóng submission tray"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex shrink-0 border-b border-slate-200 bg-white px-4 sm:px-5">
        {(['KIS', 'QA', 'TRAKE'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setSubmissionMode(mode)}
            className={`relative px-3 py-2 text-xs font-bold transition-colors ${
              submissionMode === mode
                ? 'text-blue-700'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {mode}
            {submissionMode === mode && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            )}
          </button>
        ))}
      </div>

      {/* 2. Main Scroll Area */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
        {blocks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
            <Film className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <h3 className="mt-3 text-xs font-semibold text-slate-800">Chưa có khối nộp bài nào</h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Hãy bấm <strong>&ldquo;+ Nộp dải frame&rdquo;</strong> trực tiếp tại thẻ frame hoặc cửa sổ chi tiết video để thêm dải frame tức thì.
            </p>
          </div>
        ) : (
          blocks.map((block, index) => {
            const cleanVid = sanitizeVideoIdForSubmission(block.video_id);
            const info = fpsMap?.[cleanVid] || fpsMap?.[block.video_id];
            const fps = info?.fps ?? block.fps ?? 25;
            const { start, end, count } = getBlockFrameRange(block, fpsMap);
            const slotRange = blockSlotRanges[index];
            const startTimeSec = start / fps;
            const isFirst = index === 0;
            const isLast = index === blocks.length - 1;

            return (
              <div
                key={block.id}
                className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition-all hover:border-slate-300"
              >
                {/* Block Header */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-sm">
                        #{index + 1}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {cleanVid}
                      </span>
                      {slotRange && (
                        <span className="font-mono text-[10px] text-slate-500">
                          (Slots #{slotRange.startSlot} – #{slotRange.endSlot})
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-slate-600">
                      <Clock className="h-3 w-3 text-slate-400" />
                      <span>~{formatSeconds(startTimeSec)}</span>
                      <span>•</span>
                      <span>fps={fps}</span>
                    </div>
                  </div>

                  {/* Move & Delete Actions */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {onMoveBlock && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMoveBlock(index, -1)}
                          disabled={isFirst}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Đẩy khối này lên vị trí ưu tiên cao hơn (R@1/R@5)"
                          aria-label={`Di chuyển khối ${index + 1} lên`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveBlock(index, 1)}
                          disabled={isLast}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Đẩy khối này xuống vị trí ưu tiên thấp hơn"
                          aria-label={`Di chuyển khối ${index + 1} xuống`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    {onRemoveBlock && (
                      <button
                        type="button"
                        onClick={() => onRemoveBlock(block.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Xóa cả khối này"
                        aria-label={`Xóa khối ${cleanVid}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {submissionMode === 'TRAKE' ? (
                  /* TRAKE Event Keyframes Editor */
                  <TrakeEventsEditor
                    blockId={block.id}
                    frameIds={block.frame_ids && block.frame_ids.length > 0 ? block.frame_ids : [block.start_frame]}
                    fps={fps}
                    k={block.k ?? 1}
                    onUpdateFrames={(ids) =>
                      onUpdateBlock?.(block.id, {
                        frame_ids: ids,
                        start_frame: ids[0],
                      })
                    }
                    onUpdateK={(newK) => onUpdateBlock?.(block.id, { k: newK })}
                  />
                ) : (
                  <>
                    {/* Range summary */}
                    <div className="mt-2.5 flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-slate-800">
                        Frame {start} → {end}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                        {count} frames
                      </span>
                    </div>

                    {/* Stepper & Timestamp Controls */}
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                      {/* 1. Anchor Frame f0 */}
                      <div>
                        <label
                          htmlFor={`anchor-input-${block.id}`}
                          className="block text-[10px] font-semibold text-slate-600"
                        >
                          Frame đầu (f0):
                        </label>
                        <div className="mt-1 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock?.(block.id, {
                                start_frame: Math.max(0, block.start_frame - 1),
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            title="Dịch lùi 1 frame"
                          >
                            -1
                          </button>
                          <input
                            id={`anchor-input-${block.id}`}
                            type="number"
                            min={0}
                            value={block.start_frame}
                            onChange={(e) => {
                              const val = Number.parseInt(e.target.value, 10);
                              if (!Number.isNaN(val) && val >= 0) {
                                onUpdateBlock?.(block.id, { start_frame: val });
                              }
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-center font-mono text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock?.(block.id, {
                                start_frame: block.start_frame + 1,
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            title="Dịch tiến 1 frame"
                          >
                            +1
                          </button>
                        </div>
                      </div>

                      {/* 2. Direct Timestamp Input (mm:ss hoặc giây) */}
                      <div>
                        <label
                          htmlFor={`time-input-${block.id}`}
                          className="block text-[10px] font-semibold text-slate-600"
                          title="Nhập timestamp (02:32 hoặc 152s) để tự đổi ra frame"
                        >
                          Thời gian (mm:ss):
                        </label>
                        <div className="mt-1 flex items-center">
                          <BlockTimeInput
                            blockId={block.id}
                            startFrame={block.start_frame}
                            fps={fps}
                            onUpdate={(newFrame) =>
                              onUpdateBlock?.(block.id, { start_frame: newFrame })
                            }
                          />
                        </div>
                      </div>

                      {/* 3. Frame count (k) adjuster */}
                      <div>
                        <label
                          htmlFor={`k-input-${block.id}`}
                          className="block text-[10px] font-semibold text-slate-600"
                        >
                          Số lượng (k):
                        </label>
                        <div className="mt-1 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock?.(block.id, {
                                k: Math.max(1, block.k - 10),
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            title="Giảm 10 frames"
                          >
                            -10
                          </button>
                          <input
                            id={`k-input-${block.id}`}
                            type="number"
                            min={1}
                            max={100}
                            value={block.k}
                            onChange={(e) => {
                              const val = Number.parseInt(e.target.value, 10);
                              if (!Number.isNaN(val) && val >= 1) {
                                onUpdateBlock?.(block.id, { k: Math.min(100, val) });
                              }
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-center font-mono text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock?.(block.id, {
                                k: Math.min(100, block.k + 10),
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            title="Tăng 10 frames"
                          >
                            +10
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* QA Answer Input — shown when submission mode is QA */}
                    {submissionMode === 'QA' && (
                      <div className="mt-2.5">
                        <label
                          htmlFor={`qa-answer-${block.id}`}
                          className="block text-[10px] font-semibold text-slate-600"
                        >
                          Câu trả lời (QA):
                        </label>
                        <input
                          id={`qa-answer-${block.id}`}
                          type="text"
                          value={block.answer || ''}
                          onChange={(e) =>
                            onUpdateBlock?.(block.id, { answer: e.target.value })
                          }
                          placeholder="Nhập câu trả lời ngắn (ví dụ: 5 người, màu đỏ...)"
                          className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })
        )}

        {/* 3. Manual Fallback Drawer */}
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <button
            type="button"
            onClick={() => setShowManualAdd((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-blue-700"
            aria-expanded={showManualAdd}
          >
            <span className="flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-blue-600" />
              Thêm khối video thủ công
            </span>
            {showManualAdd ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {showManualAdd && (
            <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-2.5">
              {submissionMode === 'TRAKE' ? (
                /* TRAKE Manual Add Form */
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="manual-video-id"
                      className="block text-[10px] font-medium text-slate-500"
                    >
                      Video ID:
                    </label>
                    <input
                      id="manual-video-id"
                      type="text"
                      value={manualVideoId}
                      onChange={(e) => setManualVideoId(e.target.value)}
                      placeholder="VD: L10_V010"
                      className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-purple-900">
                        Khung hình / Timestamp các sự kiện:
                      </span>
                      <button
                        type="button"
                        onClick={() => setManualTrakeEvents((prev) => [...prev, String((prev.length + 1) * 100)])}
                        className="flex items-center gap-1 rounded bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-800 hover:bg-purple-200"
                      >
                        <Plus className="h-3 w-3" /> Thêm Event
                      </button>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {manualTrakeEvents.map((ev, idx) => (
                        <div key={idx} className="flex items-center gap-1 rounded border border-purple-200 bg-purple-50/40 p-1.5">
                          <span className="font-mono text-[10px] font-bold text-purple-900 shrink-0">
                            E{idx + 1}:
                          </span>
                          <input
                            type="text"
                            value={ev}
                            onChange={(e) => {
                              const next = [...manualTrakeEvents];
                              next[idx] = e.target.value;
                              setManualTrakeEvents(next);
                            }}
                            placeholder="100 hoặc 00:04"
                            className="w-full rounded border border-purple-200 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-purple-950 focus:border-purple-500 focus:outline-none"
                          />
                          {manualTrakeEvents.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setManualTrakeEvents((prev) => prev.filter((_, i) => i !== idx))}
                              className="rounded p-0.5 text-slate-400 hover:text-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-purple-100 pt-2 font-mono text-xs">
                    <span className="text-[11px] text-purple-900 font-medium">
                      Số biến thể (k):
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={manualTrakeK}
                      onChange={(e) => setManualTrakeK(Number.parseInt(e.target.value, 10) || 1)}
                      className="w-16 rounded border border-purple-200 px-1.5 py-0.5 text-center font-mono text-xs font-bold text-purple-950 focus:border-purple-500 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                /* KIS / QA Manual Add Form */
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="manual-video-id"
                        className="block text-[10px] font-medium text-slate-500"
                      >
                        Video ID:
                      </label>
                      <input
                        id="manual-video-id"
                        type="text"
                        value={manualVideoId}
                        onChange={(e) => setManualVideoId(e.target.value)}
                        placeholder="VD: L21_V001"
                        className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="manual-start-frame"
                        className="block text-[10px] font-medium text-slate-500"
                      >
                        Frame đầu hoặc Timestamp:
                      </label>
                      <input
                        id="manual-start-frame"
                        type="text"
                        value={manualStartFrame}
                        onChange={(e) => setManualStartFrame(e.target.value)}
                        placeholder="3822 hoặc 02:32"
                        className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-28">
                      <label
                        htmlFor="manual-k-count"
                        className="block text-[10px] font-medium text-slate-500"
                      >
                        Số frame (k):
                      </label>
                      <input
                        id="manual-k-count"
                        type="number"
                        min={1}
                        max={100}
                        value={manualK}
                        onChange={(e) => setManualK(Number.parseInt(e.target.value, 10) || 10)}
                        className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    {submissionMode === 'QA' && (
                      <div className="flex-1">
                        <label
                          htmlFor="manual-qa-answer"
                          className="block text-[10px] font-medium text-slate-500"
                        >
                          Answer:
                        </label>
                        <input
                          id="manual-qa-answer"
                          type="text"
                          value={manualAnswer}
                          onChange={(e) => setManualAnswer(e.target.value)}
                          placeholder="VD: 5"
                          className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              {manualError && (
                <div className="flex items-start gap-1.5 rounded bg-red-50 p-1.5 text-[11px] text-red-700">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              <Button
                size="xs"
                variant="primary"
                onClick={handleManualAdd}
                className="w-full justify-center"
              >
                <Plus className="mr-1 h-3 w-3" />
                Thêm khối này vào danh sách
              </Button>
            </div>
          )}
        </div>

        {/* 4. Detailed Frame Preview Toggle */}
        {effectiveSubmissionList.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <button
              type="button"
              onClick={() => setShowDetailedList((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-blue-700"
              aria-expanded={showDetailedList}
            >
              <span className="flex items-center gap-1.5">
                {showDetailedList ? (
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-500" />
                )}
                Xem chi tiết {effectiveSubmissionList.length} dòng frame sẽ nộp ({submissionMode})
              </span>
              {showDetailedList ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {showDetailedList && (
              <div className="mt-2.5 max-h-60 space-y-1 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-2 font-mono text-[11px]">
                {effectiveSubmissionList.map((entry, idx) => (
                  <div
                    key={entry.submission_id}
                    className="flex items-center justify-between rounded bg-white px-2 py-1 text-slate-700 shadow-2xs"
                  >
                    <span>
                      <strong className="text-slate-400">#{idx + 1}</strong>{' '}
                      <span className="font-semibold text-slate-900">
                        {sanitizeVideoIdForSubmission(entry.video_id)}
                      </span>
                    </span>
                    <span>
                      {entry.task_type === 'TRAKE' ? (
                        <span className="text-purple-700 font-semibold">
                          Events: [{entry.frame_ids.join(', ')}]
                        </span>
                      ) : entry.task_type === 'QA' ? (
                        <>
                          Frame {entry.frame_id} ·{' '}
                          <span className="font-sans font-medium text-emerald-700">
                            &ldquo;{entry.answer}&rdquo;
                          </span>
                        </>
                      ) : (
                        `Frame ${entry.frame_id}`
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Footer with Visual Budget Bar and Export Button */}
      <div className="border-t border-slate-200 bg-white p-4 sm:p-5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-700">Ngân sách nộp bài:</span>
            <span
              className={
                totalSlots >= 100
                  ? 'text-amber-700'
                  : totalSlots > 0
                    ? 'text-blue-700'
                    : 'text-slate-500'
              }
            >
              {totalSlots}/100 slots{' '}
              <span className="font-normal text-slate-400">
                ({remainingSlots > 0 ? `còn trống ${remainingSlots}` : 'đầy'})
              </span>
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-300 ${
                totalSlots >= 100 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ width: `${Math.min(100, (totalSlots / 100) * 100)}%` }}
            />
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Button
            size="md"
            variant="primary"
            disabled={totalSlots === 0}
            onClick={() => downloadCsv(submissionMode, effectiveSubmissionList)}
            className="flex-1 justify-center gap-1.5 py-2.5 text-xs font-bold shadow-sm"
          >
            <Download className="h-4 w-4" />
            Tải CSV {submissionMode} ({totalSlots})
          </Button>
          <Button
            size="md"
            variant="secondary"
            disabled={totalSlots === 0}
            onClick={() => {
              const csv = buildSubmissionCsv(submissionMode, effectiveSubmissionList);
              if (!csv) return;
              navigator.clipboard.writeText(csv).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
            className="shrink-0 justify-center gap-1.5 py-2.5 text-xs font-bold shadow-sm"
            title="Copy danh sách đáp án để gửi cho bạn bè kiểm tra"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Đã copy!
              </>
            ) : (
              <>
                <ClipboardCopy className="h-4 w-4" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
});
