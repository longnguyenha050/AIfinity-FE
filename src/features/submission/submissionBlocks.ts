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

export const parseEventInput = (input: string, fps: number = 25): number | null => {
  const clean = input.trim();
  if (!clean) return null;
  const parsedSec = parseTimestampSafe(clean);
  if (clean.includes(':') || /^\d+(\.\d+)?s$/i.test(clean)) {
    if (parsedSec != null && parsedSec >= 0) {
      return Math.round(parsedSec * fps);
    }
    return null;
  }
  const num = Number.parseInt(clean, 10);
  return Number.isNaN(num) || num < 0 ? null : num;
};

export const generateTrakeVariants = (
  baseFrames: number[],
  k: number,
  frameMin: number = 0,
  frameMax: number = Number.MAX_SAFE_INTEGER
): number[][] => {
  if (baseFrames.length === 0 || k <= 1) {
    return [baseFrames];
  }
  const variants: number[][] = [];
  // Offsets sequence: 0, +1, -1, +2, -2, +3, -3...
  const offsets: number[] = [0];
  for (let step = 1; offsets.length < k; step += 1) {
    offsets.push(step);
    if (offsets.length < k) offsets.push(-step);
  }

  for (const offset of offsets) {
    const variant = baseFrames.map((f) =>
      Math.max(frameMin, Math.min(frameMax, f + offset))
    );
    variants.push(variant);
  }
  return variants;
};

export const parseFrameIds = (text: string): number[] => {
  if (!text) return [];
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const ids: number[] = [];
  for (const part of parts) {
    const num = Number.parseInt(part, 10);
    if (!Number.isNaN(num) && num >= 0) {
      ids.push(num);
    }
  }
  return ids;
};
export const getBlockFrameRange = (
  block: SubmissionBlock,
  fpsMap?: Record<string, FpsInfo> | null
): { start: number; end: number; count: number } => {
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
  maxSlots: number = 100,
  activeMode: TaskType = 'KIS'
): SubmissionEntry[] => {
  const entries: SubmissionEntry[] = [];
  const seenIds = new Set<string>();

  for (const block of blocks) {
    const videoId = sanitizeVideoIdForSubmission(block.video_id);
    if (!videoId) continue;

    const cleanVid = videoId;
    const info = fpsMap?.[cleanVid] || fpsMap?.[block.video_id];
    const frameMin = info?.frame_min ?? 0;
    const frameMax = info?.frame_max ?? Number.MAX_SAFE_INTEGER;

    if (activeMode === 'TRAKE') {
      // TRAKE: each variant is 1 submission attempt (line) of N event frame_ids
      const baseFrames =
        block.frame_ids && block.frame_ids.length > 0
          ? block.frame_ids
          : [block.start_frame];
      const kCount = Math.max(1, block.k ?? 1);
      const variants = generateTrakeVariants(baseFrames, kCount, frameMin, frameMax);

      for (const variant of variants) {
        if (entries.length >= maxSlots) break;
        const entryId = `TRAKE:${videoId}:${variant.join(':')}`;
        if (!seenIds.has(entryId)) {
          seenIds.add(entryId);
          entries.push({
            submission_id: entryId,
            task_type: 'TRAKE',
            video_id: videoId,
            frame_ids: variant,
          });
        }
      }
      if (entries.length >= maxSlots) break;
      continue;
    }

    // KIS and QA modes:
    // Expand the [start, end] window by k frames
    const { start, end } = getBlockFrameRange(block, fpsMap);
    const frameSeq: number[] = [];
    // Anchor frame first (R@1 prioritization), then forward, then backward
    if (block.start_frame >= start && block.start_frame <= end) {
      frameSeq.push(block.start_frame);
    }
    for (let f = block.start_frame + 1; f <= end; f += 1) {
      frameSeq.push(f);
    }
    for (let f = block.start_frame - 1; f >= start; f -= 1) {
      frameSeq.push(f);
    }

    const answer = block.answer || '';

    for (const fid of frameSeq) {
      if (entries.length >= maxSlots) break;
      const entryId =
        activeMode === 'QA'
          ? `QA:${videoId}:${fid}:${answer}`
          : `KIS:${videoId}:${fid}`;

      if (!seenIds.has(entryId)) {
        seenIds.add(entryId);
        if (activeMode === 'QA') {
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
  if (entries.length === 0) return null;

  if (taskType === 'QA') {
    // QA format: <video_id>,<frame_id>,"<answer>"
    const lines = entries.map((entry) => {
      const vid = sanitizeVideoIdForSubmission(entry.video_id);
      const fid = entry.task_type === 'TRAKE' ? entry.frame_ids[0] : entry.frame_id;
      const answer = (entry.task_type === 'QA' ? entry.answer : '') || '';
      const quotedAnswer = `"${answer.replace(/"/g, '""')}"`;
      return `${escapeCsvCell(vid)},${escapeCsvCell(fid)},${quotedAnswer}`;
    });
    return lines.join('\n') || null;
  }

  if (taskType === 'TRAKE') {
    // TRAKE format: <video_id>,<frame_id_1>,...,<frame_id_n>
    const lines = entries.map((entry) => {
      const vid = sanitizeVideoIdForSubmission(entry.video_id);
      const fids = entry.task_type === 'TRAKE' ? entry.frame_ids : [entry.frame_id];
      return [vid, ...fids].map(escapeCsvCell).join(',');
    });
    return lines.join('\n') || null;
  }

  // KIS format: <video_id>,<frame_id>
  const lines = entries.map((entry) => {
    const vid = sanitizeVideoIdForSubmission(entry.video_id);
    const fid = entry.task_type === 'TRAKE' ? entry.frame_ids[0] : entry.frame_id;
    return `${escapeCsvCell(vid)},${escapeCsvCell(fid)}`;
  });
  return lines.join('\n') || null;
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
