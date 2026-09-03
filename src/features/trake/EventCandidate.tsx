import React, { useState } from 'react';
import { Candidate } from '../../api/types';
import { getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { Button } from '../../components/Button';
import { Check, Film } from 'lucide-react';

interface EventCandidateProps {
  eventIndex: number;
  frameId: number;
  videoId: string;
  candidate?: Candidate;
  isSelected?: boolean;
  onSelect?: () => void;
  onAddToSubmission?: (frameId: number) => void;
}

export const EventCandidate: React.FC<EventCandidateProps> = ({
  eventIndex,
  frameId,
  videoId,
  candidate,
  isSelected,
  onSelect,
  onAddToSubmission,
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const timestampStr = candidate?.metadata?.timestamp_available !== false && candidate?.timestamp != null
    ? `${Math.floor(candidate.timestamp / 60).toString().padStart(2, '0')}:${(candidate.timestamp % 60).toFixed(2).padStart(5, '0')}`
    : `Frame ${frameId}`;
  const candidateImageUrl = candidate?.thumbnail_url || candidate?.image_path;
  // A refined/hedged TRAKE frame is deliberately NOT an indexed keyframe -- that
  // off-grid precision is the point -- so it has no keyframe_index and the local
  // pack cannot hold it. The image route now serves those frames from the source
  // video (extraction cache -> yt-dlp), so always ask: only the response can say
  // whether pixels exist. Skipping the request here made every refined frame
  // render as a placeholder, which is exactly the review the operator needs.
  const exactKeyframe = candidate?.metadata?.exact_keyframe !== false;
  const imageUrl = candidateImageUrl
    ? candidateImageUrl
    : getKeyframeImageUrl(videoId, frameId, candidate?.metadata?.keyframe_index);

  return (
    <div
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect?.();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Chọn sự kiện ${eventIndex + 1}, frame ${frameId}`}
      className={`relative p-3 rounded-lg border transition-[border-color,box-shadow] cursor-pointer bg-white flex flex-col gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        isSelected
          ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-md'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-subtle'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
          <Film className="w-3 h-3 text-blue-600" /> Event #{eventIndex + 1}
        </span>
        <span className="text-xs font-mono font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          {timestampStr}
        </span>
      </div>

      <div className="relative aspect-video bg-slate-900 rounded overflow-hidden flex items-center justify-center group">
        {imageFailed ? (
          <div className="flex flex-col items-center gap-1 px-3 text-center text-slate-400">
            <Film className="h-6 w-6" />
            <span className="text-xs">
              {exactKeyframe
                ? 'Không tải được keyframe'
                : 'Không trích xuất được frame (nguồn video không khả dụng)'}
            </span>
          </div>
        ) : (
          <>
            {/* Extracting an off-grid frame from the source video takes seconds;
                without this the tile is indistinguishable from a broken one. */}
            {!imageLoaded && (
              <span className="absolute text-xs text-slate-400 animate-pulse">
                {exactKeyframe ? 'Đang tải…' : 'Đang trích xuất frame…'}
              </span>
            )}
            <img
              src={withFreshKeyframeImageUrl(imageUrl)}
              alt={`Event ${eventIndex + 1}, frame ${frameId}`}
              width={320}
              height={180}
              loading="lazy"
              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ${
                imageLoaded ? '' : 'opacity-0'
              }`}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageFailed(true)}
            />
          </>
        )}
        {/* An off-grid frame has no keyframe file of its own: the backend serves
            the true frame when the source video is reachable, otherwise the
            nearest indexed keyframe (up to ~1s away). Say so, or an operator
            can read a substituted image as proof the pipeline hit the instant. */}
        {!exactKeyframe && imageLoaded && !imageFailed && (
          <span
            className="absolute top-1 left-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/90 text-white"
            title="Frame gốc từ video — ảnh có thể là keyframe gần nhất, không phải đúng khung hình này"
          >
            ~ frame gốc
          </span>
        )}

        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          {onAddToSubmission && (
            <Button
              size="xs"
              variant="primary"
              onClick={(e) => {
                e.stopPropagation();
                onAddToSubmission(frameId);
              }}
            >
              <Check className="w-3 h-3 mr-1" /> Choose Event
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100 font-mono">
        <span>Frame ID: {frameId}</span>
        {candidate?.metadata?.score_available !== false && candidate && <span>Score: {(candidate.score * 100).toFixed(0)}%</span>}
      </div>
    </div>
  );
};
