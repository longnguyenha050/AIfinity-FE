import { FpsInfo, SubmissionBlock, SubmissionEntry, TaskType } from '../../api/types';

export const sanitizeVideoIdForSubmission = (videoId: string): string => {
  if (!videoId) return '';
  return videoId.trim().replace(/^L(\d+)_?[a-eA-E]?_V(\d+)$/i, (_, batch, video) => {
    return `L${batch.padStart(2, '0')}_V${video.padStart(3, '0')}`;
  });
};

export const escapeCsvCell = (value: string | number): string => {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const parseTimestampSafe = (text: string): number | null => {
  const clean = text.trim();
  if (!clean) return null;
  // mm:ss or mm:ss.fff
  const mmSs = /^(\d+):([0-5]?\d)(?:\.(\d+))?$/.exec(clean);
  if (mmSs) {
    const min = Number(mmSs[1]);
    const sec = Number(mmSs[2]);
    const frac = Number(`0.${mmSs[3] || 0}`);
    return min * 60 + sec + frac;
  }
  // plain seconds with optional 's': 754 or 754s or 754.5s
  const secMatch = /^(\d+(?:\.\d+)?)s?$/i.exec(clean);
  if (secMatch) {
    return Number(secMatch[1]);
  }
  return null;
};
export const getBlockFrameRange = (
  block: SubmissionBlock,
  fpsMap?: Record<string, FpsInfo> | null
): { start: number; end: number; count: number } => {
  if (block.task_type === 'TRAKE' && block.frame_ids && block.frame_ids.length > 0) {
    return {
      start: block.frame_ids[0],
      end: block.frame_ids[block.frame_ids.length - 1],
      count: block.frame_ids.length,
    };
  }

  const cleanVid = sanitizeVideoIdForSubmission(block.video_id);
  const info = fpsMap?.[cleanVid] || fpsMap?.[block.video_id];
  const frameMin = info?.frame_min ?? 0;
  const frameMax = info?.frame_max ?? Number.MAX_SAFE_INTEGER;
  const before = Math.max(0, block.before ?? 0);
  const k = Math.max(1, block.k ?? 1);

  const start = Math.max(frameMin, block.start_frame - before);
  const end = Math.min(frameMax, block.start_frame + k - 1);
  const count = Math.max(0, end - start + 1);

  return { start, end, count };
};

export const flattenSubmissionBlocks = (
  blocks: SubmissionBlock[],
  fpsMap?: Record<string, FpsInfo> | null,
  maxSlots: number = 100
): SubmissionEntry[] => {
  const entries: SubmissionEntry[] = [];
  const seenIds = new Set<string>();

  for (const block of blocks) {
    const videoId = sanitizeVideoIdForSubmission(block.video_id);
    if (!videoId) continue;

    if (block.task_type === 'TRAKE' && block.frame_ids && block.frame_ids.length > 0) {
      const entryId = `TRAKE:${videoId}:${block.frame_ids.join(':')}`;
      if (!seenIds.has(entryId)) {
        seenIds.add(entryId);
        entries.push({
          submission_id: entryId,
          task_type: 'TRAKE',
          video_id: videoId,
          frame_ids: block.frame_ids,
        });
      }
      if (entries.length >= maxSlots) break;
      continue;
    }

    const { start, end } = getBlockFrameRange(block, fpsMap);
    const answer = block.answer || '';

    // Position 1 of the block should be start_frame (anchor), followed by
    // the remaining forward frames, then any backward 'before' frames, so that
    // the primary anchor frame stays at the highest ranking prefix (R@1).
    const frameSeq: number[] = [];
    // 1. Anchor frame first
    if (block.start_frame >= start && block.start_frame <= end) {
      frameSeq.push(block.start_frame);
    }
    // 2. Forward frames: start_frame + 1 ... end
    for (let f = block.start_frame + 1; f <= end; f += 1) {
      frameSeq.push(f);
    }
    // 3. Backward frames: start_frame - 1 down to start
    for (let f = block.start_frame - 1; f >= start; f -= 1) {
      frameSeq.push(f);
    }

    for (const fid of frameSeq) {
      if (entries.length >= maxSlots) break;
      const entryId =
        block.task_type === 'QA'
          ? `QA:${videoId}:${fid}:${answer}`
          : `KIS:${videoId}:${fid}`;

      if (!seenIds.has(entryId)) {
        seenIds.add(entryId);
        if (block.task_type === 'QA') {
          entries.push({
            submission_id: entryId,
            task_type: 'QA',
            video_id: videoId,
            frame_id: fid,
            answer,
          });
        } else {
          entries.push({
            submission_id: entryId,
            task_type: 'KIS',
            video_id: videoId,
            frame_id: fid,
          });
        }
      }
    }

    if (entries.length >= maxSlots) break;
  }

  return entries;
};

export const buildSubmissionCsv = (taskType: TaskType, entries: SubmissionEntry[]): string | null => {
  let rows: Array<Array<string | number>>;
  if (taskType === 'KIS') {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'KIS' }> => entry.task_type === 'KIS'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), entry.frame_id]);
  } else if (taskType === 'QA') {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'QA' }> => entry.task_type === 'QA'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), entry.frame_id, entry.answer]);
  } else {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'TRAKE' }> => entry.task_type === 'TRAKE'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), ...entry.frame_ids]);
  }
  if (rows.length === 0) return null;

  // The preliminary-round specification defines every line as one answer;
  // there is no header row in <video_id>,<frame_id...>[,<answer>] format.
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
};

/**
 * Build a compact human-readable text representation of the submission
 * suitable for copying to clipboard and sharing with teammates for review.
 *
 * Example output:
 *   [KIS] 20 câu trả lời
 *   #1  L27_V004  f3800  ~02:32
 *   #2  L27_V004  f3801  ~02:32
 */
export const buildShareableText = (
  taskType: TaskType,
  entries: SubmissionEntry[],
  fpsMap?: Record<string, FpsInfo> | null
): string | null => {
  const filtered = entries.filter((e) => e.task_type === taskType);
  if (filtered.length === 0) return null;

  const header = `[${taskType}] ${filtered.length} câu trả lời`;
  const lines = filtered.map((entry, idx) => {
    const vid = sanitizeVideoIdForSubmission(entry.video_id);
    const num = `#${(idx + 1).toString().padStart(String(filtered.length).length, ' ')}`;

    if (entry.task_type === 'TRAKE') {
      return `${num}  ${vid}  frames:[${entry.frame_ids.join(',')}]`;
    }

    const fid = entry.frame_id;
    const fps = fpsMap?.[vid]?.fps ?? fpsMap?.[entry.video_id]?.fps ?? 25;
    const sec = fid / fps;
    const mm = Math.floor(sec / 60).toString().padStart(2, '0');
    const ss = Math.floor(sec % 60).toString().padStart(2, '0');
    const time = `~${mm}:${ss}`;

    if (entry.task_type === 'QA') {
      return `${num}  ${vid}  f${fid}  ${time}  "${entry.answer}"`;
    }
    return `${num}  ${vid}  f${fid}  ${time}`;
  });

  return [header, ...lines].join('\n');
};

export const downloadCsv = (taskType: TaskType, entries: SubmissionEntry[]): void => {
  const csv = buildSubmissionCsv(taskType, entries);
  if (csv === null) return;

  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `aic2026_${taskType.toLowerCase()}_submission.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
};
