import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api/client';
import {
  Candidate,
  FpsMap,
  KISCandidate,
  KeyframeDetail,
  Language,
  ParsedQuery,
  QAResult,
  QueryRequest,
  RerankMode,
  QueryStateRecord,
  SubmissionBlock,
  TaskType,
  TRAKEResult,
  WorkflowResult,
} from './api/types';
import { flattenSubmissionBlocks } from './features/submission/submissionBlocks';
import { useBackendHealth, useQueryHistory, useQueryTrace } from './hooks/useSearchApi';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { QueryBar } from './features/search/QueryBar';
import { QueryPlanPanel, draftStorageKey } from './features/query-plan/QueryPlanPanel';
import { ResultToolbar } from './features/results/ResultToolbar';
import { ResultsGrid } from './features/results/ResultsGrid';
import { CandidatePanel } from './features/candidate/CandidatePanel';
import { QAPanel } from './features/qa/QAPanel';
import { getQAEvidencePresentation } from './features/qa/qaEvidence';
import { TrakePanel } from './features/trake/TrakePanel';
import { SubmissionTray } from './features/submission/SubmissionTray';
import { TraceDrawer } from './features/debug/TraceDrawer';
import { QueryHistoryDrawer } from './features/history/QueryHistoryDrawer';
import { EmptyState } from './components/EmptyState';
import { Button } from './components/Button';
import { TokenBadge } from './components/TokenBadge';
import { extractTokenUsage } from './utils/tokenFormat';
import { Clock3, Search } from 'lucide-react';
import type { TopKSettings } from './features/search/QueryBar';
import { Sidebar, type PageType } from './components/Sidebar';
import { InspectionPage } from './features/inspection/InspectionPage';
import { HistoryPage } from './features/history/HistoryPage';
import { LibraryPage } from './features/library/LibraryPage';

const setQueryIdInUrl = (queryId: string | null) => {
  const url = new URL(window.location.href);
  if (queryId) url.searchParams.set('query_id', queryId);
  else url.searchParams.delete('query_id');
  window.history.replaceState(null, '', url);
};

const getRecordTaskType = (record: QueryStateRecord): TaskType =>
  record.task_type && record.task_type !== 'auto'
    ? record.task_type
    : record.parsed_query?.task_type ?? 'KIS';

