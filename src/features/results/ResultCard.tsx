import React, { useEffect, useState } from 'react';
import { Check, ImageOff, LoaderCircle, X } from 'lucide-react';
import { getKeyframeImageUrl } from '../../api/client';
import { Candidate } from '../../api/types';

interface ResultCardProps {
  candidate: Candidate;
  isSelected: boolean;
  onSelect: (cand: Candidate) => void;
  onAcceptCandidate?: (cand: Candidate) => void;
  onRejectCandidate?: (cand: Candidate) => void;
  status?: 'accepted' | 'rejected' | 'none';
  isDebugMode?: boolean;
}

const formatTime = (seconds?: number | null) => {
  if (seconds == null) return '--:--';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const ResultCard: React.FC<ResultCardProps> = ({
  candidate,
  isSelected,
  onSelect,
  onAcceptCandidate,
  onRejectCandidate,
  status = 'none',
  isDebugMode = false,
}) => {
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;
  const exactImageUrl =
    candidate.image_path || getKeyframeImageUrl(candidate.video_id, candidate.frame_id);
  const isPriority = candidate.rank <= 4;

  useEffect(() => {
    setImageState('loading');
  }, [exactImageUrl]);

  return (
    <article
      onClick={() => onSelect(candidate)}
      className={`group relative cursor-pointer overflow-hidden rounded-lg border bg-white transition-all ${
        isSelected
          ? 'border-2 border-blue-600 bg-blue-50/20 shadow-sm'
          : 'border-slate-200 hover:border-slate-300'
      } ${status === 'rejected' ? 'opacity-50' : ''} ${
        status === 'accepted' ? 'ring-2 ring-emerald-500/50' : ''
      }`}
    >
      <div className="absolute right-2 top-2 z-10 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
        {onAcceptCandidate && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onAcceptCandidate(candidate);
            }}
            aria-label="Thêm vào nộp bài"
            title="Thêm vào nộp bài"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-700 shadow-sm transition-colors hover:bg-emerald-600 hover:text-white"
          >
            <Check className="h-4 w-4" />
          </button>
        )}
        {onRejectCandidate && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onRejectCandidate(candidate);
            }}
            aria-label="Loại kết quả"
            title="Loại kết quả"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-700 shadow-sm transition-colors hover:bg-rose-600 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="relative aspect-video overflow-hidden border-b border-slate-100 bg-slate-100">
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-1 text-slate-400 transition-opacity ${
            imageState === 'loaded' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <ImageOff className="h-5 w-5" />
          {imageState === 'error' ? (
            <span className="text-[11px]">Không tải được frame</span>
          ) : (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              <span className="text-[11px]">Đang tải frame…</span>
            </>
          )}
        </div>
        {imageState !== 'error' && (
          <img
            src={exactImageUrl}
            alt={`Khung ${candidate.frame_id} của ${candidate.video_id}`}
            className={`relative h-full w-full object-cover transition-opacity ${
              imageState === 'loaded' ? 'opacity-100' : 'opacity-0'
            }`}
            loading={isPriority ? 'eager' : 'lazy'}
            decoding={isPriority ? 'sync' : 'async'}
            onLoad={() => setImageState('loaded')}
            onError={() => setImageState('error')}
          />
        )}
      </div>

      <div className="space-y-1 p-2.5 text-xs">
        <div className="flex items-center justify-between gap-2 font-medium text-slate-900">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="font-mono text-[11px] text-slate-400">#{candidate.rank}</span>
            <span className="truncate font-mono">{candidate.video_id}</span>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-slate-500">
            Khung {candidate.frame_id} · {formatTime(candidate.timestamp)}
          </span>
        </div>

        <div className="flex items-center justify-between pt-0.5 text-[11px]">
          <span className="text-slate-500">
            Điểm{' '}
            <span className="font-mono font-semibold text-slate-900">
              {(finalScore * 100).toFixed(1)}%
            </span>
          </span>
          <span className="capitalize text-slate-400">{candidate.source}</span>
        </div>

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
};
