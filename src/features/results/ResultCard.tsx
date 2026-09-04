import React, { memo, useEffect, useRef, useState } from 'react';
import { Check, ImageOff, LoaderCircle, X } from 'lucide-react';
import { getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { Candidate } from '../../api/types';

interface ResultCardProps {
  candidate: Candidate;
  isSelected: boolean;
  onSelect: (cand: Candidate) => void;
  onAcceptCandidate?: (cand: Candidate) => void;
  onRejectCandidate?: (cand: Candidate) => void;
  status?: 'accepted' | 'rejected' | 'none';
  isDebugMode?: boolean;
  hideScores?: boolean;
  highlightMetadataMatches?: boolean;
  hideMissingMetadataImages?: boolean;
}

const formatTime = (seconds?: number | null) => {
  if (seconds == null) return '--:--';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

function getSourceBadgeLabel(cand: Candidate): string {
  const backend = cand.metadata?.retrieval_backend;
  if (backend === 'qdrant_siglip2') return 'Visual · SigLIP';
  if (backend === 'qdrant_caption') return 'Caption · Qwen';
  if (backend === 'hybrid_caption') return 'Caption · Hybrid';
  if (backend === 'es_caption') return 'ES · Caption';
  if (backend === 'es_ocr') return 'ES · OCR';
  if (backend === 'es_object') return 'ES · Object';
  if (backend === 'es_asr') return 'ES · ASR';
  if (cand.source === 'visual') return 'Visual · SigLIP';
  if (cand.source === 'caption') return 'Caption';
  if (cand.source === 'ocr') return 'OCR';
  if (cand.source === 'object') return 'Object';
  if (cand.source === 'asr') return 'ASR';
  return String(cand.source || 'visual');
}

function getStatusBadge(cand: Candidate): { label: string; className: string; title?: string } {
  const isFallback = cand.metadata?.is_fallback;
  const embeddingMode = cand.metadata?.embedding_mode;

  if (isFallback) {
    return {
      label: 'Fallback',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
      title: 'Kết quả fallback từ mock engine',
    };
  }

  if (embeddingMode === 'fake') {
    return {
      label: 'Fake embed',
      className: 'bg-yellow-50 text-yellow-800 border-yellow-300',
      title: 'Fake embedding - không dùng để đánh giá semantic relevance',
    };
  }

  return {
    label: 'Live',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    title: 'Dữ liệu truy vấn trực tiếp từ database thật',
  };
}

export const ResultCard: React.FC<ResultCardProps> = memo(({
  candidate,
  isSelected,
  onSelect,
  onAcceptCandidate,
  onRejectCandidate,
  status = 'none',
  isDebugMode = false,
  hideScores = false,
  highlightMetadataMatches = false,
  hideMissingMetadataImages = false,
}) => {
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imageRef = useRef<HTMLImageElement>(null);
  const hasRerankScore = candidate.final_score != null;
  const hasRrfScore = candidate.fused_score != null;
  const rerankScore = hasRerankScore ? candidate.final_score : undefined;
  const primaryScore = rerankScore ?? candidate.rrf_normalized_score ?? candidate.score;
  const primaryScoreLabel = rerankScore != null ? 'Final score' : hasRrfScore ? 'Fusion score' : 'Score';
  const exactImageUrl = withFreshKeyframeImageUrl(
    candidate.thumbnail_url ||
    (candidate.image_path?.startsWith('http://') || candidate.image_path?.startsWith('https://')
      ? candidate.image_path
      : getKeyframeImageUrl(
          candidate.video_id,
          candidate.frame_id,
          candidate.metadata?.keyframe_index
        ))
  );
  const isPriority = candidate.rank <= 4;
  const statusBadge = getStatusBadge(candidate);
  const sourceLabel = getSourceBadgeLabel(candidate);
  const asrMetadata = candidate.metadata?.asr;
  const asrText = asrMetadata && typeof asrMetadata === 'object' && 'text' in asrMetadata
    ? String(asrMetadata.text ?? '')
    : '';
  const isExactMetadataMatch =
    highlightMetadataMatches && candidate.metadata?.exact_metadata_match === true;
  const shouldHideImage =
    hideMissingMetadataImages && candidate.metadata?.exact_metadata_match === false;

  useEffect(() => {
    setImageState('loading');
    // Cached images can finish before React receives the native load event.
    // Read the DOM state after rendering so the thumbnail never remains hidden
    // behind the loading skeleton in that case.
    const image = imageRef.current;
    if (image?.complete) {
      setImageState(image.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [exactImageUrl]);

  return (
    <article
      onClick={() => onSelect(candidate)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(candidate);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Mở chi tiết ${candidate.video_id}, frame ${candidate.frame_id}`}
      className={`group relative cursor-pointer overflow-hidden rounded-xl border bg-white transition-[border-color,box-shadow,opacity] duration-200 [content-visibility:auto] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        isSelected
          ? 'border-blue-600 ring-2 ring-blue-600 ring-offset-1 shadow-md'
          : isExactMetadataMatch
            ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-200 shadow-sm'
          : status === 'accepted'
            ? 'border-emerald-500 bg-emerald-50/20'
            : status === 'rejected'
              ? 'border-red-300 opacity-60'
              : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
        {onAcceptCandidate && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAcceptCandidate(candidate);
            }}
            className={`rounded p-1 shadow-sm transition-colors ${
              status === 'accepted'
                ? 'bg-emerald-600 text-white'
                : 'bg-white/90 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
            title="Đồng ý candidate này"
            aria-label={`Đồng ý ${candidate.video_id}, frame ${candidate.frame_id}`}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        )}
        {onRejectCandidate && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRejectCandidate(candidate);
            }}
            className={`rounded p-1 shadow-sm transition-colors ${
              status === 'rejected'
                ? 'bg-red-600 text-white'
                : 'bg-white/90 text-slate-700 hover:bg-red-50 hover:text-red-700'
            }`}
            title="Loại bỏ candidate này"
            aria-label={`Loại bỏ ${candidate.video_id}, frame ${candidate.frame_id}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {shouldHideImage ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-100 text-slate-500">
            <ImageOff className="h-6 w-6 text-slate-400" />
            <span className="text-[10px] font-medium">Không có ảnh trong database</span>
          </div>
        ) : imageState === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center text-slate-400">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            <span className="sr-only">Đang tải frame…</span>
          </div>
        )}

        {!shouldHideImage && imageState === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-slate-400">
            <ImageOff className="h-5 w-5" />
            <span className="text-[10px]">Không tải được frame</span>
          </div>
        )}

        {!shouldHideImage && imageState !== 'error' && (
          <img
            ref={imageRef}
            src={exactImageUrl}
            width={480}
            height={270}
            alt={`Khung ${candidate.frame_id} của ${candidate.video_id}`}
            loading={isPriority ? 'eager' : 'lazy'}
            decoding="async"
            className={`h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 ${
              imageState === 'loaded' ? 'opacity-100' : 'opacity-0'
            }`}
            onLoad={() => setImageState('loaded')}
            onError={() => setImageState('error')}
          />
        )}

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent px-2.5 pb-2 pt-8">
          <span
            className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow-sm ${statusBadge.className}`}
            title={statusBadge.title}
          >
            {statusBadge.label}
          </span>
          <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
            #{candidate.rank}
          </span>
        </div>
      </div>

      <div className="space-y-3 p-3 text-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-semibold text-slate-900">{candidate.video_id}</p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
              Frame {candidate.frame_id} <span className="px-1 text-slate-300">•</span> {formatTime(candidate.timestamp)}
            </p>
          </div>
          {!hideScores && <span className="shrink-0 text-right">
            <span className="block text-[9px] font-medium uppercase tracking-wide text-slate-400">{primaryScoreLabel}</span>
            <span className="font-mono text-lg font-bold leading-5 text-slate-900">
              {(primaryScore * 100).toFixed(0)}%
            </span>
          </span>}
        </div>

        {asrText && (
          <p className="line-clamp-3 rounded-md border border-violet-100 bg-violet-50 px-2 py-1.5 text-[10px] leading-relaxed text-violet-900" title={asrText}>
            {asrText}
          </p>
        )}

        {candidate.metadata?.matched_events && candidate.metadata.matched_events.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {candidate.metadata.matched_events.map((eventId) => (
              <span
                key={eventId}
                title={candidate.metadata?.event_labels?.[eventId] || eventId}
                className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700"
              >
                {eventId}
              </span>
            ))}
          </div>
        )}

        {!hideScores && <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px]">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-slate-500">
            {hasRrfScore && (
              <span title="Raw Reciprocal Rank Fusion score">
                RRF <span className="font-mono font-medium text-slate-700">{candidate.fused_score?.toFixed(4)}</span>
              </span>
            )}
            {candidate.vlm_score != null && (
              <span title="VLM visual verification score" className="text-emerald-700">
                VLM <span className="font-mono font-semibold text-emerald-800">{(candidate.vlm_score * 100).toFixed(0)}%</span>
              </span>
            )}
            {candidate.text_llm_score != null && (
              <span title="Text LLM relevance score" className="text-indigo-700">
                Text <span className="font-mono font-medium text-indigo-800">{(candidate.text_llm_score * 100).toFixed(0)}%</span>
              </span>
            )}
            {candidate.rerank_mode == null &&
              candidate.vlm_score == null &&
              candidate.text_llm_score == null &&
              candidate.llm_score != null && (
              <span title="Final score after LLM text reranking">
                LLM <span className="font-mono font-medium text-slate-700">{(candidate.llm_score * 100).toFixed(0)}%</span>
              </span>
            )}
            {!hasRrfScore && rerankScore == null && <span>Backend rank</span>}
          </div>
          <span
            className="max-w-[48%] truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-medium text-slate-600"
            title={sourceLabel}
          >
            {sourceLabel}
          </span>
        </div>}

        {isDebugMode && candidate.source_ranks && (
          <div className="flex flex-wrap gap-1 border-t border-slate-100 pt-1 font-mono text-[10px] text-slate-500">
            {Object.entries(candidate.source_ranks).map(([source, rank]) => (
              <span key={source} className="rounded border border-slate-200 bg-slate-100 px-1">
                {source}: #{rank}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
});
