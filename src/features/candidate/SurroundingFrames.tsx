import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { KeyframeDetail, KeyframeNeighborsResponse } from '../../api/types';
import { getYouTubeThumbnailUrl } from '../../utils/youtube';

interface SurroundingFramesProps {
  videoId: string;
  frameId: number;
  keyframeIndex?: number | null;
  onSelectFrame: (vid: string, fid: number, detail?: KeyframeDetail) => void;
}

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const SurroundingFrames: React.FC<SurroundingFramesProps> = ({
  videoId,
  frameId,
  keyframeIndex,
  onSelectFrame,
}) => {
  const [data, setData] = useState<KeyframeNeighborsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const currentFrameRef = useRef<HTMLButtonElement>(null);

  // Garbage collection: Clear stale video data when switching to a different video
  useEffect(() => {
    setData(null);
  }, [videoId]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setHasError(false);
    api
      .getKeyframeNeighbors(videoId, frameId, 10, 10, keyframeIndex)
      .then((response) => {
        if (isMounted) setData(response);
      })
      .catch(() => {
        if (isMounted) {
          setData(null);
          setHasError(true);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [videoId, frameId, keyframeIndex]);

  useEffect(() => {
    currentFrameRef.current?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [data, frameId]);
  // Immediate 0ms optimistic selection based directly on the active prop
  const activeFrameId = frameId;

  // Combine all raw frames from available data
  const combinedRawFrames: KeyframeDetail[] = data
    ? [...data.before, data.current, ...data.after]
    : [];

  // Deduplicate by frame_id while maintaining stable timeline order
  const seenFrameIds = new Set<number>();
  const deduplicatedRawFrames: KeyframeDetail[] = [];
  for (const f of combinedRawFrames) {
    if (!seenFrameIds.has(f.frame_id)) {
      seenFrameIds.add(f.frame_id);
      deduplicatedRawFrames.push(f);
    }
  }

  // Ensure the active frame is present in the list (even during initial fetch or distant jumps)
  const hasActiveFrameInList = deduplicatedRawFrames.some((f) => f.frame_id === activeFrameId);
  let baseFrames = deduplicatedRawFrames;
  if (!hasActiveFrameInList) {
    const activePlaceholder: KeyframeDetail = data?.current && data.current.frame_id === activeFrameId
      ? data.current
      : {
          keyframe_id: `${videoId}/${activeFrameId}`,
          video_id: videoId,
          frame_id: activeFrameId,
          timestamp: activeFrameId / 25,
          image_url: getKeyframeImageUrl(videoId, activeFrameId, keyframeIndex),
          keyframe_index: keyframeIndex != null ? Number(keyframeIndex) : undefined,
          metadata: {},
        };
    baseFrames = [...deduplicatedRawFrames, activePlaceholder].sort(
      (a, b) => (a.timestamp ?? a.frame_id) - (b.timestamp ?? b.frame_id)
    );
  }

  const allFrames = baseFrames.map((frame) => {
    const isCurrent = frame.frame_id === activeFrameId;
    const resolvedKeyframeIndex = frame.keyframe_index ?? (isCurrent ? keyframeIndex : undefined);
    const resolvedImageUrl = frame.image_url
      ? withFreshKeyframeImageUrl(frame.image_url)
      : getKeyframeImageUrl(videoId, frame.frame_id, resolvedKeyframeIndex);
    return {
      frameId: frame.frame_id,
      timestamp: frame.timestamp ?? frame.frame_id / 25,
      imagePath: resolvedImageUrl,
      thumbnailUrl: getYouTubeThumbnailUrl(frame.watch_url),
      keyframeIndex: resolvedKeyframeIndex,
      isCurrent,
      detail: frame,
    };
  });

  const currentFrameIndex = allFrames.findIndex((frame) => frame.isCurrent);
  const previousFrame = currentFrameIndex > 0 ? allFrames[currentFrameIndex - 1] : undefined;
  const nextFrame =
    currentFrameIndex >= 0 && currentFrameIndex < allFrames.length - 1
      ? allFrames[currentFrameIndex + 1]
      : undefined;
  return (
    <section className="space-y-2" aria-label={`Khung hình lân cận của ${videoId}`}>
      <div className="flex min-h-5 items-center justify-between text-xs">
        <span className="font-medium text-slate-700">Khung hình lân cận</span>
        {isLoading && <span className="text-slate-400">Đang tải…</span>}
        {hasError && <span className="text-rose-600">Không tải được dữ liệu</span>}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => previousFrame && onSelectFrame(videoId, previousFrame.frameId, previousFrame.detail)}
          disabled={!previousFrame}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          aria-label="Khung hình trước"
          title="Khung hình trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1 scrollbar-thin"
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
        >
          {allFrames.map((frame) => {
            const isCurrent = frame.isCurrent;
            return (
              <button
                key={frame.frameId}
                ref={isCurrent ? currentFrameRef : undefined}
                type="button"
                onClick={() => onSelectFrame(videoId, frame.frameId, frame.detail)}
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`${isCurrent ? 'Khung hiện tại' : 'Khung'} ${frame.frameId}, ${formatTime(frame.timestamp)}`}
                style={{ contentVisibility: 'auto', containIntrinsicSize: '112px 63px' }}
                className={`relative aspect-video shrink-0 overflow-hidden rounded-lg border text-left transition-[border-color,box-shadow,opacity] ${
                  isCurrent
                    ? 'w-32 border-2 border-blue-600 bg-blue-50 ring-2 ring-blue-600/20 shadow-xs'
                    : 'w-28 border-slate-200 bg-slate-50 hover:border-slate-400'
                }`}
              >
                <div className="absolute inset-0 flex items-center justify-center px-2 text-center">
                  <span className="font-mono text-[11px] font-semibold text-slate-700">
                    Khung {frame.frameId}
                  </span>
                </div>
                {frame.thumbnailUrl && (
                  <img
                    src={frame.thumbnailUrl}
                    alt=""
                    width={224}
                    height={126}
                    className="absolute inset-0 h-full w-full object-cover"
                    aria-hidden="true"
                  />
                )}
                {frame.imagePath && (
                  <img
                    src={frame.imagePath}
                    alt=""
                    width={224}
                    height={126}
                    className="relative h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      if (frame.thumbnailUrl && event.currentTarget.src !== frame.thumbnailUrl) {
                        event.currentTarget.src = frame.thumbnailUrl;
                      } else {
                        event.currentTarget.classList.add('hidden');
                      }
                    }}
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-1 bg-gradient-to-t from-slate-950/85 to-transparent px-1.5 pb-1 pt-4 text-white">
                  <span className="font-mono text-[10px]">{formatTime(frame.timestamp)}</span>
                  {isCurrent && (
                    <span className="rounded bg-blue-600 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide">
                      Đang chọn
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => nextFrame && onSelectFrame(videoId, nextFrame.frameId, nextFrame.detail)}
          disabled={!nextFrame}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          aria-label="Khung hình sau"
          title="Khung hình sau"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};
