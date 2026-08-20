import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, withFreshKeyframeImageUrl } from '../../api/client';
import { KeyframeNeighborsResponse } from '../../api/types';
import { getYouTubeThumbnailUrl } from '../../utils/youtube';

interface SurroundingFramesProps {
  videoId: string;
  frameId: number;
  keyframeIndex?: number | null;
  onSelectFrame: (vid: string, fid: number) => void;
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

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setHasError(false);
    api
      .getKeyframeNeighbors(videoId, frameId, 5, 5, keyframeIndex)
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

  const currentFrameId = data?.current.frame_id ?? frameId;
  const seenFrameIds = new Set([currentFrameId]);
  const toNeighborFrames = (frames: KeyframeNeighborsResponse['before']) =>
    frames
      .filter((frame) => {
        if (seenFrameIds.has(frame.frame_id)) return false;
        seenFrameIds.add(frame.frame_id);
        return true;
      })
      .map((frame) => ({
        frameId: frame.frame_id,
        timestamp: frame.timestamp ?? frame.frame_id / 25,
        imagePath: withFreshKeyframeImageUrl(frame.image_url),
        thumbnailUrl: getYouTubeThumbnailUrl(frame.watch_url),
        isCurrent: false,
      }));
  const beforeFrames = toNeighborFrames(data?.before ?? []);
  const afterFrames = toNeighborFrames(data?.after ?? []);
  const allFrames = [
    ...beforeFrames,
    {
      frameId: currentFrameId,
      timestamp: data?.current.timestamp ?? currentFrameId / 25,
      imagePath: data?.current.image_url
        ? withFreshKeyframeImageUrl(data.current.image_url)
        : undefined,
      thumbnailUrl: getYouTubeThumbnailUrl(data?.current.watch_url),
      isCurrent: true,
    },
    ...afterFrames,
  ];
  const currentFrameIndex = allFrames.findIndex((frame) => frame.isCurrent);
  const previousFrame = allFrames[currentFrameIndex - 1];
  const nextFrame = allFrames[currentFrameIndex + 1];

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
          onClick={() => previousFrame && onSelectFrame(videoId, previousFrame.frameId)}
          disabled={!previousFrame}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          aria-label="Khung hình trước"
          title="Khung hình trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1">
          {allFrames.map((frame) => {
            const isCurrent = frame.isCurrent;
            return (
              <button
                key={frame.frameId}
                ref={isCurrent ? currentFrameRef : undefined}
                type="button"
                onClick={() => onSelectFrame(videoId, frame.frameId)}
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`${isCurrent ? 'Khung hiện tại' : 'Khung'} ${frame.frameId}, ${formatTime(frame.timestamp)}`}
                className={`relative aspect-video shrink-0 overflow-hidden rounded-lg border text-left transition-[border-color,box-shadow,opacity] ${
                  isCurrent
                    ? 'w-32 border-2 border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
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
          onClick={() => nextFrame && onSelectFrame(videoId, nextFrame.frameId)}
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
