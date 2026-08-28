import React, { memo } from 'react';
import { ChevronRight, Film } from 'lucide-react';
import { getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import type { VideoResultGroup } from './groupCandidatesByVideo';

interface VideoResultCardProps {
  group: VideoResultGroup;
  isSelected: boolean;
  onSelect: (videoId: string) => void;
}

const getPrimaryScore = (group: VideoResultGroup): number => {
  if (group.videoScore != null) return group.videoScore;
  const candidate = group.primaryFrame;
  return candidate.final_score ?? candidate.rrf_normalized_score ?? candidate.score;
};

export const VideoResultCard: React.FC<VideoResultCardProps> = memo(({
  group,
  isSelected,
  onSelect,
}) => {
  const frame = group.primaryFrame;
  const thumbnailUrl = withFreshKeyframeImageUrl(
    frame.thumbnail_url
      || (frame.image_path?.startsWith('http://') || frame.image_path?.startsWith('https://')
        ? frame.image_path
        : getKeyframeImageUrl(frame.video_id, frame.frame_id, frame.metadata?.keyframe_index))
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(group.videoId)}
      aria-pressed={isSelected}
      className={`group overflow-hidden rounded-xl border bg-white text-left transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        isSelected
          ? 'border-blue-600 ring-2 ring-blue-600 ring-offset-1 shadow-md'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        <img
          src={thumbnailUrl}
          width={480}
          height={270}
          alt={`Frame đại diện của video ${group.videoId}`}
          loading={group.bestRank <= 4 ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
        />
        <span className="absolute bottom-2 right-2 rounded-md bg-slate-950/75 px-2 py-1 font-mono text-[10px] font-semibold text-white">
          Top #{group.bestRank}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-semibold text-slate-900">{group.videoId}</p>
          <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
            <Film className="h-3 w-3" aria-hidden="true" />
            {group.frames.length} matching frame{group.frames.length === 1 ? '' : 's'}
          </p>
          {group.eventCoverage != null && group.eventCount != null && (
            <p className="mt-1 text-[10px] font-medium text-blue-700">
              {Math.round(group.eventCoverage * group.eventCount)}/{group.eventCount} events
              {group.temporalMatch ? ' · đúng thứ tự' : ' · lệch thứ tự'}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-lg font-bold text-slate-900">
            {(getPrimaryScore(group) * 100).toFixed(0)}%
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </div>
      </div>
    </button>
  );
});
