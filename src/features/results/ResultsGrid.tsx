import React, { useCallback, useMemo, useState } from 'react';
import { Candidate, SubmissionBlock, TaskType } from '../../api/types';
import { groupCandidatesByVideo } from './groupCandidatesByVideo';
import { VideoFramesDialog } from './VideoFramesDialog';
import { VideoResultCard } from './VideoResultCard';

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
  queryId?: string | null;
  onAddSubmissionBlock?: (block: Omit<SubmissionBlock, 'id'>) => void;
  taskType?: TaskType;
  qaAnswer?: string;
  hideScores?: boolean;
  highlightMetadataMatches?: boolean;
  hideMissingMetadataImages?: boolean;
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
  isDebugMode = false,
  queryId = null,
  onAddSubmissionBlock,
  taskType = 'KIS',
  qaAnswer,
  hideScores = false,
  highlightMetadataMatches = false,
  hideMissingMetadataImages = false,
}) => {
  const activeAccepted = acceptedIds.length > 0 ? acceptedIds : acceptedCandidates;
  const activeRejected = rejectedIds.length > 0 ? rejectedIds : rejectedCandidates;
  const videoGroups = useMemo(() => groupCandidatesByVideo(candidates), [candidates]);
  const acceptedSet = useMemo(() => new Set(activeAccepted), [activeAccepted]);
  const rejectedSet = useMemo(() => new Set(activeRejected), [activeRejected]);
  const [openVideoId, setOpenVideoId] = useState<string | null>(null);
  const closeVideoDialog = useCallback(() => setOpenVideoId(null), []);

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

  const openGroup = videoGroups.find((group) => group.videoId === openVideoId);

  return (
    <div className="space-y-5">
      <section aria-labelledby="top-videos-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 id="top-videos-heading" className="text-sm font-semibold text-slate-900">Top videos</h3>
            <p className="text-[11px] text-slate-500">Chọn một video để xem toàn bộ matching frames.</p>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] text-slate-600">
            {videoGroups.length} videos
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {videoGroups.map((group) => (
            <VideoResultCard
              key={group.videoId}
              group={group}
              isSelected={group.videoId === openVideoId || group.videoId === selectedCandidate?.video_id}
              onSelect={() => {
                // Inspection uses metadata highlighting and should open the
                // representative frame directly, without the query-results
                // video/frame intermediate dialog.
                if (highlightMetadataMatches) {
                  closeVideoDialog();
                  onSelectCandidate(group.primaryFrame);
                  return;
                }
                setOpenVideoId(group.videoId);
              }}
              hideScores={hideScores}
              highlightMetadataMatches={highlightMetadataMatches}
              hideMissingMetadataImages={hideMissingMetadataImages}
            />
          ))}
        </div>
      </section>

      {openGroup ? (
        <VideoFramesDialog
          group={openGroup}
          selectedCandidate={selectedCandidate}
          acceptedIds={acceptedSet}
          rejectedIds={rejectedSet}
          onClose={closeVideoDialog}
          onSelectCandidate={onSelectCandidate}
          onAcceptCandidate={onAcceptCandidate}
          onRejectCandidate={onRejectCandidate}
          isDebugMode={isDebugMode}
          queryId={queryId}
          onAddSubmissionBlock={onAddSubmissionBlock}
          taskType={taskType}
          qaAnswer={qaAnswer}
          hideScores={hideScores}
          highlightMetadataMatches={highlightMetadataMatches}
          hideMissingMetadataImages={hideMissingMetadataImages}
        />
      ) : null}
    </div>
  );
};