export default function App() {
  const [activePage, setActivePage] = useState<PageType>('query');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [query, setQuery] = useState('Người đàn ông mặc áo đỏ đang đạp xe');
  const [taskType, setTaskType] = useState<TaskType>('KIS');
  const [language, setLanguageState] = useState<Language>(() =>
    window.localStorage.getItem('aic.dataset-language') === 'en' ? 'en' : 'vi'
  );
  const [mode, setMode] = useState<'auto' | 'review'>('auto');
  const [rerankMode, setRerankMode] = useState<RerankMode>('off');
  const [searchMode, setSearchMode] = useState<'text' | 'image' | 'asr'>('text');

  const setLanguage = (value: Language) => {
    setLanguageState(value);
    window.localStorage.setItem('aic.dataset-language', value);
  };

  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [historyResultMessage, setHistoryResultMessage] = useState<string | null>(null);
  const [currentStateRecord, setCurrentStateRecord] = useState<QueryStateRecord | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qaResult, setQaResult] = useState<QAResult | null>(null);
  const [trakeResult, setTrakeResult] = useState<TRAKEResult | null>(null);

  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [submissionBlocks, setSubmissionBlocks] = useState<SubmissionBlock[]>([]);
  const [fpsMap, setFpsMap] = useState<FpsMap | null>(null);
  const [acceptedCandidateIds, setAcceptedCandidateIds] = useState<string[]>([]);
  const [rejectedCandidateIds, setRejectedCandidateIds] = useState<string[]>([]);

  useEffect(() => {
    void api.getFpsMap().then(setFpsMap).catch(() => {});
  }, []);

  const submissionList = useMemo(
    () => flattenSubmissionBlocks(submissionBlocks, fpsMap),
    [submissionBlocks, fpsMap]
  );
  // Filtering & Sorting State
  const [sortBy, setSortBy] = useState<'final_score' | 'fused_score' | 'llm_score' | 'vlm_score' | 'rank'>('final_score');
  const [selectedEngineFilter, setSelectedEngineFilter] = useState<string>('all');

  const availableEngines = useMemo(
    () => Array.from(new Set(candidates.map((candidate) => candidate.source).filter(Boolean))),
    [candidates],
  );

  useEffect(() => {
    if (selectedEngineFilter !== 'all' && !availableEngines.includes(selectedEngineFilter)) {
      setSelectedEngineFilter('all');
    }
  }, [availableEngines, selectedEngineFilter]);

  // Keep the selected sort field valid when the query reranker changes.
  useEffect(() => {
    const rerankerSortUnavailable =
      (sortBy === 'llm_score' && !['text', 'hybrid'].includes(rerankMode))
      || (sortBy === 'vlm_score' && !['vlm', 'hybrid'].includes(rerankMode));
    if (rerankerSortUnavailable) setSortBy('final_score');
  }, [rerankMode, sortBy]);

  // Advanced Top-K Settings State
  const [topKSettings, setTopKSettings] = useState<TopKSettings>({
    visualTopK: 100,
    captionTopK: 100,
    ocrTopK: 100,
    objectTopK: 100,
    asrTopK: 100,
    fusionTopK: 100,
    rerankTopK: 100,
    vlmRerankTopK: 100,
    qaTopK: 3,
  });

  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isSubmissionOpen, setIsSubmissionOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const recoveredResultIds = useRef(new Set<string>());
  const autoOpenedDebugQueryIds = useRef(new Set<string>());
  const { data: backendHealth, isError: isBackendUnavailable } = useBackendHealth();
  const isBackendDegraded = backendHealth?.status === 'degraded';
  const unavailableLanguages = (['vi', 'en'] as const).filter((value) => {
    const services = backendHealth?.datasets?.[value];
    if (!services) return false;
    const statuses = Object.values(services).map((service) => service.status);
    return statuses.length > 0 && statuses.every((status) => status === 'unhealthy');
  });
  const { data: queryHistory = [], isLoading: isHistoryLoading } = useQueryHistory(isHistoryOpen);

  // TanStack Query for Query Trace Data
  const { data: traceData } = useQueryTrace(
    currentStateRecord?.query_id || null,
    Boolean(currentStateRecord?.query_id)
  );

  const currentTokenUsage = useMemo(
    () => extractTokenUsage(currentStateRecord, traceData, currentStateRecord?.workflow_result),
    [currentStateRecord, traceData]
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
        retrieval_plan_descriptor: traceData.retrieval_plan_descriptor ?? current.retrieval_plan_descriptor,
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
      if (currentStateRecord?.parsed_query) {
        handleApproveQueryPlan(currentStateRecord.parsed_query);
      }
    },
  });

  // Helper to map and apply workflow result to UI state
  const applyWorkflowResult = (result: WorkflowResult) => {
    setTaskType(result.task_type);
    setHistoryResultMessage(null);
    // Submission is a ranked shortlist by default. Users can remove weak
    // hypotheses from the tray instead of manually adding every result.
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);
    if (result.task_type === 'KIS') {
      const mapped: Candidate[] = result.results.map((r: KISCandidate, idx: number) => ({
        candidate_id: `cand_${r.video_id}_${r.frame_id}`,
        keyframe_id: `${r.video_id}/${r.frame_id.toString().padStart(3, '0')}`,
        video_id: r.video_id,
        frame_id: r.frame_id,
        timestamp: r.timestamp ?? r.frame_id / 25.0,
        source: r.source || 'visual',
        score: r.score,
        // Preserve the backend's score stages so ResultCard/ScoreBreakdown can
        // show VLM, Text, Hybrid, or RRF-only results without recomputation.
        final_score: r.rerank_mode && r.rerank_mode !== 'off'
          ? (r.rerank_score ?? undefined)
          : undefined,
        fused_score: r.fused_score ?? undefined,
        rrf_normalized_score: r.rrf_normalized_score ?? undefined,
        llm_score: r.llm_score != null ? r.llm_score : undefined,
        text_llm_score: r.text_llm_score ?? undefined,
        text_rerank_score: r.text_rerank_score ?? undefined,
        vlm_score: r.vlm_score ?? undefined,
        rerank_mode: r.rerank_mode ?? undefined,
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
      // Submission tray is NOT auto-populated: users add entries manually
      // (accept buttons or the frame-window generator) so the 100-slot budget
      // stays under their control.
    } else if (result.task_type === 'QA') {
      const evidence = getQAEvidencePresentation(result.evidence_mode);
      setQaResult(result);
      const mapped: Candidate[] = [
        {
          candidate_id: `cand_${result.video_id}_${result.frame_id}`,
          keyframe_id: `${result.video_id}/${result.frame_id.toString().padStart(3, '0')}`,
          video_id: result.video_id,
          frame_id: result.frame_id,
          timestamp: result.timestamp ?? result.frame_id / 25.0,
          source: evidence.candidateSource,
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
      setSubmissionBlocks([{
        id: 'qa_auto',
        task_type: 'QA',
        video_id: result.video_id,
        start_frame: result.frame_id,
        k: 1,
        answer: result.answer,
      }]);
      setAcceptedCandidateIds([mapped[0].candidate_id]);
    } else if (result.task_type === 'TRAKE') {
      setTrakeResult(result);
      const topSequence = result.sequences?.find(
        (sequence) => sequence.video_id === result.video_id
          && sequence.frame_ids.length === result.frame_ids.length
          && sequence.frame_ids.every((frameId, index) => frameId === result.frame_ids[index])
      );
      const trakeFrameSource = topSequence?.source ?? 'unknown';
      const trakeFps = fpsMap?.[result.video_id]?.fps ?? 25;
      const mapped: Candidate[] = result.frame_ids.map((fid: number, idx: number) => ({
        candidate_id: `cand_${result.video_id}_${fid}`,
        keyframe_id: `${result.video_id}/${fid.toString().padStart(3, '0')}`,
        video_id: result.video_id,
        frame_id: fid,
        timestamp: fid / trakeFps,
        source: 'visual',
        score: 0,
        final_score: undefined,
        rank: idx + 1,
        metadata: {
          score_available: false,
          timestamp_available: true,
          fps: trakeFps,
          task_type: 'TRAKE',
          event_index: idx + 1,
          trake_frame_source: trakeFrameSource,
          exact_keyframe: ['dp', 'dp_alt', 'lineup'].includes(trakeFrameSource),
        },
      }));
      setCandidates(mapped);
      if (result.frame_ids.length > 0) {
        setSubmissionBlocks([{
          id: 'trake_auto',
          task_type: 'TRAKE',
          video_id: result.video_id,
          start_frame: result.frame_ids[0] ?? 0,
          k: 1,
          frame_ids: result.frame_ids,
        }]);
        setAcceptedCandidateIds(mapped.map((candidate) => candidate.candidate_id));
      }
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
      setSearchMode(record.input_type === 'image' ? 'image' : 'text');
      setQuery(record.raw_query);
      setLanguage(record.language ?? record.parsed_query?.language ?? 'vi');
      setTaskType(getRecordTaskType(record));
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
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);

    try {
      const payload: QueryRequest = {
        query: submittedQuery,
        language,
        mode,
        task_type: taskType,
        rerank_mode: rerankMode,
        retrieval_top_k: Math.max(
          topKSettings.visualTopK,
          topKSettings.captionTopK,
          topKSettings.ocrTopK,
          topKSettings.objectTopK,
        ),
        fusion_top_k: topKSettings.fusionTopK,
        rerank_top_k: topKSettings.rerankTopK,
        vlm_rerank_top_k: topKSettings.vlmRerankTopK,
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

  const handleExecuteImageSearch = async (file: File) => {
    setIsLoading(true);
    setSearchError(null);
    setHistoryResultMessage(null);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);
    setCandidates([]);
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);

    try {
      const searchResult = await api.searchImage(file, {
        language,
        visual_top_k: topKSettings.visualTopK,
        result_top_k: Math.min(topKSettings.visualTopK, 50),
      });

      const result: WorkflowResult = {
        task_type: 'KIS',
        query_id: searchResult.query_id,
        results: searchResult.results,
        token_usage: searchResult.token_usage,
      };
      applyWorkflowResult(result);

      const record = await api.getQuery(searchResult.query_id);
      setCurrentStateRecord(record);
      setQueryIdInUrl(record.query_id);
    } catch (err) {
      console.error('Image search error:', err);
      setSearchError(err instanceof Error ? err.message : 'Không thể hoàn tất tìm kiếm bằng ảnh.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteAsrSearch = async () => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;
    setIsLoading(true);
    setSearchError(null);
    setHistoryResultMessage(null);
    setQaResult(null);
    setTrakeResult(null);
    setSelectedCandidate(null);
    setCandidates([]);
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);
    setCurrentStateRecord(null);
    setQueryIdInUrl(null);

    try {
      const result = await api.searchAsr({
        query: trimmedQuery,
        language,
        top_k: topKSettings.asrTopK,
      });
      applyWorkflowResult(result);
    } catch (err) {
      console.error('ASR search error:', err);
      setSearchError(err instanceof Error ? err.message : 'Không thể tìm kiếm lời thoại ASR.');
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
      if (currentStateRecord.state !== 'PENDING_QUERY_REVIEW') {
        const sourceDraftKey = draftStorageKey(currentStateRecord.query_id);
        const savedDraftState = window.localStorage.getItem(sourceDraftKey);
        const rerunRecord = await api.rerunQuery(currentStateRecord.query_id, updatedParsed);
        if (savedDraftState) {
          window.localStorage.setItem(draftStorageKey(rerunRecord.query_id), savedDraftState);
        }
        setCurrentStateRecord(rerunRecord);
        setQueryIdInUrl(rerunRecord.query_id);
        await executeRecord(rerunRecord);
        return;
      }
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
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
    setRejectedCandidateIds([]);
    recoveredResultIds.current.clear();
    setQueryIdInUrl(null);
  };

  const addSubmissionBlock = useCallback((block: Omit<SubmissionBlock, 'id'>) => {
    setSubmissionBlocks((current) => {
      const newBlock: SubmissionBlock = {
        ...block,
        id: `block_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      };
      return [...current, newBlock];
    });
    setIsSubmissionOpen(true);
  }, []);

  const updateSubmissionBlock = useCallback((id: string, patch: Partial<SubmissionBlock>) => {
    setSubmissionBlocks((current) =>
      current.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  }, []);

  const removeSubmissionBlock = useCallback((id: string) => {
    setSubmissionBlocks((current) => current.filter((b) => b.id !== id));
  }, []);

  const moveSubmissionBlock = useCallback((index: number, delta: -1 | 1) => {
    setSubmissionBlocks((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const clearAllSubmissionBlocks = useCallback(() => {
    setSubmissionBlocks([]);
    setAcceptedCandidateIds([]);
  }, []);

  const handleAcceptCandidate = (cand: Candidate) => {
    if (taskType === 'QA' && qaResult) {
      addSubmissionBlock({
        task_type: 'QA',
        video_id: qaResult.video_id,
        start_frame: qaResult.frame_id,
        k: 1,
        answer: qaResult.answer,
      });
    } else if (taskType === 'TRAKE' && trakeResult) {
      addSubmissionBlock({
        task_type: 'TRAKE',
        video_id: trakeResult.video_id,
        start_frame: trakeResult.frame_ids[0] ?? 0,
        k: 1,
        frame_ids: trakeResult.frame_ids,
      });
    } else {
      addSubmissionBlock({
        task_type: 'KIS',
        video_id: cand.video_id,
        start_frame: cand.frame_id,
        k: 20,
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
  };

  const handleSelectFrame = async (vid: string, fid: number, detail?: KeyframeDetail) => {
    const existing = candidates.find((c) => c.video_id === vid && c.frame_id === fid);
    if (existing) {
      setSelectedCandidate(existing);
      return;
    }

    if (detail) {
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
          score_available: false,
          watch_url: watchUrl,
          keyframe_index: detail.keyframe_index,
        },
      });
      return;
    }

    try {
      const fetchedDetail = await api.getKeyframeDetail(vid, fid);
      const watchUrl = fetchedDetail.watch_url || (fetchedDetail.metadata?.watch_url as string | undefined);
      setSelectedCandidate({
        candidate_id: `cand_${vid}_${fid}`,
        keyframe_id: fetchedDetail.keyframe_id || `${vid}/${fid.toString().padStart(4, '0')}`,
        video_id: vid,
        frame_id: fid,
        timestamp: fetchedDetail.timestamp,
        image_path: fetchedDetail.image_url,
        source: 'visual',
        score: 0,
        final_score: undefined,
        fused_score: undefined,
        rank: 99,
        metadata: {
          ...fetchedDetail.metadata,
          score_available: false,
          watch_url: watchUrl,
          keyframe_index: fetchedDetail.keyframe_index,
        },
      });
    } catch (err) {
      console.error(`Failed to fetch keyframe detail for ${vid}/${fid}:`, err);
    }
  };

  const filteredCandidates = useMemo(() => {
    let list = candidates.filter((c) => {
      if (selectedEngineFilter !== 'all' && c.source !== selectedEngineFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rank') return a.rank - b.rank;
      // A candidate without an LLM evaluation must not be promoted by its
      // fallback RRF score when users explicitly sort by LLM relevance.
      const scoreA = sortBy === 'llm_score'
        ? (a.llm_score ?? Number.NEGATIVE_INFINITY)
        : (a[sortBy] ?? Number.NEGATIVE_INFINITY);
      const scoreB = sortBy === 'llm_score'
        ? (b.llm_score ?? Number.NEGATIVE_INFINITY)
        : (b[sortBy] ?? Number.NEGATIVE_INFINITY);
      return scoreB - scoreA;
    });
  }, [candidates, selectedEngineFilter, sortBy]);

  const filteredVideoCount = useMemo(
    () => new Set(filteredCandidates.map((candidate) => candidate.video_id)).size,
    [filteredCandidates]
  );

  const currentCandidateIndex = useMemo(() => {
    if (!selectedCandidate) return -1;
    return filteredCandidates.findIndex(
      (c) =>
        c.candidate_id === selectedCandidate.candidate_id ||
        (c.video_id === selectedCandidate.video_id && c.frame_id === selectedCandidate.frame_id)
    );
  }, [selectedCandidate, filteredCandidates]);

  const handlePrevCandidate = useCallback(() => {
    if (currentCandidateIndex > 0) {
      setSelectedCandidate(filteredCandidates[currentCandidateIndex - 1]);
    }
  }, [currentCandidateIndex, filteredCandidates]);

  const handleNextCandidate = useCallback(() => {
    if (currentCandidateIndex >= 0 && currentCandidateIndex < filteredCandidates.length - 1) {
      setSelectedCandidate(filteredCandidates[currentCandidateIndex + 1]);
    }
  }, [currentCandidateIndex, filteredCandidates]);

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
              {activePage === 'query' ? 'Video Retrieval' : activePage === 'inspection' ? 'Inspection' : activePage === 'library' ? 'Library' : 'History'}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {currentTokenUsage && currentTokenUsage.total_tokens > 0 && (
            <TokenBadge tokenUsage={currentTokenUsage} onClick={() => setIsDebugOpen(true)} />
          )}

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
      <main id="main-content" className="flex-1 max-w-[1800px] w-full mx-auto p-6 space-y-6">
        {activePage === 'query' && <>
        {/* Search & Query Bar Section */}
        <QueryBar
          query={query}
          setQuery={setQuery}
          taskType={taskType}
          setTaskType={setTaskType}
          language={language}
          setLanguage={setLanguage}
          unavailableLanguages={unavailableLanguages}
          rerankMode={rerankMode}
          setRerankMode={setRerankMode}
          mode={mode}
          setMode={setMode}
          searchMode={searchMode}
          setSearchMode={setSearchMode}
          onImageSearch={(file) => void handleExecuteImageSearch(file)}
          onAsrSearch={() => void handleExecuteAsrSearch()}
          onSearch={() => void handleExecuteSearch()}
          isLoading={isLoading}
          currentState={currentStateRecord?.state || 'IDLE'}
          onReset={handleReset}
          topKSettings={topKSettings}
          setTopKSettings={setTopKSettings}
        />

        <TraceDrawer
          isOpen={isDebugOpen}
          onToggle={() => setIsDebugOpen((isOpen) => !isOpen)}
          traceData={traceData || null}
          workflowStartedAt={currentStateRecord?.created_at}
          workflowCompletedAt={currentStateRecord?.search_completed_at}
          pipelineDurationMs={currentStateRecord?.search_duration_ms}
        />

        {searchError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{searchError}</span>
            <Button size="sm" variant="secondary" onClick={() => void (searchMode === 'asr' ? handleExecuteAsrSearch() : handleExecuteSearch())} disabled={isLoading}>Thử lại</Button>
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
        {currentStateRecord?.parsed_query && (
          <QueryPlanPanel
            key={currentStateRecord.query_id}
            parsedQuery={currentStateRecord.parsed_query}
            descriptor={currentStateRecord.retrieval_plan_descriptor}
            draftId={currentStateRecord.query_id}
            isReviewMode={currentStateRecord.state === 'PENDING_QUERY_REVIEW'}
            onRun={handleApproveQueryPlan}
            isLoading={isLoading}
          />
        )}

        {/* Task-Specific Answer / Timeline Panels */}
        {qaResult && (
          <QAPanel
            qaResult={qaResult}
            question={currentStateRecord?.parsed_query?.question || query}
            onAcceptAnswer={(answer, videoId, frameId) => {
              addSubmissionBlock({
                task_type: 'QA',
                video_id: videoId,
                start_frame: frameId,
                k: 1,
                answer,
              });
            }}
          />
        )}

        {trakeResult && (
          <TrakePanel
            result={trakeResult}
            candidates={candidates}
            fpsMap={fpsMap}
            onSelectCandidate={(cand) => setSelectedCandidate(cand)}
            onAddSequenceToSubmission={(resultToSubmit) => {
              addSubmissionBlock({
                task_type: 'TRAKE',
                video_id: resultToSubmit.video_id,
                start_frame: resultToSubmit.frame_ids[0] ?? 0,
                k: 1,
                frame_ids: resultToSubmit.frame_ids,
              });
            }}
          />
        )}

        {/* Results Area */}
        {taskType !== 'TRAKE' && (candidates.length > 0 ? (
          <div className="space-y-4">
            <ResultToolbar
              totalFrames={filteredCandidates.length}
              totalVideos={filteredVideoCount}
              sortBy={sortBy}
              setSortBy={setSortBy}
              rerankMode={rerankMode}
              availableEngines={availableEngines}
              selectedEngine={selectedEngineFilter}
              setSelectedEngine={setSelectedEngineFilter}
            />
            <ResultsGrid
              candidates={filteredCandidates}
              selectedCandidate={selectedCandidate}
              onSelectCandidate={(cand) => setSelectedCandidate(cand)}
              onAcceptCandidate={taskType === 'KIS' ? handleAcceptCandidate : undefined}
              onRejectCandidate={handleRejectCandidate}
              acceptedIds={acceptedCandidateIds}
              rejectedIds={rejectedCandidateIds}
              queryId={currentStateRecord?.query_id ?? null}
              onAddSubmissionBlock={addSubmissionBlock}
              taskType={taskType}
              qaAnswer={qaResult?.answer}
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

        {/* Candidate Detail Modal Lightbox */}
        {selectedCandidate && (
          <CandidatePanel
            candidate={selectedCandidate}
            onClose={() => setSelectedCandidate(null)}
            onSelectFrame={handleSelectFrame}
            onAddToSubmission={taskType === 'KIS' ? handleAcceptCandidate : undefined}
            onAddSubmissionBlock={addSubmissionBlock}
            taskType={taskType}
            qaAnswer={qaResult?.answer}
            isSubmitted={acceptedCandidateIds.includes(selectedCandidate.candidate_id)}
            onPrevCandidate={handlePrevCandidate}
            onNextCandidate={handleNextCandidate}
            candidateIndex={currentCandidateIndex >= 0 ? currentCandidateIndex : undefined}
            totalCandidates={filteredCandidates.length}
          />
        )}
        </>}

        {activePage === 'inspection' && (
          <InspectionPage
            onAddSubmissionBlock={addSubmissionBlock}
            onResetSubmission={clearAllSubmissionBlocks}
            taskType={taskType}
            qaAnswer={qaResult?.answer}
          />
        )}
        {activePage === 'library' && <LibraryPage />}
        {activePage === 'history' && <HistoryPage />}
      </main>

      {/* Slide-over Submission Drawer */}
      <SubmissionTray
        isOpen={isSubmissionOpen}
        onClose={() => setIsSubmissionOpen(false)}
        blocks={submissionBlocks}
        submissionList={submissionList}
        fpsMap={fpsMap}
        onUpdateBlock={updateSubmissionBlock}
        onRemoveBlock={removeSubmissionBlock}
        onMoveBlock={moveSubmissionBlock}
        onClearAll={clearAllSubmissionBlocks}
        onAddBlock={addSubmissionBlock}
        taskType={taskType}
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
          setSubmissionBlocks([]);
          setAcceptedCandidateIds([]);
          setRejectedCandidateIds([]);
          setSearchMode(record.input_type === 'image' ? 'image' : 'text');
          setQuery(record.raw_query);
          setLanguage(record.language ?? record.parsed_query?.language ?? 'vi');
          setTaskType(getRecordTaskType(record));
          setRerankMode(record.rerank_mode ?? 'off');
          setTopKSettings((previous) => ({
            ...previous,
            visualTopK: record.visual_top_k ?? previous.visualTopK,
            captionTopK: record.caption_top_k ?? previous.captionTopK,
            ocrTopK: record.ocr_top_k ?? previous.ocrTopK,
            objectTopK: record.object_top_k ?? previous.objectTopK,
            fusionTopK: record.fusion_top_k ?? previous.fusionTopK,
            rerankTopK: record.rerank_top_k ?? previous.rerankTopK,
            vlmRerankTopK: record.vlm_rerank_top_k ?? previous.vlmRerankTopK,
            qaTopK: record.qa_top_k ?? previous.qaTopK,
          }));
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
