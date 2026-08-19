import React from 'react';
import { Candidate } from '../../api/types';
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
  const timestampStr = candidate?.timestamp != null
    ? `${Math.floor(candidate.timestamp / 60).toString().padStart(2, '0')}:${Math.floor(candidate.timestamp % 60).toString().padStart(2, '0')}`
    : `Frame ${frameId}`;

  return (
    <div
      onClick={onSelect}
      className={`relative p-3 rounded-lg border transition-all cursor-pointer bg-white flex flex-col gap-2 ${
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
        <img
          src={
            candidate?.image_path ||
            `https://picsum.photos/seed/${videoId}_${frameId}/320/180`
          }
          alt={`Event ${eventIndex + 1} Frame ${frameId}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          onError={(e) => {
            const image = e.currentTarget;
            // A placeholder failure must not reassign itself indefinitely.
            image.onerror = null;
            image.src =
              'https://placehold.co/320x180/0f172a/94a3b8?text=Keyframe+' + frameId;
          }}
        />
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
        {candidate && <span>Score: {(candidate.score * 100).toFixed(0)}%</span>}
      </div>
    </div>
  );
};
