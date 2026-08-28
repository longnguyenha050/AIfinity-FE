import React, { memo, useEffect, useRef } from 'react';
import { Clock3, X } from 'lucide-react';
import type { Candidate, SubmissionBlock, TaskType } from '../../api/types';
import { lockBodyScroll } from '../../utils/scrollLock';
import type { VideoResultGroup } from './groupCandidatesByVideo';
import { ResultCard } from './ResultCard';
import { ScopedResultsPanel } from './ScopedResultsPanel';

interface VideoFramesDialogProps {
  group: VideoResultGroup;
  selectedCandidate: Candidate | null;
  acceptedIds: Set<string>;
  rejectedIds: Set<string>;
  onClose: () => void;
  onSelectCandidate: (candidate: Candidate) => void;
  onAcceptCandidate?: (candidate: Candidate) => void;
  onRejectCandidate?: (candidate: Candidate) => void;
  isDebugMode?: boolean;
  queryId?: string | null;
  onAddSubmissionBlock?: (block: Omit<SubmissionBlock, 'id'>) => void;
  taskType?: TaskType;
  qaAnswer?: string;
  hideScores?: boolean;
  highlightMetadataMatches?: boolean;
  hideMissingMetadataImages?: boolean;
}

export const VideoFramesDialog: React.FC<VideoFramesDialogProps> = memo(({
  group,
  selectedCandidate,
  acceptedIds,
  rejectedIds,
  onClose,
  onSelectCandidate,
  onAcceptCandidate,
  onRejectCandidate,
  isDebugMode = false,
  queryId = null,
  onAddSubmissionBlock,
  taskType = 'KIS',
  qaAnswer,
  hideScores = false,
  highlightMetadataMatches = false,
  hideMissingMetadataImages = false,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const unlock = lockBodyScroll();
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      // If CandidatePanel is open on top (layer 2), let CandidatePanel handle Escape
      if (event.key === 'Escape' && !selectedCandidate) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unlock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, selectedCandidate]);

  const handleFrameSelect = (candidate: Candidate) => {
    // Keep VideoFramesDialog open in layer 1 while opening CandidatePanel in layer 2
    onSelectCandidate(candidate);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-frames-dialog-title"
        className="flex max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="video-frames-dialog-title" className="truncate font-mono text-sm font-semibold text-slate-900">
              {group.videoId}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {group.frames.length} frames · timestamp tăng dần
            </p>
            {group.eventCoverage != null && group.eventCount != null && (
              <p className="mt-1 text-[11px] font-medium text-blue-700">
                Khớp {Math.round(group.eventCoverage * group.eventCount)}/{group.eventCount} events
                {group.temporalMatch ? ' · đúng thứ tự thời gian' : ' · chưa đúng thứ tự'}
              </p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách frame"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="overflow-y-auto bg-slate-50/70 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {group.frames.map((candidate) => {
              const status = acceptedIds.has(candidate.candidate_id)
                ? 'accepted'
                : rejectedIds.has(candidate.candidate_id)
                  ? 'rejected'
                  : 'none';

              return (
                <ResultCard
                  key={candidate.candidate_id}
                  candidate={candidate}
                  isSelected={selectedCandidate?.candidate_id === candidate.candidate_id}
                  onSelect={handleFrameSelect}
                  onAcceptCandidate={onAcceptCandidate}
                  onRejectCandidate={onRejectCandidate}
                  status={status}
                  isDebugMode={isDebugMode}
                  hideScores={hideScores}
                  highlightMetadataMatches={highlightMetadataMatches}
                  hideMissingMetadataImages={hideMissingMetadataImages}
                />
              );
            })}
          </div>
          {queryId && (
            <ScopedResultsPanel
              queryId={queryId}
              videoId={group.videoId}
              isEnabled={Boolean(group.frames.length)}
              onSelectCandidate={handleFrameSelect}
              onAddSubmissionBlock={onAddSubmissionBlock}
              taskType={taskType}
              qaAnswer={qaAnswer}
            />
          )}
        </div>
      </section>
    </div>
  );
});
