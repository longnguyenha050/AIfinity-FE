import { useEffect, useMemo, useState } from 'react';
import { api } from './api/client';
import {
  Candidate,
  KISCandidate,
  ParsedQuery,
  QAResult,
  QueryRequest,
  QueryStateRecord,
  TaskType,
  TRAKEResult,
  WorkflowResult,
} from './api/types';
import { useQueryTrace } from './hooks/useSearchApi';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { QueryBar } from './features/search/QueryBar';
import { QueryPlanPanel } from './features/query-plan/QueryPlanPanel';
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

import { Sidebar, PageType } from './components/Sidebar';
import { InspectionPage } from './features/inspection/InspectionPage';
import { HistoryPage } from './features/history/HistoryPage';

export default function App() {
  const [activePage, setActivePage] = useState<PageType>('query');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [query, setQuery] = useState('Người đàn ông mặc áo đỏ đang đạp xe');
  const [taskType, setTaskType] = useState<TaskType | 'auto'>('auto');
  const [mode, setMode] = useState<'auto' | 'review'>('auto');

  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [currentStateRecord, setCurrentStateRecord] = useState<QueryStateRecord | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qaResult, setQaResult] = useState<QAResult | null>(null);
  const [trakeResult, setTrakeResult] = useState<TRAKEResult | null>(null);

  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [submissionList, setSubmissionList] = useState<Candidate[]>([]);
  const [acceptedCandidateIds, setAcceptedCandidateIds] = useState<string[]>([]);
  const [rejectedCandidateIds, setRejectedCandidateIds] = useState<string[]>([]);

  // Filtering & Sorting State
  const [sortBy, setSortBy] = useState<'final_score' | 'fused_score' | 'llm_score' | 'rank'>('final_score');
  const [selectedEngineFilter, setSelectedEngineFilter] = useState<string>('all');
  const [hideDuplicates, setHideDuplicates] = useState(false);

  // Advanced Top-K Settings State
  const [topKSettings, setTopKSettings] = useState({
    visualTopK: 50,
    fusionTopK: 50,
    rerankTopK: 20,
    qaTopK: 3,
  });

  // Traces & Drawers
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isSubmissionOpen, setIsSubmissionOpen] = useState(false);

  // TanStack Query for Query Trace Data
  const { data: traceData } = useQueryTrace(
    currentStateRecord?.query_id || null,
    Boolean(currentStateRecord?.query_id)
  );

  useEffect(() => {
    if (!traceData) return;
    setCurrentStateRecord((current) => {
      if (!current || current.query_id !== traceData.query_id || current.version > traceData.version) {
        return current;
      }
      return {
        ...current,
        state: traceData.state,
        version: traceData.version,
        created_at: traceData.created_at ?? current.created_at,
        parsed_query: traceData.parsed_query,
        search_started_at: traceData.search_started_at,
        search_completed_at: traceData.search_completed_at,
        search_duration_ms: traceData.search_duration_ms,
        engine_traces: traceData.engine_traces,
        audit_log: traceData.audit_log as QueryStateRecord['audit_log'],
      };
    });
  }, [traceData]);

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
      }
    },
  });

  // Helper to map and apply workflow result to UI state
  const applyWorkflowResult = (result: WorkflowResult) => {
    if (result.task_type === 'KIS') {
      const mapped: Candidate[] = result.results.map((r: KISCandidate, idx: number) => ({
        candidate_id: `cand_${r.video_id}_${r.frame_id}`,
        keyframe_id: `${r.video_id}/${r.frame_id.toString().padStart(3, '0')}`,
        video_id: r.video_id,
        frame_id: r.frame_id,
        timestamp: r.timestamp ?? r.frame_id / 25.0,
        source: r.source || 'visual',
        score: r.score,
        // Do not manufacture score stages in the UI. `score` is the workflow
        // output and may be normalized RRF when LLM reranking is disabled.
        // Show a final rerank score only when the backend evaluated it with LLM.
        final_score: r.llm_score != null ? (r.rerank_score ?? undefined) : undefined,
        fused_score: r.fused_score ?? undefined,
        rrf_normalized_score: r.rrf_normalized_score ?? undefined,
        llm_score: r.llm_score != null ? r.llm_score : undefined,
        evidence: r.evidence ?? [],
        rank: idx + 1,
        source_ranks: { [r.source || 'visual']: idx + 1 },
        image_path: r.image_path || undefined,
        thumbnail_url: r.thumbnail_url || undefined,
        metadata: {
          ...(r.metadata || {}),
          watch_url: r.watch_url ?? r.metadata?.watch_url,
          keyframe_index: r.keyframe_index ?? r.metadata?.keyframe_index,
        },
      }));
      setCandidates(mapped);
    } else if (result.task_type === 'QA') {
      setQaResult(result);
      const mapped: Candidate[] = [
        {
          candidate_id: `cand_${result.video_id}_${result.frame_id}`,
          keyframe_id: `${result.video_id}/${result.frame_id.toString().padStart(3, '0')}`,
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
      const mapped: Candidate[] = result.frame_ids.map((fid: number, idx: number) => ({
        candidate_id: `cand_${result.video_id}_${fid}`,
        keyframe_id: `${result.video_id}/${fid.toString().padStart(3, '0')}`,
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
  };

  // Initiate Search Workflow
  const executeRecord = async (record: QueryStateRecord) => {
    const result = await api.executeApprovedQuery(record.query_id);
    applyWorkflowResult(result);
    setCurrentStateRecord(await api.getQuery(record.query_id));
  };

  const handleExecuteSearch = async () => {
    setIsLoading(true);
    setSearchError(null);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);

    try {
      const payload: QueryRequest = {
        query,
        mode,
        task_type: taskType === 'auto' ? undefined : taskType,
        retrieval_top_k: topKSettings.visualTopK,
        fusion_top_k: topKSettings.fusionTopK,
        rerank_top_k: topKSettings.rerankTopK,
        qa_top_k: topKSettings.qaTopK,
        top_k: topKSettings.visualTopK,
        visual_top_k: topKSettings.visualTopK,
      };

      const createdRecord = await api.createQuery(payload);
      setCurrentStateRecord(createdRecord);
      const record = await api.understandQuery(createdRecord.query_id);
      setCurrentStateRecord(record);

      if (record.state === 'SEARCHING') {
        await executeRecord(record);
      }
    } catch (err) {
      console.error('Search error:', err);
      setSearchError(err instanceof Error ? err.message : 'Không thể hoàn tất tìm kiếm.');
    } finally {
      setIsLoading(false);
     }
   };

   const handleApproveQueryPlan = async (updatedParsed: ParsedQuery) => {
     if (!currentStateRecord) return;
     setIsLoading(true);
     setSearchError(null);
     try {
      const patched = await api.patchParsedQuery(
         currentStateRecord.query_id,
         currentStateRecord.version,
         updatedParsed
       );
       const updatedRecord = await api.approveQuery(
        patched.query_id,
        patched.version
       );
       setCurrentStateRecord(updatedRecord);
       await executeRecord(updatedRecord);
     } catch (err) {
       console.error('Approve Query error:', err);
       setSearchError(err instanceof Error ? err.message : 'Không thể thực thi query đã duyệt.');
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

  const filteredCandidates = useMemo(() => {
    let list = candidates.filter((c) => {
      if (selectedEngineFilter !== 'all' && c.source !== selectedEngineFilter) {
        return false;
      }
      return true;
    });

    if (hideDuplicates) {
      const seen = new Set<string>();
      list = list.filter((c) => {
        if (seen.has(c.video_id)) {
          return false;
        }
        seen.add(c.video_id);
        return true;
      });
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'rank') return a.rank - b.rank;
      // A candidate without an LLM evaluation must not be promoted by its
      // fallback RRF score when users explicitly sort by LLM relevance.
      const scoreA = sortBy === 'llm_score' ? (a.llm_score ?? Number.NEGATIVE_INFINITY) : (a[sortBy] ?? a.score);
      const scoreB = sortBy === 'llm_score' ? (b.llm_score ?? Number.NEGATIVE_INFINITY) : (b[sortBy] ?? b.score);
      return scoreB - scoreA;
    });
  }, [candidates, selectedEngineFilter, hideDuplicates, sortBy]);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 font-sans">
      <Sidebar 
        activePage={activePage} 
        onChangePage={setActivePage} 
        isCollapsed={isSidebarCollapsed} 
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)} 
      />
      
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <h1 className="font-semibold text-base text-slate-900 tracking-tight flex items-center gap-2">
              <span>AIC 2026</span>
              <span className="text-slate-300 font-normal">·</span>
              <span className="text-slate-600 font-normal text-sm">
                {activePage === 'query' ? 'Video Retrieval' : activePage === 'inspection' ? 'Kiểm tra kết quả' : 'Lịch sử'}
              </span>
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
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl w-full mx-auto p-6 space-y-6">
            {activePage === 'query' && (
              <>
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
          engineTraces={currentStateRecord?.engine_traces}
          searchStrategy={currentStateRecord?.parsed_query?.search_strategy}
          workflowStartedAt={currentStateRecord?.created_at}
          workflowCompletedAt={currentStateRecord?.search_completed_at}
          retrievalDurationMs={currentStateRecord?.search_duration_ms}
          onReset={handleReset}
          topKSettings={topKSettings}
          setTopKSettings={setTopKSettings}
        />

        {searchError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{searchError}</span>
            <Button size="sm" variant="secondary" onClick={handleExecuteSearch} disabled={isLoading}>Thử lại</Button>
          </div>
        )}

        {/* HITL Review Flow: Query Plan Panel */}
        {currentStateRecord?.state === 'PENDING_QUERY_REVIEW' && currentStateRecord.parsed_query && (
          <QueryPlanPanel
            parsedQuery={currentStateRecord.parsed_query}
            onApprove={handleApproveQueryPlan}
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
              </>
            )}

            {activePage === 'inspection' && <InspectionPage />}
            {activePage === 'history' && <HistoryPage />}
          </div>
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
    </div>
  );
}
