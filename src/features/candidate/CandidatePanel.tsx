import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers,
  Tv,
  X,
} from 'lucide-react';
import { getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { ASRExtract, Candidate, CaptionExtract, KeyframeDetail, ObjectExtract, OCRExtract, SubmissionBlock, TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import { getYouTubeVideoId } from '../../utils/youtube';
import { getR2VideoUrl } from '../../utils/videoSource';
import { ScoreBreakdown } from '../results/ScoreBreakdown';
import { lockBodyScroll } from '../../utils/scrollLock';
import { SurroundingFrames } from './SurroundingFrames';

export interface CandidatePanelProps {
  candidate: Candidate;
  onClose: () => void;
  onSelectFrame: (vid: string, fid: number, detail?: KeyframeDetail) => void;
  onAddToSubmission?: (cand: Candidate) => void;
  onAddSubmissionBlock?: (block: Omit<SubmissionBlock, 'id'>) => void;
  taskType?: TaskType;
  qaAnswer?: string;
  isSubmitted: boolean;
  onPrevCandidate?: () => void;
  onNextCandidate?: () => void;
  candidateIndex?: number;
  totalCandidates?: number;
}

const formatTime = (seconds?: number | null) => {
  if (seconds == null) return '--:--';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds % 1) * 100);
  return `${minutes.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`;
};

const parseJsonSafely = <T = Record<string, unknown>>(val: unknown): T | null => {
  if (!val) return null;
  if (typeof val === 'object') return val as T;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return JSON.parse(trimmed) as T;
      } catch {
        return null;
      }
    }
  }
  return null;
};

