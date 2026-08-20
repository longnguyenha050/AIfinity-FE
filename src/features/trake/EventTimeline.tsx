import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Candidate } from '../../api/types';

interface EventTimelineProps {
  frameIds: number[];
  videoId: string;
  candidates?: Candidate[];
  activeIndex?: number;
  onSelectEvent?: (index: number) => void;
}

export const EventTimeline: React.FC<EventTimelineProps> = ({
  frameIds,
  videoId,
  candidates = [],
  activeIndex = 0,
  onSelectEvent,
}) => {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 my-3">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Tiến trình sự kiện TRAKE ({frameIds.length} khung hình nối tiếp)
        </h4>
        <span className="text-xs font-mono text-slate-500">Video ID: {videoId}</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        {frameIds.map((frameId, idx) => {
          const isCurrent = idx === activeIndex;
          const candidate = candidates.find((c) => c.frame_id === frameId);
          return (
            <React.Fragment key={`${frameId}-${idx}`}>
              <button
                onClick={() => onSelectEvent?.(idx)}
                className={`flex-shrink-0 flex items-center gap-2 p-2 rounded-md border text-left transition-[border-color,background-color,color] ${
                  isCurrent
                    ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-500/30'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                  {idx + 1}
                </div>
                <div className="text-xs font-mono">
                  <div className="font-semibold">Frame #{frameId}</div>
                  <div className="text-[10px] text-slate-500">
                    {candidate?.metadata?.timestamp_available !== false && candidate?.timestamp != null
                      ? `${candidate.timestamp.toFixed(1)}s`
                      : 'Không có timestamp'}
                  </div>
                </div>
              </button>

              {idx < frameIds.length - 1 && (
                <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0 mx-1" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
