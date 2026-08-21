import { useEffect, useMemo, useRef, useState } from 'react';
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
  SubmissionEntry,
} from './api/types';
import { useBackendHealth, useQueryHistory, useQueryTrace } from './hooks/useSearchApi';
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
import { QueryHistoryDrawer } from './features/history/QueryHistoryDrawer';
import { EmptyState } from './components/EmptyState';
import { Button } from './components/Button';
import { Clock3, Search } from 'lucide-react';
import type { TopKSettings } from './features/search/QueryBar';
import { Sidebar, type PageType } from './components/Sidebar';
import { InspectionPage } from './features/inspection/InspectionPage';
import { HistoryPage } from './features/history/HistoryPage';

const setQueryIdInUrl = (queryId: string | null) => {
  const url = new URL(window.location.href);
  if (queryId) url.searchParams.set('query_id', queryId);
  else url.searchParams.delete('query_id');
  window.history.replaceState(null, '', url);
};

export default function App() {
  const [activePage, setActivePage] = useState<PageType>('query');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [query, setQuery] = useState('Người đàn ông mặc áo đỏ đang đạp xe');
  const [taskType, setTaskType] = useState<TaskType>('KIS');
  const [mode, setMode] = useState<'auto' | 'review'>('auto');

  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [historyResultMessage, setHistoryResultMessage] = useState<string | null>(null);
  const [currentStateRecord, setCurrentStateRecord] = useState<QueryStateRecord | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qaResult, setQaResult] = useState<QAResult | null>(null);
  const [trakeResult, setTrakeResult] = useState<TRAKEResult | null>(null);

  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [submissionList, setSubmissionList] = useState<SubmissionEntry[]>([]);
  const [acceptedCandidateIds, setAcceptedCandidateIds] = useState<string[]>([]);
  const [rejectedCandidateIds, setRejectedCandidateIds] = useState<string[]>([]);

  // Filtering & Sorting State
  const [sortBy, setSortBy] = useState<'final_score' | 'fused_score' | 'llm_score' | 'rank'>('final_score');
  const [selectedEngineFilter, setSelectedEngineFilter] = useState<string>('all');
  const [hideDuplicates, setHideDuplicates] = useState(false);

  // Advanced Top-K Settings State
  const [topKSettings, setTopKSettings] = useState<TopKSettings>({
    visualTopK: 50,
    captionTopK: 50,
    ocrTopK: 50,
    objectTopK: 50,
    fusionTopK: 50,
    rerankTopK: 20,
    qaTopK: 3,
  });

  // Traces & Drawers
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isSubmissionOpen, setIsSubmissionOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const recoveredResultIds = useRef(new Set<string>());
  const autoOpenedDebugQueryIds = useRef(new Set<string>());
  const { data: backendHealth, isError: isBackendUnavailable } = useBackendHealth();
  const isBackendDegraded = backendHealth?.status === 'degraded';
  const { data: queryHistory = [], isLoading: isHistoryLoading } = useQueryHistory(isHistoryOpen);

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

  useEffect(() => {
    if (!traceData || autoOpenedDebugQueryIds.current.has(traceData.query_id)) return;
    const hasOperationalIssue = traceData.state === 'FAILED'
      || traceData.state === 'COMPLETED_WITH_ERRORS'
      || traceData.engine_traces?.some((trace) => trace.retrieval_mode === 'error' || trace.retrieval_mode === 'fallback');
    if (!hasOperationalIssue) return;
    autoOpenedDebugQueryIds.current.add(traceData.query_id);
    setIsDebugOpen(true);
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
      setIsHistoryOpen(false);
    },
    onApprovePlan: () => {
      if (currentStateRecord?.state === 'PENDING_QUERY_REVIEW' && currentStateRecord.parsed_query) {
        handleApproveQueryPlan(currentStateRecord.parsed_query);
      }
    },
  });

  // Helper to map and apply workflow result to UI state
  const applyWorkflowResult = (result: WorkflowResult) => {
    setTaskType(result.task_type);
    setHistoryResultMessage(null);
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
          timestamp: result.timestamp ?? result.frame_id / 25.0,
          source: result.evidence_mode === 'visual' ? 'visual' : 'caption',
          score: result.confidence,
          final_score: result.confidence,
          rank: 1,
          image_path: result.image_url ?? undefined,
          thumbnail_url: result.image_url ?? undefined,
          metadata: {
            ...(result.metadata || {}),
            watch_url: result.watch_url,
            keyframe_index: result.keyframe_index,
            evidence_mode: result.evidence_mode,
          },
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
        timestamp: 0,
        source: 'visual',
        score: 0,
        final_score: undefined,
        rank: idx + 1,
        metadata: { score_available: false, timestamp_available: false, task_type: 'TRAKE', event_index: idx + 1 },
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

  const recoverWorkflowResult = async (
    record: QueryStateRecord,
    fromHistory = false,
    forceRefresh = false,
  ) => {
    if (forceRefresh) {
      recoveredResultIds.current.delete(record.query_id);
    }
    if (recoveredResultIds.current.has(record.query_id)) return;
    recoveredResultIds.current.add(record.query_id);
    try {
      const result = record.workflow_result ?? await api.getQueryResult(record.query_id);
      applyWorkflowResult(result);
    } catch (error) {
      recoveredResultIds.current.delete(record.query_id);
      const message = error instanceof Error ? error.message : 'Không thể khôi phục kết quả.';
      if (fromHistory) {
        setHistoryResultMessage(
          `Kết quả của truy vấn lịch sử này không được lưu nên không thể dựng Result Cards. (${message})`
        );
      } else {
        setSearchError(message);
      }
    }
  };

  useEffect(() => {
    const queryId = new URL(window.location.href).searchParams.get('query_id');
    if (!queryId) return;
    void api.getQuery(queryId).then((record) => {
      setCurrentStateRecord(record);
      setQuery(record.raw_query);
      setTaskType(record.task_type ?? record.parsed_query?.task_type ?? 'KIS');
      if (record.state === 'COMPLETED' || record.state === 'COMPLETED_WITH_ERRORS') {
        void recoverWorkflowResult(record);
      }
    }).catch((error) => {
      setSearchError(error instanceof Error ? error.message : 'Không thể khôi phục truy vấn.');
      setQueryIdInUrl(null);
    });
  }, []);

  useEffect(() => {
    if (!currentStateRecord || candidates.length > 0) return;
    if (currentStateRecord.state === 'COMPLETED' || currentStateRecord.state === 'COMPLETED_WITH_ERRORS') {
      void recoverWorkflowResult(currentStateRecord);
    }
  }, [currentStateRecord, candidates.length]);

  const handleExecuteSearch = async (queryOverride?: string) => {
    const submittedQuery = queryOverride ?? query;
    setIsLoading(true);
    setSearchError(null);
    setHistoryResultMessage(null);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);
    setCandidates([]);
    setSubmissionList([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);

    try {
      const payload: QueryRequest = {
        query: submittedQuery,
        mode,
        task_type: taskType,
        retrieval_top_k: Math.max(
          topKSettings.visualTopK,
          topKSettings.captionTopK,
          topKSettings.ocrTopK,
          topKSettings.objectTopK,
        ),
        fusion_top_k: topKSettings.fusionTopK,
        rerank_top_k: topKSettings.rerankTopK,
        qa_top_k: topKSettings.qaTopK,
        top_k: topKSettings.visualTopK,
        visual_top_k: topKSettings.visualTopK,
        caption_top_k: topKSettings.captionTopK,
        ocr_top_k: topKSettings.ocrTopK,
        object_top_k: topKSettings.objectTopK,
      };

      const createdRecord = await api.createQuery(payload);
      setCurrentStateRecord(createdRecord);
      setQueryIdInUrl(createdRecord.query_id);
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
     setTaskType(updatedParsed.task_type);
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
    setSearchError(null);
    setHistoryResultMessage(null);
    setSubmissionList([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);
    recoveredResultIds.current.clear();
    setQueryIdInUrl(null);
  };

  const addSubmission = (entry: SubmissionEntry) => {
    setSubmissionList((current) => {
      if (current.some((item) => item.submission_id === entry.submission_id)) return current;
      return current.length >= 100 ? current : [...current, entry];
    });
  };

  const handleAcceptCandidate = (cand: Candidate) => {
    if (taskType === 'QA' && qaResult) {
      addSubmission({
        submission_id: `QA:${qaResult.video_id}:${qaResult.frame_id}:${qaResult.answer}`,
        task_type: 'QA',
        video_id: qaResult.video_id,
        frame_id: qaResult.frame_id,
        answer: qaResult.answer,
      });
    } else if (taskType === 'TRAKE' && trakeResult) {
      addSubmission({
        submission_id: `TRAKE:${trakeResult.video_id}:${trakeResult.frame_ids.join(':')}`,
        task_type: 'TRAKE',
        video_id: trakeResult.video_id,
        frame_ids: trakeResult.frame_ids,
      });
    } else {
      addSubmission({
        submission_id: `KIS:${cand.video_id}:${cand.frame_id}`,
        task_type: 'KIS',
        video_id: cand.video_id,
        frame_id: cand.frame_id,
      });
    }
    setAcceptedCandidateIds((current) =>
      current.includes(cand.candidate_id) ? current : [...current, cand.candidate_id]
    );
    setRejectedCandidateIds((current) => current.filter((id) => id !== cand.candidate_id));
  };

  const handleRejectCandidate = (cand: Candidate) => {
    setRejectedCandidateIds((current) =>
      current.includes(cand.candidate_id) ? current : [...current, cand.candidate_id]
    );
    setAcceptedCandidateIds((current) => current.filter((id) => id !== cand.candidate_id));
    setSubmissionList((current) =>
      current.filter((entry) => {
        if (entry.video_id !== cand.video_id) return true;
        if (entry.task_type === 'TRAKE') return !entry.frame_ids.includes(cand.frame_id);
        return entry.frame_id !== cand.frame_id;
      })
    );
  };

  const removeSubmission = (submissionId: string) => {
    const removed = submissionList.find((entry) => entry.submission_id === submissionId);
    if (removed) {
      const removedCandidateIds = removed.task_type === 'TRAKE'
        ? removed.frame_ids.map((frameId) => `cand_${removed.video_id}_${frameId}`)
        : [`cand_${removed.video_id}_${removed.frame_id}`];
      setAcceptedCandidateIds((ids) => ids.filter((id) => !removedCandidateIds.includes(id)));
    }
    setSubmissionList((current) => current.filter((entry) => entry.submission_id !== submissionId));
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
      const seenFramesByVideo = new Map<string, number[]>();
      list = list.filter((c) => {
        const frames = seenFramesByVideo.get(c.video_id) ?? [];
        if (frames.some((frameId) => Math.abs(frameId - c.frame_id) <= 25)) return false;
        frames.push(c.frame_id);
        seenFramesByVideo.set(c.video_id, frames);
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
        onToggleCollapse={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
      />
      <div className="flex-1 flex flex-col min-w-0">
      <a href="#main-content" className="sr-only z-[100] rounded bg-white p-2 focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Chuyển đến nội dung chính</a>
      {/* Header */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold text-base text-slate-900 tracking-tight flex items-center gap-2">
            <span>AIC 2026</span>
            <span className="text-slate-300 font-normal">·</span>
            <span className="text-slate-600 font-normal text-sm">
              {activePage === 'query' ? 'Video Retrieval' : activePage === 'inspection' ? 'Inspection' : 'History'}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full font-medium">
            <span className={`h-2 w-2 rounded-full ${isBackendUnavailable ? 'bg-rose-500' : isBackendDegraded ? 'bg-amber-500' : backendHealth ? 'bg-emerald-500' : 'bg-amber-400'}`}></span>
            <span>{isBackendUnavailable ? 'Backend offline' : isBackendDegraded ? 'Backend degraded' : backendHealth ? 'Backend ready' : 'Checking backend'}</span>
          </div>

          <Button onClick={() => setIsSubmissionOpen(!isSubmissionOpen)} variant="secondary" size="sm">
            Submission{' '}
            {submissionList.length > 0 && (
              <span className="ml-1 bg-blue-100 text-blue-700 font-semibold px-1.5 py-0.2 rounded-full text-xs">
                {submissionList.length}
              </span>
            )}
          </Button>

          <Button onClick={() => setIsHistoryOpen(true)} variant="secondary" size="sm">
            <Clock3 className="mr-1 h-4 w-4" /> Lịch sử
          </Button>

        </div>
      </header>

      {/* Main Container Layout */}
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        {activePage === 'query' && <>
        {/* Search & Query Bar Section */}
        <QueryBar
          query={query}
          setQuery={setQuery}
          taskType={taskType}
          setTaskType={setTaskType}
          mode={mode}
          setMode={setMode}
          onSearch={() => void handleExecuteSearch()}
          isLoading={isLoading}
          currentState={currentStateRecord?.state || 'IDLE'}
          workflowStartedAt={currentStateRecord?.created_at}
          workflowCompletedAt={currentStateRecord?.search_completed_at}
          retrievalDurationMs={currentStateRecord?.search_duration_ms}
          onReset={handleReset}
          topKSettings={topKSettings}
          setTopKSettings={setTopKSettings}
        />

        <TraceDrawer
          isOpen={isDebugOpen}
          onToggle={() => setIsDebugOpen((isOpen) => !isOpen)}
          traceData={traceData || null}
        />

        {searchError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{searchError}</span>
            <Button size="sm" variant="secondary" onClick={() => void handleExecuteSearch()} disabled={isLoading}>Thử lại</Button>
          </div>
        )}

        {historyResultMessage && (
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {historyResultMessage}
          </div>
        )}

        {currentStateRecord?.state === 'COMPLETED_WITH_ERRORS' && (
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Hoàn tất với một số engine bị lỗi. Mở Debug & Runtime để xem nguồn dữ liệu đã fallback.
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
            question={currentStateRecord?.parsed_query?.question || query}
            onAcceptAnswer={(answer, videoId, frameId) => {
              addSubmission({
                submission_id: `QA:${videoId}:${frameId}:${answer}`,
                task_type: 'QA',
                video_id: videoId,
                frame_id: frameId,
                answer,
              });
              setIsSubmissionOpen(true);
            }}
          />
        )}

        {trakeResult && (
          <TrakePanel
            result={trakeResult}
            candidates={candidates}
            onSelectCandidate={(cand) => setSelectedCandidate(cand)}
            onAddSequenceToSubmission={(resultToSubmit) => {
              addSubmission({
                submission_id: `TRAKE:${resultToSubmit.video_id}:${resultToSubmit.frame_ids.join(':')}`,
                task_type: 'TRAKE',
                video_id: resultToSubmit.video_id,
                frame_ids: resultToSubmit.frame_ids,
              });
              setIsSubmissionOpen(true);
            }}
          />
        )}

        {/* Results Area */}
        {taskType !== 'TRAKE' && (candidates.length > 0 ? (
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
              onAcceptCandidate={taskType === 'KIS' ? handleAcceptCandidate : undefined}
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
                void handleExecuteSearch(s);
              }}
            />
          )
        ))}

        {/* Candidate Detail Modal / Drawer Panel */}
        {selectedCandidate && (
          <CandidatePanel
            candidate={selectedCandidate}
            onClose={() => setSelectedCandidate(null)}
            onSelectFrame={handleSelectFrame}
            onAddToSubmission={taskType === 'KIS' ? handleAcceptCandidate : undefined}
            isSubmitted={acceptedCandidateIds.includes(selectedCandidate.candidate_id)}
          />
        )}
        </>}

        {activePage === 'inspection' && <InspectionPage />}
        {activePage === 'history' && <HistoryPage />}
      </main>

      {/* Slide-over Submission Drawer */}
      <SubmissionTray
        isOpen={isSubmissionOpen}
        onClose={() => setIsSubmissionOpen(false)}
        submissionList={submissionList}
        onRemove={removeSubmission}
        onClearAll={() => {
          setSubmissionList([]);
          setAcceptedCandidateIds([]);
        }}
      />

      <QueryHistoryDrawer
        isOpen={isHistoryOpen}
        records={queryHistory}
        isLoading={isHistoryLoading}
        onClose={() => setIsHistoryOpen(false)}
        onSelect={async (record) => {
          setSearchError(null);
          setHistoryResultMessage(null);
          setCandidates([]);
          setQaResult(null);
          setTrakeResult(null);
          setSubmissionList([]);
          setAcceptedCandidateIds([]);
          setRejectedCandidateIds([]);
          setQuery(record.raw_query);
          setTaskType(record.task_type ?? record.parsed_query?.task_type ?? 'KIS');
          setCurrentStateRecord(record);
          setQueryIdInUrl(record.query_id);
          setIsHistoryOpen(false);
          if (record.has_workflow_result === false) {
            setHistoryResultMessage(
              'Truy vấn lịch sử này được tạo trước khi hệ thống lưu output workflow, nên không có Result Cards để khôi phục.'
            );
            return;
          }
          if (record.state === 'COMPLETED' || record.state === 'COMPLETED_WITH_ERRORS') {
            await recoverWorkflowResult(record, true, true);
          }
        }}
      />
      </div>
    </div>
  );
}