export const CandidatePanel: React.FC<CandidatePanelProps> = ({
  candidate,
  onClose,
  onSelectFrame,
  onAddToSubmission,
  onAddSubmissionBlock,
  taskType = 'KIS',
  qaAnswer,
  isSubmitted,
  onPrevCandidate,
  onNextCandidate,
  candidateIndex,
  totalCandidates,
}) => {
  const [blockK, setBlockK] = useState<number>(20);
  const [justAddedBlock, setJustAddedBlock] = useState(false);
  const [previewMode, setPreviewMode] = useState<'frame' | 'youtube' | 'r2'>('frame');
  const [copiedOcr, setCopiedOcr] = useState(false);
  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;
  const scoreAvailable = candidate.metadata?.score_available !== false;
  const timestampAvailable = candidate.metadata?.timestamp_available !== false;
  const watchUrl =
    typeof candidate.metadata?.watch_url === 'string'
      ? candidate.metadata.watch_url
      : undefined;
  const youtubeId = getYouTubeVideoId(watchUrl);
  const r2VideoUrl = getR2VideoUrl(candidate.video_id);

  const hasPrev = onPrevCandidate != null && candidateIndex != null && candidateIndex > 0;
  const hasNext =
    onNextCandidate != null &&
    candidateIndex != null &&
    totalCandidates != null &&
    candidateIndex < totalCandidates - 1;

  // Reset to frame preview when navigating to a different candidate so a stale
  // r2/youtube mode does not leave a blank player.
  useEffect(() => {
    setPreviewMode('frame');
  }, [candidate.video_id, candidate.frame_id]);

  // Keyboard navigation & body scroll lock for modal lightbox
  useEffect(() => {
    const unlock = lockBodyScroll();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft' && hasPrev && onPrevCandidate) {
        event.preventDefault();
        onPrevCandidate();
      } else if (event.key === 'ArrowRight' && hasNext && onNextCandidate) {
        event.preventDefault();
        onNextCandidate();
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        !isSubmitted &&
        onAddToSubmission &&
        !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
      ) {
        event.preventDefault();
        onAddToSubmission(candidate);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unlock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, onPrevCandidate, onNextCandidate, onAddToSubmission, candidate, isSubmitted, hasPrev, hasNext]);

  // Extract structured caption data safely (supports raw objects and JSON strings)
  const rawCaption = candidate.metadata?.caption;
  const parsedCaptionJson = parseJsonSafely<Record<string, unknown>>(rawCaption);
  const captionObj: CaptionExtract =
    parsedCaptionJson ||
    (typeof rawCaption === 'object' && rawCaption !== null
      ? (rawCaption as CaptionExtract)
      : typeof rawCaption === 'string'
        ? { caption: rawCaption }
        : {});

  const rawCaptionStr = typeof rawCaption === 'string' ? rawCaption.trim() : '';
  const isRawJsonString = rawCaptionStr.startsWith('{') && rawCaptionStr.endsWith('}');

  const mainCaptionText =
    (typeof captionObj.caption === 'string' && captionObj.caption.trim()) ||
    (typeof (captionObj as Record<string, unknown>).description === 'string' &&
      ((captionObj as Record<string, unknown>).description as string)) ||
    (rawCaptionStr && !isRawJsonString
      ? rawCaptionStr
      : 'Chưa có mô tả chính cho khung hình này.');

  const sceneList = Array.isArray(captionObj.scene)
    ? captionObj.scene.filter((s): s is string => typeof s === 'string')
    : typeof captionObj.scene === 'string'
      ? [captionObj.scene]
      : [];
  const actionsList = Array.isArray(captionObj.actions)
    ? captionObj.actions.filter((a): a is string => typeof a === 'string')
    : typeof captionObj.actions === 'string'
      ? [captionObj.actions]
      : [];
  const relationsList = Array.isArray(captionObj.relations)
    ? captionObj.relations.filter((r): r is string => typeof r === 'string')
    : typeof captionObj.relations === 'string'
      ? [captionObj.relations]
      : [];
  const uniqueCluesList = Array.isArray(captionObj.unique_clues)
    ? captionObj.unique_clues.filter((c): c is string => typeof c === 'string')
    : typeof captionObj.unique_clues === 'string'
      ? [captionObj.unique_clues]
      : [];

  // Extract structured OCR data safely
  const rawOcr =
    candidate.metadata?.ocr ??
    candidate.metadata?.ocr_text ??
    candidate.metadata?.ocr_concat;
  const parsedOcrJson = parseJsonSafely<Record<string, unknown>>(rawOcr);
  const ocrObj: OCRExtract =
    parsedOcrJson ||
    (typeof rawOcr === 'object' && rawOcr !== null
      ? (rawOcr as OCRExtract)
      : typeof rawOcr === 'string'
        ? { ocr_concat: rawOcr }
        : {});

  let ocrConcatText =
    ocrObj.ocr_concat ||
    (typeof (ocrObj as Record<string, unknown>).text === 'string'
      ? ((ocrObj as Record<string, unknown>).text as string)
      : '');
  if (!ocrConcatText && Array.isArray(ocrObj.texts)) {
    ocrConcatText = ocrObj.texts.join(' ');
  }
  if (!ocrConcatText && Array.isArray(ocrObj.detections)) {
    ocrConcatText = ocrObj.detections.map((d) => d.text).filter(Boolean).join(' ');
  }
  if (!ocrConcatText && Array.isArray((captionObj as Record<string, unknown>).ocr_queries)) {
    ocrConcatText = ((captionObj as Record<string, unknown>).ocr_queries as string[]).join(' ');
  }

  // Extract ASR transcript metadata from dedicated speech-search results.
  const rawAsr = candidate.metadata?.asr;
  const parsedAsrJson = parseJsonSafely<Record<string, unknown>>(rawAsr);
  const asrObj: ASRExtract =
    parsedAsrJson ||
    (typeof rawAsr === 'object' && rawAsr !== null
      ? (rawAsr as ASRExtract)
      : {});
  const asrText = typeof asrObj.text === 'string' ? asrObj.text.trim() : '';
  const asrRange = typeof asrObj.start_ms === 'number' && typeof asrObj.end_ms === 'number'
    ? `${(asrObj.start_ms / 1000).toFixed(2)}s – ${(asrObj.end_ms / 1000).toFixed(2)}s`
    : null;

  // Extract structured Object data safely
  const rawObject =
    candidate.metadata?.object ??
    candidate.metadata?.detected_objects ??
    candidate.metadata?.objects_list;
  const parsedObjectJson = parseJsonSafely<Record<string, unknown>>(rawObject);
  const objectObj: ObjectExtract =
    parsedObjectJson ||
    (typeof rawObject === 'object' && rawObject !== null
      ? (rawObject as ObjectExtract)
      : Array.isArray(rawObject)
        ? { objects_list: rawObject.filter((o): o is string => typeof o === 'string') }
        : {});

  let detectedObjectsList = Array.isArray(objectObj.objects_list)
    ? objectObj.objects_list.filter((o): o is string => typeof o === 'string')
    : [];

  // Fallback: inherit objects_list from parsed caption JSON if object metadata is absent
  if (
    !detectedObjectsList.length &&
    Array.isArray((captionObj as Record<string, unknown>).objects_list)
  ) {
    detectedObjectsList = (
      (captionObj as Record<string, unknown>).objects_list as string[]
    ).filter((o): o is string => typeof o === 'string');
  }

  const handleCopyOcr = () => {
    if (!ocrConcatText) return;
    navigator.clipboard.writeText(ocrConcatText);
    setCopiedOcr(true);
    setTimeout(() => setCopiedOcr(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 backdrop-blur-xs"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-modal-title"
        className="flex h-[94vh] max-h-[96vh] w-[96vw] max-w-[1720px] 2xl:max-w-[1840px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-in fade-in zoom-in-98 duration-150"
      >
        {/* Modal Lightbox Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              title="Quay lại danh sách frames của video này (Phím Esc)"
              aria-label="Quay lại danh sách frames"
            >
              <ChevronLeft className="h-4 w-4 text-slate-500" />
              <span id="candidate-modal-title" className="font-mono font-semibold text-slate-900">{candidate.video_id}</span>
              <span className="hidden sm:inline text-slate-500">· Danh sách frame</span>
            </button>

            <span className="text-slate-300">·</span>
            <span className="font-mono text-xs text-slate-600">
              Khung <strong className="text-slate-900">{candidate.frame_id}</strong>
              {timestampAvailable ? ` (${formatTime(candidate.timestamp)})` : ''}
            </span>

            {candidateIndex != null && totalCandidates != null && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                Candidate {candidateIndex + 1} / {totalCandidates}
              </span>
            )}
          </div>
          {/* Center / Navigation controls */}
          <div className="flex items-center gap-1.5">
            {onPrevCandidate && (
              <Button
                size="sm"
                variant="secondary"
                disabled={!hasPrev}
                onClick={onPrevCandidate}
                className="h-8 gap-1 px-2.5 text-xs"
                title="Candidate trước trong danh sách kết quả (Phím ←)"
                aria-label="Candidate trước"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Trước</span>
              </Button>
            )}

            {onNextCandidate && (
              <Button
                size="sm"
                variant="secondary"
                disabled={!hasNext}
                onClick={onNextCandidate}
                className="h-8 gap-1 px-2.5 text-xs"
                title="Candidate sau trong danh sách kết quả (Phím →)"
                aria-label="Candidate sau"
              >
                <span className="hidden sm:inline">Sau</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}

            {onAddSubmissionBlock ? (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <div className="flex items-center gap-0.5 px-1 font-mono text-[10px] text-slate-500">
                  <span>k:</span>
                  {([10, 20, 30, 50] as const).map((kVal) => (
                    <button
                      key={kVal}
                      type="button"
                      onClick={() => setBlockK(kVal)}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                        blockK === kVal
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {kVal}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="primary"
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
                    setTimeout(() => setJustAddedBlock(false), 2000);
                  }}
                  className="h-7 gap-1 px-2.5 text-xs font-bold shadow-xs"
                  title={`Nộp dải ${blockK} frame bắt đầu từ Frame ${candidate.frame_id}`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {justAddedBlock ? 'Đã thêm dải!' : `+ Nộp dải ${blockK} frame`}
                  </span>
                </Button>
              </div>
            ) : onAddToSubmission ? (
              <Button
                size="sm"
                variant={isSubmitted ? 'secondary' : 'primary'}
                disabled={isSubmitted}
                onClick={() => onAddToSubmission(candidate)}
                className="h-8 gap-1 px-3 text-xs"
                title="Thêm khung hình này vào danh sách nộp bài (Phím Enter)"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{isSubmitted ? 'Đã thêm' : 'Thêm vào nộp bài'}</span>
              </Button>
            ) : null}

            <Button
              size="sm"
              variant="ghost"
              onClick={onClose}
              className="h-8 w-8 p-0 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              title="Đóng cửa sổ chi tiết (Phím Esc)"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Modal Lightbox Body */}
        <div className="overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="space-y-3">
              <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-sm">
                {previewMode === 'r2' && r2VideoUrl ? (
                  <video
                    key={r2VideoUrl}
                    src={r2VideoUrl}
                    className="h-full w-full"
                    controls
                    autoPlay
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const t = candidate.timestamp || 0;
                      if (Number.isFinite(t) && t > 0) e.currentTarget.currentTime = t;
                    }}
                    title={`Video ${candidate.video_id}`}
                  />
                ) : previewMode === 'youtube' && youtubeId ? (
                  <iframe
                    title={`Khung ${candidate.frame_id} của video ${candidate.video_id}`}
                    src={`https://www.youtube.com/embed/${youtubeId}?start=${Math.floor(candidate.timestamp || 0)}&autoplay=1`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="relative h-full w-full">
                    <img
                      src={
                        withFreshKeyframeImageUrl(candidate.thumbnail_url ||
                        (candidate.image_path?.startsWith('http://') || candidate.image_path?.startsWith('https://')
                          ? candidate.image_path
                          : getKeyframeImageUrl(
                              candidate.video_id,
                              candidate.frame_id,
                              candidate.metadata?.keyframe_index
                            )))
                      }
                      alt={`Khung ${candidate.frame_id} của ${candidate.video_id}`}
                      width={960}
                      height={540}
                      className="h-full w-full object-contain"
                      onError={(e) => {
                        const fallback = new URL(
                          getKeyframeImageUrl(
                            candidate.video_id,
                            candidate.frame_id,
                            candidate.metadata?.keyframe_index
                          ),
                          window.location.href
                        ).href;
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        } else {
                          e.currentTarget.onerror = null;
                        }
                      }}
                    />
                  </div>
                )}

                {(youtubeId || r2VideoUrl) && (
                  <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/70 p-1 backdrop-blur-sm">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('frame')}
                      className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        previewMode === 'frame'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <ImageIcon className="h-3 w-3" />
                      Ảnh khung hình
                    </button>
                    {r2VideoUrl ? (
                      <button
                        type="button"
                        onClick={() => setPreviewMode('r2')}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          previewMode === 'r2'
                            ? 'bg-red-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Tv className="h-3 w-3" />
                        Video ({formatTime(candidate.timestamp)})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewMode('youtube')}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          previewMode === 'youtube'
                            ? 'bg-red-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Tv className="h-3 w-3" />
                        YouTube ({formatTime(candidate.timestamp)})
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                <SurroundingFrames
                  videoId={candidate.video_id}
                  frameId={candidate.frame_id}
                  keyframeIndex={candidate.metadata?.keyframe_index}
                  onSelectFrame={onSelectFrame}
                />
              </div>
            </div>

            {/* Right Column: Refined Unified Inspector Column */}
            <div className="max-h-[calc(94vh-8.5rem)] space-y-3 overflow-y-auto pr-2">
              {/* Card 1: Score & Rank Overview */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700">
                      #{candidate.rank || 1}
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      <span>Điểm số</span> <span className="font-normal text-slate-400">· Xếp hạng</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xl font-bold text-blue-600">
                      {scoreAvailable ? `${(finalScore * 100).toFixed(1)}%` : '—'}
                    </span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 uppercase">
                      {candidate.metadata?.retrieval_backend || candidate.source || 'visual'}
                    </span>
                  </div>
                </div>

                <div className="pt-2.5">
                  <ScoreBreakdown candidate={candidate} />
                </div>
              </div>

              {/* Card 2: Extracted DB Document Fields (Unified, Refined, Exact DB Names) */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  <FileText className="h-3.5 w-3.5 text-blue-600" />
                  <span>Database Extract &amp; Fields</span>
                </div>

                {/* caption.caption */}
                <div className="space-y-1">
                  <div className="font-mono text-[10px] font-semibold text-slate-500">
                    caption.caption
                  </div>
                  <div className="rounded-md border border-slate-100 bg-slate-50/70 p-2.5 text-xs font-normal leading-relaxed text-slate-800">
                    {mainCaptionText}
                  </div>
                </div>

                {/* caption.scene */}
                {sceneList.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-mono text-[10px] font-semibold text-slate-500">
                      caption.scene
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sceneList.map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-amber-200 bg-amber-50/80 px-2 py-0.5 font-mono text-[10px] text-amber-800"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* caption.unique_clues */}
                {uniqueCluesList.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-500">
                      <span>caption.unique_clues</span>
                      <span className="text-[9px] text-slate-400 font-normal">{uniqueCluesList.length} items</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {uniqueCluesList.map((c, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-rose-200 bg-rose-50/80 px-2 py-0.5 font-mono text-[10px] text-rose-800"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* caption.relations */}
                {relationsList.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-500">
                      <span>caption.relations</span>
                      <span className="text-[9px] text-slate-400 font-normal">{relationsList.length} items</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {relationsList.map((r, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-purple-200 bg-purple-50/80 px-2 py-0.5 font-mono text-[10px] text-purple-800"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* caption.actions */}
                {actionsList.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-500">
                      <span>caption.actions</span>
                      <span className="text-[9px] text-slate-400 font-normal">{actionsList.length} items</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {actionsList.map((a, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-blue-200 bg-blue-50/80 px-2 py-0.5 font-mono text-[10px] text-blue-800"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* object.objects_list */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-500">
                    <span>object.objects_list</span>
                    <span className="text-[9px] text-slate-400 font-normal">{detectedObjectsList.length} items</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detectedObjectsList.length > 0 ? (
                      detectedObjectsList.map((object, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800"
                        >
                          {object}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] italic text-slate-400">Chưa ghi nhận vật thể nào.</span>
                    )}
                  </div>
                </div>

                {/* ocr.ocr_concat */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-500">
                    <span>ocr.ocr_concat</span>
                    {ocrConcatText && (
                      <button
                        type="button"
                        onClick={handleCopyOcr}
                        className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-blue-600 hover:text-blue-700"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedOcr ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    )}
                  </div>
                  {ocrConcatText ? (
                    <div className="rounded-md border border-slate-100 bg-slate-50/70 p-2 font-mono text-[11px] leading-relaxed text-slate-900">
                      {ocrConcatText}
                    </div>
                  ) : (
                    <span className="text-[10px] italic text-slate-400">Không ghi nhận văn bản OCR cho khung hình này.</span>
                  )}
                </div>

                {/* asr-extract.text */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-violet-700">
                    <span>asr-extract.text</span>
                    {asrRange && <span className="font-normal text-slate-400">{asrRange}</span>}
                  </div>
                  {asrText ? (
                    <div className="rounded-md border border-violet-100 bg-violet-50/70 p-2 font-mono text-[11px] leading-relaxed text-violet-950">
                      {asrText}
                    </div>
                  ) : (
                    <span className="text-[10px] italic text-slate-400">Không ghi nhận transcript ASR cho khung hình này.</span>
                  )}
                </div>
              </div>

              {/* Card 3: Metadata & Database Record */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2 font-mono text-[10px]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 border-b border-slate-100 pb-2 font-sans">
                  <Layers className="h-3.5 w-3.5 text-slate-600" />
                  <span>Metadata &amp; Database Index</span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-slate-700">
                  <div>
                    <span className="text-slate-400">video_id:</span> {candidate.video_id}
                  </div>
                  <div>
                    <span className="text-slate-400">frame_id:</span> {candidate.frame_id}
                  </div>
                  <div>
                    <span className="text-slate-400">timestamp:</span> {timestampAvailable ? `${candidate.timestamp}s` : '—'}
                  </div>
                  <div>
                    <span className="text-slate-400">backend:</span>{' '}
                    <span className="font-semibold text-blue-600">
                      {candidate.metadata?.retrieval_backend || candidate.source}
                    </span>
                  </div>
                  {candidate.metadata?.embedding_model && (
                    <div className="col-span-2">
                      <span className="text-slate-400">model:</span> {candidate.metadata.embedding_model}
                    </div>
                  )}
                  {candidate.metadata?.point_id && (
                    <div>
                      <span className="text-slate-400">point_id:</span> {String(candidate.metadata.point_id)}
                    </div>
                  )}
                  {candidate.metadata?.full_keyframe_id && (
                    <div>
                      <span className="text-slate-400">keyframe_id:</span> {String(candidate.metadata.full_keyframe_id)}
                    </div>
                  )}
                  {asrObj.chunk_index != null && (
                    <div>
                      <span className="text-slate-400">asr chunk_index:</span> {String(asrObj.chunk_index)}
                    </div>
                  )}
                  {asrObj.point_id && (
                    <div className="col-span-2">
                      <span className="text-slate-400">asr point_id:</span> {String(asrObj.point_id)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Lightbox Footer Hint */}
        <footer className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 font-mono">
          <div className="flex items-center gap-3">
            <span><strong className="text-slate-700">Esc</strong> Đóng</span>
            <span>·</span>
            <span><strong className="text-slate-700">← / →</strong> Candidate trước/sau</span>
            <span>·</span>
            <span><strong className="text-slate-700">Enter</strong> Thêm vào nộp bài</span>
          </div>
          <div className="hidden sm:block text-slate-400">
            {candidate.video_id} · Frame #{candidate.frame_id}
          </div>
        </footer>
      </section>
    </div>
  );
};
