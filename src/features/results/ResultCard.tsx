import React from 'react';
import { Candidate } from '../../api/types';
import { Check, X } from 'lucide-react';

interface ResultCardProps {
  candidate: Candidate;
  isSelected: boolean;
  onSelect: (cand: Candidate) => void;
  onAcceptCandidate?: (cand: Candidate) => void;
  onRejectCandidate?: (cand: Candidate) => void;
  status?: 'accepted' | 'rejected' | 'none';
  isDebugMode?: boolean;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  candidate,
  isSelected,
  onSelect,
  onAcceptCandidate,
  onRejectCandidate,
  status = 'none',
  isDebugMode = false,
}) => {
  const formatTime = (seconds?: number | null) => {
    if (seconds == null) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;

  return (
    <div
      onClick={() => onSelect(candidate)}
      className={`group relative bg-white border rounded-lg overflow-hidden cursor-pointer transition-all ${
        isSelected
          ? 'border-2 border-blue-600 shadow-sm bg-blue-50/20'
          : 'border-slate-200 hover:border-slate-300'
      } ${status === 'rejected' ? 'opacity-50' : ''} ${
        status === 'accepted' ? 'ring-2 ring-emerald-500/50' : ''
      }`}
    >
      {/* Action Overlay Buttons (Hover visible) */}
      <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
        {onAcceptCandidate && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAcceptCandidate(candidate);
            }}
            title="Add to submission"
            className="bg-white/90 hover:bg-emerald-600 hover:text-white text-slate-700 p-1 rounded border border-slate-200 shadow-sm transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        )}
        {onRejectCandidate && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRejectCandidate(candidate);
            }}
            title="Reject candidate"
            className="bg-white/90 hover:bg-rose-600 hover:text-white text-slate-700 p-1 rounded border border-slate-200 shadow-sm transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Clean 16:9 Thumbnail Image */}
      <div className="aspect-video bg-slate-100 relative overflow-hidden border-b border-slate-100">
        <img
          src={candidate.image_path || `/data/mock/images/${candidate.video_id}_${candidate.frame_id}.jpg`}
          alt={`Keyframe ${candidate.keyframe_id}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400&q=80';
          }}
        />
      </div>

      {/* Clean Light Card Body */}
      <div className="p-2.5 space-y-1 text-xs">
        <div className="flex items-center justify-between font-medium text-slate-900">
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-slate-400 font-mono text-[11px]">#{candidate.rank}</span>
            <span className="font-mono text-slate-900 truncate">{candidate.video_id}</span>
          </div>
          <span className="text-slate-500 font-mono text-[11px]">
            frame {candidate.frame_id} · {formatTime(candidate.timestamp)}
          </span>
        </div>

        <div className="flex items-center justify-between pt-0.5 text-[11px]">
          <span className="text-slate-500">
            score <span className="font-semibold text-slate-900 font-mono">{finalScore.toFixed(2)}</span>
          </span>
          <span className="text-slate-400 capitalize">{candidate.source}</span>
        </div>

        {/* Technical Details shown ONLY when isDebugMode is active */}
        {isDebugMode && candidate.source_ranks && (
          <div className="pt-1 border-t border-slate-100 font-mono text-[10px] text-slate-500 flex flex-wrap gap-1">
            {Object.entries(candidate.source_ranks).map(([src, r]) => (
              <span key={src} className="bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                {src}: #{r}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
