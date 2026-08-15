import { useState } from 'react';
import { api } from './api/client';
import {
  Candidate,
  EnhancedQuery,
  ParsedQuery,
  QAResult,
  TRAKEResult,
  QueryRequest,
  QueryStateRecord,
  TaskType,
} from './api/types';
import { useQueryTrace } from './hooks/useSearchApi';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { QueryBar } from './features/search/QueryBar';
import { QueryPlanPanel } from './features/query-plan/QueryPlanPanel';
import { EnhancementPanel } from './features/enhancement/EnhancementPanel';
import { ResultToolbar } from './features/results/ResultToolbar';
import { ResultsGrid } from './features/results/ResultsGrid';
import { CandidatePanel } from './features/candidate/CandidatePanel';
import { QAPanel } from './features/qa/QAPanel';
import { TrakePanel } from './features/trake/TrakePanel';
import { SubmissionTray } from './features/submission/SubmissionTray';
import { TraceDrawer } from './features/debug/TraceDrawer';
import { EmptyState } from './components/EmptyState';
import { Button } from './components/Button';
import { Search } from 'lucide-react';

export default function App() {
  const [query, setQuery] = useState('Người đàn ông mặc áo đỏ đang đạp xe');
  const [taskType, setTaskType] = useState<TaskType | 'auto'>('auto');
  const [mode, setMode] = useState<'auto' | 'review'>('auto');

  const [isLoading, setIsLoading] = useState(false);
  const [currentStateRecord, setCurrentStateRecord] = useState<QueryStateRecord | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qaResult, setQaResult] = useState<QAResult | null>(null);
  const [trakeResult, setTrakeResult] = useState<TRAKEResult | null>(null);

  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [submissionList, setSubmissionList] = useState<Candidate[]>([]);
  const [acceptedCandidateIds, setAcceptedCandidateIds] = useState<string[]>([]);
  const [rejectedCandidateIds, setRejectedCandidateIds] = useState<string[]>([]);

  // Filtering & Sorting State
  const [sortBy, setSortBy] = useState<'final_score' | 'fused_score' | 'vlm_score' | 'rank'>('final_score');
  const [selectedEngineFilter, setSelectedEngineFilter] = useState<string>('all');
  const [hideDuplicates, setHideDuplicates] = useState(false);

  // Advanced Top-K Settings State
  const [topKSettings, setTopKSettings] = useState({
    visualTopK: 100,
    fusionTopK: 50,
    rerankTopK: 10,
    qaTopK: 3,
  });

  // Traces & Drawers
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isSubmissionOpen, setIsSubmissionOpen] = useState(false);

  // TanStack Query for Query Trace Data
  const { data: traceData } = useQueryTrace(
    currentStateRecord?.query_id || null,
    isDebugOpen
  );

  // Keyboard Shortcuts Registration
  useKeyboardShortcuts({
    onFocusSearch: () => {
      const textarea = document.querySelector('textarea');
      if (textarea) textarea.focus();
    },
    onSelectCandidateByIndex: (index: number) => {
      if (filteredCandidates[index]) {
        setSelectedCandidate(filteredCandidates[index]);
      }
    },
    onNavigateSurroundingPrev: () => {
      if (selectedCandidate && selectedCandidate.frame_id > 1) {
        handleSelectFrame(selectedCandidate.video_id, selectedCandidate.frame_id - 1);
      }
    },
    onNavigateSurroundingNext: () => {
      if (selectedCandidate) {
        handleSelectFrame(selectedCandidate.video_id, selectedCandidate.frame_id + 1);
      }
    },
    onAcceptCandidate: () => {
      if (selectedCandidate) handleAcceptCandidate(selectedCandidate);
    },
    onRejectCandidate: () => {
      if (selectedCandidate) handleRejectCandidate(selectedCandidate);
    },
    onToggleDebugDrawer: () => setIsDebugOpen((prev) => !prev),
    onClosePanels: () => {
      setSelectedCandidate(null);
      setIsDebugOpen(false);
      setIsSubmissionOpen(false);
    },
    onApprovePlan: () => {
      if (currentStateRecord?.state === 'PENDING_QUERY_REVIEW' && currentStateRecord.parsed_query) {
        handleApproveQueryPlan(currentStateRecord.parsed_query);
      } else if (currentStateRecord?.state === 'PENDING_ENHANCEMENT_REVIEW' && currentStateRecord.enhanced_query) {
        handleApproveEnhancement(currentStateRecord.enhanced_query);
      }
    },
  });

  // Initiate Search Workflow
  const handleExecuteSearch = async () => {
    setIsLoading(true);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);

    try {
      if (mode === 'auto') {
        const payload: QueryRequest = { query, mode: 'auto' };
        const result = await api.search(payload);

        if (result.task_type === 'KIS') {
          const mapped: Candidate[] = result.results.map((r, idx) => ({
            candidate_id: `cand_${r.video_id}_${r.frame_id}`,
            keyframe_id: `${r.video_id}/${r.frame_id.toString().padStart(4, '0')}`,
            video_id: r.video_id,
            frame_id: r.frame_id,
            timestamp: r.timestamp ?? r.frame_id / 25.0,
            source: 'visual',
            score: r.score,
            final_score: r.score,
            fused_score: r.score,
            vlm_score: r.score,
            rank: idx + 1,
            source_ranks: { visual: idx + 1 },
            metadata: {
              watch_url: r.watch_url,
              keyframe_index: r.keyframe_index,
            },
          }));
          setCandidates(mapped);
        } else if (result.task_type === 'QA') {
          setQaResult(result);
          const mapped: Candidate[] = [
            {
              candidate_id: `cand_${result.video_id}_${result.frame_id}`,
              keyframe_id: `${result.video_id}/${result.frame_id.toString().padStart(4, '0')}`,
              video_id: result.video_id,
              frame_id: result.frame_id,
              timestamp: result.frame_id / 25.0,
              source: 'visual',
              score: result.confidence,
              final_score: result.confidence,
              rank: 1,
            },
          ];
          setCandidates(mapped);
        } else if (result.task_type === 'TRAKE') {
          setTrakeResult(result);
          const mapped: Candidate[] = result.frame_ids.map((fid, idx) => ({
            candidate_id: `cand_${result.video_id}_${fid}`,
            keyframe_id: `${result.video_id}/${fid.toString().padStart(4, '0')}`,
            video_id: result.video_id,
            frame_id: fid,
            timestamp: fid / 25.0,
            source: 'visual',
            score: 0.95 - idx * 0.05,
            final_score: 0.95 - idx * 0.05,
            rank: idx + 1,
          }));
          setCandidates(mapped);
        }

        setCurrentStateRecord((prev) => ({
          ...(prev || {
            query_id: 'auto_gen',
            raw_query: query,
            mode: 'auto',
            state: 'COMPLETED',
            version: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            audit_log: [],
          }),
          state: 'COMPLETED',
        }));
      } else {
        const record = await api.createQuery({ query, mode: 'review' });
        setCurrentStateRecord(record);
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveQueryPlan = async (updatedParsed: ParsedQuery) => {
    if (!currentStateRecord) return;
    setIsLoading(true);
    try {
      await api.patchParsedQuery(
        currentStateRecord.query_id,
        currentStateRecord.version,
        updatedParsed
      );
      const updatedRecord = await api.approveQuery(
        currentStateRecord.query_id,
        currentStateRecord.version
      );
      setCurrentStateRecord(updatedRecord);
    } catch (err) {
      console.error('Approve Query error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveEnhancement = async (updatedEnhanced: EnhancedQuery) => {
    if (!currentStateRecord) return;
    setIsLoading(true);
    try {
      await api.patchEnhancement(
        currentStateRecord.query_id,
        currentStateRecord.version,
        updatedEnhanced
      );
      const updatedRecord = await api.approveEnhancement(
        currentStateRecord.query_id,
        currentStateRecord.version
      );
      setCurrentStateRecord(updatedRecord);
      await handleExecuteSearch();
    } catch (err) {
      console.error('Approve Enhancement error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setQuery('');
    setCandidates([]);
    setCurrentStateRecord(null);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);
  };

  const handleAcceptCandidate = (cand: Candidate) => {
    if (!acceptedCandidateIds.includes(cand.candidate_id)) {
      setAcceptedCandidateIds([...acceptedCandidateIds, cand.candidate_id]);
      setSubmissionList([...submissionList, cand]);
    }
  };

  const handleRejectCandidate = (cand: Candidate) => {
    if (!rejectedCandidateIds.includes(cand.candidate_id)) {
      setRejectedCandidateIds([...rejectedCandidateIds, cand.candidate_id]);
    }
  };

  const handleSelectFrame = async (vid: string, fid: number) => {
    const existing = candidates.find((c) => c.video_id === vid && c.frame_id === fid);
    if (existing) {
      setSelectedCandidate(existing);
    } else {
      try {
        const detail = await api.getKeyframeDetail(vid, fid);
        const watchUrl = detail.watch_url || (detail.metadata?.watch_url as string | undefined);
        setSelectedCandidate({
          candidate_id: `cand_${vid}_${fid}`,
          keyframe_id: detail.keyframe_id || `${vid}/${fid.toString().padStart(4, '0')}`,
          video_id: vid,
          frame_id: fid,
          timestamp: detail.timestamp,
          image_path: detail.image_url,
          source: 'visual',
          score: 0,
          final_score: undefined,
          fused_score: undefined,
          vlm_score: undefined,
          rank: 99,
          metadata: {
            ...detail.metadata,
            watch_url: watchUrl,
            keyframe_index: detail.keyframe_index,
          },
        });
      } catch (err) {
        console.error(`Failed to fetch keyframe detail for ${vid}/${fid}:`, err);
      }
    }
  };

  const filteredCandidates = candidates
    .filter((c) => {
      if (selectedEngineFilter !== 'all' && c.source !== selectedEngineFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'rank') return a.rank - b.rank;
      const scoreA = a[sortBy] ?? a.score;
      const scoreB = b[sortBy] ?? b.score;
      return scoreB - scoreA;
    });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      {/* Header */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold text-base text-slate-900 tracking-tight flex items-center gap-2">
            <span>AIC 2026</span>
            <span className="text-slate-300 font-normal">·</span>
            <span className="text-slate-600 font-normal text-sm">Video Retrieval</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Backend connected</span>
          </div>

          <Button onClick={() => setIsSubmissionOpen(!isSubmissionOpen)} variant="secondary" size="sm">
            Submission{' '}
            {submissionList.length > 0 && (
              <span className="ml-1 bg-blue-100 text-blue-700 font-semibold px-1.5 py-0.2 rounded-full text-xs">
                {submissionList.length}
              </span>
            )}
          </Button>

          <Button onClick={() => setIsDebugOpen(!isDebugOpen)} variant="ghost" size="sm">
            Debug Drawer (D)
          </Button>
        </div>
      </header>

      {/* Main Container Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        {/* Search & Query Bar Section */}
        <QueryBar
          query={query}
          setQuery={setQuery}
          taskType={taskType}
          setTaskType={setTaskType}
          mode={mode}
          setMode={setMode}
          onSearch={handleExecuteSearch}
          isLoading={isLoading}
          currentState={currentStateRecord?.state || 'IDLE'}
          onReset={handleReset}
          topKSettings={topKSettings}
          setTopKSettings={setTopKSettings}
        />

        {/* HITL Review Flow: Query Plan Panel */}
        {currentStateRecord?.state === 'PENDING_QUERY_REVIEW' && currentStateRecord.parsed_query && (
          <QueryPlanPanel
            parsedQuery={currentStateRecord.parsed_query}
            onApprove={handleApproveQueryPlan}
            isLoading={isLoading}
          />
        )}

        {/* HITL Review Flow: Enhancement Panel */}
        {currentStateRecord?.state === 'PENDING_ENHANCEMENT_REVIEW' && currentStateRecord.enhanced_query && (
          <EnhancementPanel
            enhancedQuery={currentStateRecord.enhanced_query}
            onApprove={handleApproveEnhancement}
            isLoading={isLoading}
          />
        )}

        {/* Task-Specific Answer / Timeline Panels */}
        {qaResult && (
          <QAPanel
            qaResult={qaResult}
            onAcceptCandidate={() => {
              const cand = candidates.find((c) => c.frame_id === qaResult.frame_id);
              if (cand) handleAcceptCandidate(cand);
            }}
          />
        )}

        {trakeResult && (
          <TrakePanel
            result={trakeResult}
            candidates={candidates}
            onSelectCandidate={(cand) => setSelectedCandidate(cand)}
            onAddCandidateToSubmission={(cand) => handleAcceptCandidate(cand)}
          />
        )}

        {/* Results Area */}
        {candidates.length > 0 ? (
          <div className="space-y-4">
            <ResultToolbar
              totalResults={filteredCandidates.length}
              sortBy={sortBy}
              setSortBy={setSortBy}
              selectedEngine={selectedEngineFilter}
              setSelectedEngine={setSelectedEngineFilter}
              hideDuplicates={hideDuplicates}
              setHideDuplicates={setHideDuplicates}
            />

            <ResultsGrid
              candidates={filteredCandidates}
              selectedCandidate={selectedCandidate}
              onSelectCandidate={(cand) => setSelectedCandidate(cand)}
              onAcceptCandidate={handleAcceptCandidate}
              onRejectCandidate={handleRejectCandidate}
              acceptedIds={acceptedCandidateIds}
              rejectedIds={rejectedCandidateIds}
            />
          </div>
        ) : (
          !isLoading && (
            <EmptyState
              icon={Search}
              title="Chưa có kết quả tìm kiếm"
              description="Nhập câu truy vấn hoặc bấm 'Tìm kiếm' để hệ thống tự động tìm các candidate keyframe phù hợp nhất."
              suggestions={[
                'Người đàn ông mặc áo đỏ đang đạp xe',
                'Chiếc xe ô tô màu trắng dừng trước cổng nhà',
                'Nhóm người đang nhảy múa trên sân khấu',
              ]}
              onSelectSuggestion={(s) => {
                setQuery(s);
                handleExecuteSearch();
              }}
            />
          )
        )}

        {/* Candidate Detail Modal / Drawer Panel */}
        {selectedCandidate && (
          <CandidatePanel
            candidate={selectedCandidate}
            onClose={() => setSelectedCandidate(null)}
            onSelectFrame={handleSelectFrame}
            onAddToSubmission={handleAcceptCandidate}
            isSubmitted={acceptedCandidateIds.includes(selectedCandidate.candidate_id)}
          />
        )}
      </main>

      {/* Slide-over Submission Drawer */}
      <SubmissionTray
        isOpen={isSubmissionOpen}
        onClose={() => setIsSubmissionOpen(false)}
        submissionList={submissionList}
        onRemoveCandidate={(cand: Candidate) => {
          setSubmissionList(submissionList.filter((c) => c.candidate_id !== cand.candidate_id));
          setAcceptedCandidateIds(acceptedCandidateIds.filter((id) => id !== cand.candidate_id));
        }}
        onClearAll={() => {
          setSubmissionList([]);
          setAcceptedCandidateIds([]);
        }}
      />

      {/* Debug & Query Trace Drawer */}
      <TraceDrawer
        isOpen={isDebugOpen}
        onClose={() => setIsDebugOpen(false)}
        traceData={traceData || null}
      />
    </div>
  );
}
