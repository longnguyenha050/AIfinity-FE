import React, { useEffect, useState } from 'react';
import { KeyframeNeighborsResponse } from '../../api/types';
import { api } from '../../api/client';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface SurroundingFramesProps {
  videoId: string;
  frameId: number;
  onSelectFrame: (vid: string, fid: number) => void;
}

export const SurroundingFrames: React.FC<SurroundingFramesProps> = ({
  videoId,
  frameId,
  onSelectFrame,
}) => {
  const [data, setData] = useState<KeyframeNeighborsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    api
      .getKeyframeNeighbors(videoId, frameId, 5, 5)
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch(() => {
        if (isMounted) setData(null);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [videoId, frameId]);

  const allFrames = [
    ...(data?.before.map(f => ({ frame_id: f.frame_id, timestamp: f.timestamp ?? f.frame_id / 25.0, image_path: f.image_url })) || []),
    { frame_id: frameId, timestamp: data?.current.timestamp ?? frameId / 25.0, image_path: data?.current.image_url || `/data/mock/images/${videoId}_${frameId}.jpg` },
    ...(data?.after.map(f => ({ frame_id: f.frame_id, timestamp: f.timestamp ?? f.frame_id / 25.0, image_path: f.image_url })) || []),
  ];

  const prevFrameId = data?.before && data.before.length > 0
    ? data.before[data.before.length - 1].frame_id
    : Math.max(1, frameId - 1);

  const nextFrameId = data?.after && data.after.length > 0
    ? data.after[0].frame_id
    : frameId + 1;

  const hasPrev = Boolean(data?.before && data.before.length > 0);
  const hasNext = Boolean(data?.after && data.after.length > 0);

  return (
    <div className="bg-slate-50 border-t border-slate-200 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
        <span>Timeline neighbors ({videoId})</span>
        {isLoading && <span className="text-slate-400 text-[11px]">Loading timeline...</span>}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => onSelectFrame(videoId, prevFrameId)}
          disabled={data ? !hasPrev : frameId <= 1}
          className="p-1.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30 shrink-0"
          title="Previous neighbor keyframe"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 overflow-x-auto flex-1 py-1">
          {allFrames.map((f) => {
            const isCurrent = f.frame_id === frameId;
            return (
              <button
                key={f.frame_id}
                onClick={() => onSelectFrame(videoId, f.frame_id)}
                className={`group relative shrink-0 rounded border overflow-hidden transition-all text-left ${
                  isCurrent
                    ? 'border-2 border-blue-600 ring-2 ring-blue-600/20 font-bold'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-24 aspect-video bg-slate-200 relative overflow-hidden">
                  <img
                    src={f.image_path || `/data/mock/images/${videoId}_${f.frame_id}.jpg`}
                    alt={`Frame ${f.frame_id}`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=200&q=80';
                    }}
                  />
                  <div className="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[10px] px-1 py-0.2 font-mono text-center">
                    {f.frame_id}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => onSelectFrame(videoId, nextFrameId)}
          disabled={data ? !hasNext : false}
          className="p-1.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30 shrink-0"
          title="Next neighbor keyframe"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
