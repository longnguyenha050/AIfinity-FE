import React from 'react';
import { Candidate } from '../../api/types';
import { ResultCard } from './ResultCard';

export interface ResultsGridProps {
  candidates: Candidate[];
  selectedCandidate: Candidate | null;
  onSelectCandidate: (cand: Candidate) => void;
  onAcceptCandidate?: (cand: Candidate) => void;
  onRejectCandidate?: (cand: Candidate) => void;
  acceptedCandidates?: string[];
  acceptedIds?: string[];
  rejectedCandidates?: string[];
  rejectedIds?: string[];
  density?: 'comfortable' | 'compact';
  isDebugMode?: boolean;
}

export const ResultsGrid: React.FC<ResultsGridProps> = ({
  candidates,
  selectedCandidate,
  onSelectCandidate,
  onAcceptCandidate,
  onRejectCandidate,
  acceptedCandidates = [],
  acceptedIds = [],
  rejectedCandidates = [],
  rejectedIds = [],
  density = 'comfortable',
  isDebugMode = false,
}) => {
  const activeAccepted = acceptedIds.length > 0 ? acceptedIds : acceptedCandidates;
  const activeRejected = rejectedIds.length > 0 ? rejectedIds : rejectedCandidates;

  if (candidates.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center shadow-subtle space-y-2">
        <h3 className="font-semibold text-slate-800 text-sm">No candidates returned</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Enter a search query or expand sources in the Query Plan to retrieve candidate keyframes.
        </p>
      </div>
    );
  }

  const gridCols =
    density === 'compact'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4';

  return (
    <div className={`grid ${gridCols} gap-4`}>
      {candidates.map((cand) => {
        const isSelected = selectedCandidate?.candidate_id === cand.candidate_id;
        const status = activeAccepted.includes(cand.candidate_id)
          ? 'accepted'
          : activeRejected.includes(cand.candidate_id)
          ? 'rejected'
          : 'none';

        return (
          <ResultCard
            key={cand.candidate_id}
            candidate={cand}
            isSelected={isSelected}
            onSelect={onSelectCandidate}
            onAcceptCandidate={onAcceptCandidate}
            onRejectCandidate={onRejectCandidate}
            status={status}
            isDebugMode={isDebugMode}
          />
        );
      })}
    </div>
  );
};
