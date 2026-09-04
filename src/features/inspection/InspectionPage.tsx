import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock3, X } from 'lucide-react';
import type { Candidate, FpsMap, KeyframeDetail, LibraryFrame, SubmissionBlock, TaskType } from '../../api/types';
import { api, getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { Button } from '../../components/Button';
import { ResultsGrid } from '../results/ResultsGrid';
import { getYouTubeThumbnailUrl, getYouTubeVideoId } from '../../utils/youtube';

interface FrameReference {
  videoId: string;
  frameId: number;
  keyframeIndex?: number;
}

const isHeader = (values: string[]) =>
  values.some((value) => /^(video_id|frame_id|keyframe_index|rank|folder_id)$/i.test(value));

export const resolveInspectionVideoId = (videoId: string): string => {
  const match = /^L26_V(\d{3})$/i.exec(videoId.trim());
  if (!match) return videoId.trim();

  const videoNumber = Number(match[1]);
  if (videoNumber < 1 || videoNumber > 499) return videoId.trim();
  const split = videoNumber < 100
    ? 'a'
    : videoNumber < 200
      ? 'b'
      : videoNumber < 300
        ? 'c'
        : videoNumber < 400
          ? 'd'
          : 'e';
  return `L26${split}_V${match[1]}`;
};

export function parseFrameReferences(input: string): FrameReference[] {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const rows = lines.map((line) => line.split(/[,;\t]/).map((value) => value.trim().replace(/^['"]|['"]$/g, '')));
  const header = isHeader(rows[0]) ? rows.shift()!.map((value) => value.toLowerCase()) : null;
  const references: FrameReference[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    let videoId: string | undefined;
    let frameValue: string | undefined;
    let keyframeValue: string | undefined;

    if (header) {
      videoId = row[header.indexOf('video_id')];
      frameValue = row[header.indexOf('frame_id')];
      const keyframeIndex = header.indexOf('keyframe_index');
      keyframeValue = keyframeIndex >= 0 ? row[keyframeIndex] : undefined;
    } else if (row.length >= 4 && /^\d+$/.test(row[0])) {
      // Merged inspection CSV: rank,folder_id,video_id,frame_id,...
      [,, videoId, frameValue] = row;
    } else {
      // Headerless submission output can contain extra columns such as an
      // answer or k value. Its contract is still video_id,frame_id; only a
      // named keyframe_index column may supply the image ordinal.
      [videoId, frameValue] = row;
    }

    const frameId = Number(frameValue);
    const keyframeIndex = keyframeValue ? Number(keyframeValue) : undefined;
    if (!videoId || !Number.isInteger(frameId) || frameId < 0) continue;
    videoId = resolveInspectionVideoId(videoId);

    const key = `${videoId}:${frameId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    references.push({
      videoId,
      frameId,
      keyframeIndex: Number.isInteger(keyframeIndex) && keyframeIndex! > 0 ? keyframeIndex : undefined,
    });
  }

  return references;
}

export const resolveFrameTimestamp = (
  timestamp: number | null | undefined,
  frameId: number,
  fps: number,
) => typeof timestamp === 'number' && Number.isFinite(timestamp)
  ? timestamp
  : frameId / fps;

const resolveInspectionFps = (fpsMap: FpsMap, videoId: string): number => {
  const canonicalVideoId = videoId.replace(/^L26[a-e]_V/i, 'L26_V');
  return fpsMap[videoId]?.fps ?? fpsMap[canonicalVideoId]?.fps ?? 25;
};

const toCandidate = (detail: KeyframeDetail, rank: number, fpsMap: FpsMap): Candidate => {
  const exactMatch = detail.metadata.exact_metadata_match !== false;
  const fps = resolveInspectionFps(fpsMap, detail.video_id);
  // pts_time is the timestamp attached to this exact keyframe in the index.
  // frame_id / fps is only an estimate and can drift for variable-frame-rate
  // videos, so keep it strictly as a fallback for incomplete metadata.
  const timestamp = exactMatch
    ? resolveFrameTimestamp(detail.timestamp, detail.frame_id, fps)
    : detail.frame_id / fps;
  const youtubeThumbnail = getYouTubeThumbnailUrl(detail.watch_url);

  return ({
  candidate_id: `inspection_${detail.video_id}_${detail.frame_id}`,
  keyframe_id: detail.keyframe_id,
  video_id: detail.video_id,
  frame_id: detail.frame_id,
  timestamp,
  source: 'inspection',
  score: 0,
  rank,
  image_path: exactMatch ? detail.image_url : undefined,
  thumbnail_url: exactMatch ? detail.image_url : youtubeThumbnail,
  metadata: {
    ...detail.metadata,
    watch_url: detail.watch_url,
    keyframe_index: detail.keyframe_index,
    score_available: false,
    exact_metadata_match: exactMatch,
    fps,
  },
  });
};

const toUnavailableCandidate = (
  reference: FrameReference,
  rank: number,
  fpsMap: FpsMap,
  reason: unknown,
): Candidate => {
  const fps = resolveInspectionFps(fpsMap, reference.videoId);
  return {
    candidate_id: `inspection_${reference.videoId}_${reference.frameId}`,
    keyframe_id: `${reference.videoId}/${reference.frameId}`,
    video_id: reference.videoId,
    frame_id: reference.frameId,
    timestamp: reference.frameId / fps,
    source: 'inspection',
    score: 0,
    rank,
    metadata: {
      keyframe_index: reference.keyframeIndex,
      exact_metadata_match: false,
      metadata_status: 'unavailable',
      metadata_error: reason instanceof Error ? reason.message : String(reason),
      score_available: false,
      fps,
    },
  };
};

const formatTimestamp = (seconds: number) => {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = Math.floor(safeSeconds % 60);
  return `${minutes.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
};

function InspectionFramesRail({ candidate, onSelect }: {
  candidate: Candidate;
  onSelect: (candidate: Candidate) => void;
}) {
  const [frames, setFrames] = useState<LibraryFrame[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    setFrames([]);
    const loadAllFrames = async () => {
      const firstPage = await api.getLibraryVideo(candidate.video_id, 1, 100);
      const remainingPages = await Promise.all(
        Array.from(
          { length: Math.max(0, firstPage.total_pages - 1) },
          (_, index) => api.getLibraryVideo(candidate.video_id, index + 2, 100),
        ),
      );
      const uniqueFrames = new Map<number, LibraryFrame>();
      [firstPage, ...remainingPages]
        .flatMap((page) => page.frames)
        .forEach((frame) => {
          const existing = uniqueFrames.get(frame.frame_id);
          // Prefer the complete record. This prevents duplicate ES documents
          // from pairing a frame timestamp with a missing/wrong image ordinal.
          if (!existing || (existing.keyframe_index == null && frame.keyframe_index != null)) {
            uniqueFrames.set(frame.frame_id, frame);
          }
        });
      return [...uniqueFrames.values()].sort((a, b) => a.frame_id - b.frame_id);
    };
    loadAllFrames()
      .then((response) => { if (active) setFrames(response); })
      .catch(() => {
        if (active) {
          setFrames([]);
          setHasError(true);
        }
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [candidate.video_id]);

  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [frames, candidate.frame_id]);

  const selectFrame = (detail: LibraryFrame) => {
    const fps = typeof candidate.metadata?.fps === 'number' && candidate.metadata.fps > 0
      ? candidate.metadata.fps
      : 25;
    const timestamp = resolveFrameTimestamp(detail.timestamp, detail.frame_id, fps);
    onSelect({
      ...candidate,
      candidate_id: `inspection_${candidate.video_id}_${detail.frame_id}`,
      keyframe_id: `${candidate.video_id}/${detail.frame_id}`,
      video_id: candidate.video_id,
      frame_id: detail.frame_id,
      timestamp,
      image_path: detail.image_url,
      thumbnail_url: detail.image_url,
      metadata: {
        ...detail.metadata,
        watch_url: detail.watch_url ?? candidate.metadata?.watch_url,
        keyframe_index: detail.keyframe_index,
        exact_metadata_match: true,
        score_available: false,
        fps: candidate.metadata?.fps,
      },
    });
  };

  return (
    <aside className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-slate-50" aria-label={`Các frame có sẵn của ${candidate.video_id}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">Các frame có sẵn</h3>
          <p className="mt-0.5 text-[10px] text-slate-500">Chọn frame để chuyển video đến timestamp</p>
        </div>
        {isLoading && <span className="shrink-0 text-[10px] text-slate-400">Đang tải…</span>}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2 lg:max-h-[58vh]">
        {frames.map((frame) => {
          const isSelected = frame.frame_id === candidate.frame_id;
          const fps = typeof candidate.metadata?.fps === 'number' && candidate.metadata.fps > 0
            ? candidate.metadata.fps
            : 25;
          const timestamp = resolveFrameTimestamp(frame.timestamp, frame.frame_id, fps);
          const imageUrl = frame.image_url
            ? withFreshKeyframeImageUrl(frame.image_url)
            : getKeyframeImageUrl(candidate.video_id, frame.frame_id, frame.keyframe_index);
          return (
            <button
              key={frame.frame_id}
              ref={isSelected ? selectedRef : undefined}
              type="button"
              aria-current={isSelected ? 'true' : undefined}
              aria-label={`Frame ${frame.frame_id}, keyframe ${frame.keyframe_index ?? 'không rõ'}, ${formatTimestamp(timestamp)}`}
              onClick={() => selectFrame(frame)}
              className={`grid w-full grid-cols-[7rem_1fr] gap-2 overflow-hidden rounded-lg border bg-white p-1.5 text-left transition ${isSelected ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200 hover:border-blue-400 hover:bg-blue-50/40'}`}
            >
              <div className="aspect-video overflow-hidden rounded-md bg-slate-200">
                <img src={imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
              </div>
              <div className="min-w-0 self-center">
                <span className="block truncate font-mono text-[11px] font-semibold text-slate-800">Frame {frame.frame_id}</span>
                <span className="mt-0.5 block font-mono text-[10px] text-slate-500">Keyframe {frame.keyframe_index ?? '—'}</span>
                <span className="mt-1 flex items-center gap-1 font-mono text-[10px] text-slate-500"><Clock3 className="h-3 w-3" aria-hidden="true" />{formatTimestamp(timestamp)}</span>
                {isSelected && <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide text-blue-700">Đang chọn</span>}
              </div>
            </button>
          );
        })}
        {!isLoading && hasError && <p className="px-2 py-6 text-center text-xs text-rose-600">Không tải được danh sách frame.</p>}
        {!isLoading && !hasError && frames.length === 0 && <p className="px-2 py-6 text-center text-xs text-slate-500">Video chưa có frame khả dụng.</p>}
      </div>
    </aside>
  );
}

function InspectionDetailDialog({
  candidate,
  relatedFrames,
  onSelect,
  onAddSubmissionBlock,
  taskType,
  qaAnswer,
  onClose,
}: {
  candidate: Candidate;
  relatedFrames: Candidate[];
  onSelect: (candidate: Candidate) => void;
  onAddSubmissionBlock: (block: Omit<SubmissionBlock, 'id'>) => void;
  taskType: TaskType;
  qaAnswer?: string;
  onClose: () => void;
}) {
  const [blockK, setBlockK] = useState<10 | 20 | 30 | 50>(10);
  const [justAddedBlock, setJustAddedBlock] = useState(false);
  const watchUrl = typeof candidate.metadata?.watch_url === 'string' ? candidate.metadata.watch_url : null;
  const youtubeId = getYouTubeVideoId(watchUrl);
  const exactMatch = candidate.metadata?.exact_metadata_match !== false;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-label={`Kiểm tra ${candidate.video_id}`} className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="font-mono text-sm font-semibold">{candidate.video_id} · frame {candidate.frame_id}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {exactMatch ? 'Có metadata chính xác trong Elasticsearch' : 'Không có frame chính xác · đang dùng metadata cấp video'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <div className="flex items-center gap-0.5 px-1 font-mono text-[10px] text-slate-500">
                <span>k:</span>
                {([10, 20, 30, 50] as const).map((kValue) => (
                  <button
                    key={kValue}
                    type="button"
                    onClick={() => setBlockK(kValue)}
                    className={`rounded px-1.5 py-0.5 font-bold transition-colors ${blockK === kValue ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200'}`}
                  >
                    {kValue}
                  </button>
                ))}
              </div>
              <Button
                size="sm"
                variant="primary"
                className="h-7 gap-1 px-2.5 text-xs font-bold shadow-xs"
                onClick={() => {
                  onAddSubmissionBlock({
                    task_type: taskType,
                    video_id: candidate.video_id,
                    start_frame: candidate.frame_id,
                    k: blockK,
                    before: 0,
                    answer: qaAnswer,
                  });
                  setJustAddedBlock(true);
                  window.setTimeout(() => setJustAddedBlock(false), 2000);
                }}
                title={`Nộp dải ${blockK} frame bắt đầu từ Frame ${candidate.frame_id}`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{justAddedBlock ? 'Đã thêm dải!' : `+ Nộp dải ${blockK} frame`}</span>
              </Button>
            </div>
            <button type="button" onClick={onClose} aria-label="Đóng kiểm tra frame" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              {youtubeId ? (
                <iframe
                  key={`${youtubeId}-${Math.floor(candidate.timestamp)}`}
                  title={`Video ${candidate.video_id}`}
                  src={`https://www.youtube.com/embed/${youtubeId}?start=${Math.floor(candidate.timestamp)}&autoplay=1`}
                  className="h-full w-full"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : candidate.thumbnail_url ? (
                <img src={candidate.thumbnail_url} alt={`${candidate.video_id} frame ${candidate.frame_id}`} className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">Không tìm thấy URL video</div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-xs font-semibold text-slate-800">Frame đã paste của video này</h3>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700">
                  {relatedFrames.filter((frame) => frame.metadata?.exact_metadata_match === true).length}/{relatedFrames.length} có database
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {relatedFrames.map((frame) => {
                  const isInDatabase = frame.metadata?.exact_metadata_match === true;
                  return (
                    <button
                      key={frame.candidate_id}
                      type="button"
                      onClick={() => onSelect(frame)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition ${
                        isInDatabase
                          ? `cursor-pointer border-emerald-400 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200 hover:border-emerald-600 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${frame.candidate_id === candidate.candidate_id ? 'border-emerald-700 bg-emerald-100 ring-2 ring-emerald-400' : ''}`
                          : `cursor-pointer border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-500 ${frame.candidate_id === candidate.candidate_id ? 'border-amber-600 bg-amber-100 ring-2 ring-amber-300' : ''}`
                      }`}
                      title={`Mở video tại ${frame.timestamp.toFixed(2)} giây`}
                    >
                      <span className="block font-mono text-[10px] font-semibold">Frame {frame.frame_id}</span>
                      <span className={`mt-0.5 block text-[9px] ${isInDatabase ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {frame.timestamp.toFixed(2)}s · {isInDatabase ? 'Có database' : 'Video ước tính'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Metadata của frame</h3>
              <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
                <dt className="text-slate-500">video_id</dt><dd className="font-mono">{candidate.video_id}</dd>
                <dt className="text-slate-500">frame_id</dt><dd className="font-mono">{candidate.frame_id}</dd>
                <dt className="text-slate-500">timestamp</dt><dd className="font-mono">{candidate.timestamp.toFixed(3)}s</dd>
                <dt className="text-slate-500">keyframe_index</dt><dd className="font-mono">{String(candidate.metadata?.keyframe_index ?? '—')}</dd>
              </dl>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">{JSON.stringify(candidate.metadata ?? {}, null, 2)}</pre>
            </div>
          </div>

          <InspectionFramesRail candidate={candidate} onSelect={onSelect} />
        </div>
      </section>
    </div>
  );
}

export function InspectionPage({
  onAddSubmissionBlock,
  onResetSubmission,
  taskType = 'KIS',
  qaAnswer,
}: {
  onAddSubmissionBlock: (block: Omit<SubmissionBlock, 'id'>) => void;
  onResetSubmission: () => void;
  taskType?: TaskType;
  qaAnswer?: string;
}) {
  const [input, setInput] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const references = useMemo(() => parseFrameReferences(input), [input]);
  const handleLoad = async () => {
    if (references.length === 0) {
      setError('Không tìm thấy dòng hợp lệ. Hãy dùng định dạng video_id,frame_id.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setCandidates([]);
    setSelectedCandidate(null);
    onResetSubmission();

    const fpsMap = await api.getFpsMap().catch(() => ({} as FpsMap));
    const results = await Promise.allSettled(
      references.map((reference) =>
        api.getInspectionFrameDetail(reference.videoId, reference.frameId, reference.keyframeIndex)
      )
    );
    const loaded = results.map((result, index) =>
      result.status === 'fulfilled'
        ? toCandidate(result.value, index + 1, fpsMap)
        : toUnavailableCandidate(references[index], index + 1, fpsMap, result.reason)
    );
    const failedCount = results.filter((result) => result.status === 'rejected').length;

    setCandidates(loaded);
    setIsLoading(false);
    if (failedCount > 0) {
      setError(`${failedCount} frame không thể kiểm tra metadata. Các dòng này vẫn được giữ trong danh sách để đối chiếu.`);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Kiểm tra kết quả đã tìm kiếm</h2>
          <p className="mt-1 text-sm text-slate-500">
            Dán mỗi kết quả trên một dòng.
          </p>
        </div>

        <textarea
          aria-label="Danh sách kết quả cần kiểm tra"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={'L25_V001,1250\nL25_V007,28719\nL25_V012,14400,"20"'}
          className="min-h-40 w-full resize-y rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{references.length} frame hợp lệ</span>
          <Button onClick={() => void handleLoad()} disabled={isLoading || references.length === 0} variant="primary">
            {isLoading ? 'Đang tải thông tin...' : 'Tải và hiển thị frame'}
          </Button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      )}

      {candidates.length > 0 && (
        <ResultsGrid
          candidates={candidates}
          selectedCandidate={selectedCandidate}
          onSelectCandidate={setSelectedCandidate}
          hideScores
          highlightMetadataMatches
        />
      )}

      {selectedCandidate && (
        <InspectionDetailDialog
          candidate={selectedCandidate}
          relatedFrames={candidates.filter((item) => item.video_id === selectedCandidate.video_id)}
          onSelect={setSelectedCandidate}
          onAddSubmissionBlock={onAddSubmissionBlock}
          taskType={taskType}
          qaAnswer={qaAnswer}
          onClose={() => setSelectedCandidate(null)}
        />
      )}
    </div>
  );
}
