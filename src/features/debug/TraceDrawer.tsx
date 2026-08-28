import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Database,
  FileJson,
  GitBranch,
  ListTree,
  Terminal,
} from 'lucide-react';
import { EngineTraceInfo, EventQuery, ParsedQuery, QueryTraceResponse } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
interface TraceDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  traceData: QueryTraceResponse | null;
  workflowStartedAt?: string | null;
  workflowCompletedAt?: string | null;
  pipelineDurationMs?: number | null;
}

interface PlanField {
  label: string;
  value: string;
}

const EVENT_LIST_FIELDS: Array<{ key: keyof EventQuery; label: string }> = [
  { key: 'caption_caption_queries', label: 'caption.caption' },
  { key: 'caption_scene_queries', label: 'caption.scene' },
  { key: 'caption_actions', label: 'caption.actions' },
  { key: 'caption_relations', label: 'caption.relations' },
  { key: 'caption_unique_clues', label: 'caption.unique_clues' },
  { key: 'ocr_queries', label: 'ocr.ocr_concat' },
  { key: 'object_queries', label: 'object.objects_list' },
];

const formatDuration = (value?: number | null) => {
  if (value == null) return '—';
  return value < 1000 ? `${value.toFixed(0)}ms` : `${(value / 1000).toFixed(1)}s`;
};

const getTotalDuration = (startedAt?: string | null, completedAt?: string | null) => {
  if (!startedAt || !completedAt) return null;
  const duration = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  return Number.isFinite(duration) && duration >= 0 ? duration : null;
};

const getModeBadge = (mode: EngineTraceInfo['retrieval_mode'], embeddingMode?: string | null) => {
  if (embeddingMode === 'fake' || mode === 'fake') return { variant: 'amber' as const, label: 'fake embed' };
  if (mode === 'live') return { variant: 'emerald' as const, label: 'live' };
  if (mode === 'fallback') return { variant: 'amber' as const, label: 'fallback' };
  if (mode === 'error') return { variant: 'rose' as const, label: 'error' };
  if (mode === 'empty_result') return { variant: 'slate' as const, label: '0 hits' };
  return { variant: 'slate' as const, label: mode };
};

const joinValues = (values?: string[] | null, separator = ' · ') => values?.filter(Boolean).join(separator) ?? '';

const buildPlanFields = (parsedQuery: ParsedQuery): PlanField[] => [
  {
    label: 'vector: siglip2',
    value: parsedQuery.siglip_embedding_query || parsedQuery.retrieval_query,
  },
  {
    label: 'vector: caption',
    value: parsedQuery.qwen_embedding_query || parsedQuery.retrieval_query,
  },
  {
    label: 'caption.caption',
    value: joinValues(parsedQuery.caption_caption_queries, ' '),
  },
  {
    label: 'caption.scene',
    value: joinValues(parsedQuery.caption_scene_queries),
  },
  {
    label: 'caption.actions',
    value: joinValues(parsedQuery.caption_actions),
  },
  {
    label: 'caption.relations',
    value: joinValues(parsedQuery.caption_relations),
  },
  {
    label: 'caption.unique_clues',
    value: joinValues(parsedQuery.caption_unique_clues),
  },
  {
    label: 'ocr.ocr_concat',
    value: joinValues(parsedQuery.ocr_queries),
  },
  {
    label: 'object.objects_list',
    value: joinValues(parsedQuery.object_queries),
  },
];

const CHANNEL_PRIORITY: Record<string, number> = {
  visual: 0,
  siglip: 0,
  caption_qwen: 1,
  caption: 1,
  caption_caption: 2,
  caption_scene: 3,
  caption_actions: 4,
  caption_relations: 5,
  caption_unique_clues: 6,
  ocr: 7,
  objects: 8,
  object: 8,
  asr: 9,
  es_enrichment: 10,
  text_llm_reranker: 11,
};

const getChannelName = (engine: string) => engine.toLowerCase() === 'visual' ? 'siglip' : engine.toLowerCase();

const getEngineQuery = (engine: string, parsedQuery: ParsedQuery, eventId?: string | null) => {
  const channel = engine.toLowerCase();
  const event = eventId ? parsedQuery.event_queries?.find((item) => item.event_id === eventId) : undefined;
  if (event) {
    if (channel === 'visual' || channel === 'siglip') return event.siglip_query || event.raw_event;
    if (channel === 'caption' || channel === 'caption_qwen') return event.qwen_query || event.raw_event;
    if (channel === 'caption_caption') return joinValues(event.caption_caption_queries, ' ') || '—';
    if (channel === 'caption_scene') return joinValues(event.caption_scene_queries) || '—';
    if (channel === 'caption_actions') return joinValues(event.caption_actions) || '—';
    if (channel === 'caption_relations') return joinValues(event.caption_relations) || '—';
    if (channel === 'caption_unique_clues') return joinValues(event.caption_unique_clues) || '—';
    if (channel === 'ocr') return joinValues(event.ocr_queries) || '—';
    if (channel === 'object' || channel === 'objects') return joinValues(event.object_queries) || '—';
  }
  if (channel === 'visual' || channel === 'siglip') return parsedQuery.siglip_embedding_query || parsedQuery.retrieval_query;
  if (channel === 'caption' || channel === 'caption_qwen') return parsedQuery.qwen_embedding_query || parsedQuery.retrieval_query;
  if (channel === 'caption_caption') return joinValues(parsedQuery.caption_caption_queries, ' ') || '—';
  if (channel === 'caption_scene') return joinValues(parsedQuery.caption_scene_queries) || '—';
  if (channel === 'caption_actions') return joinValues(parsedQuery.caption_actions) || '—';
  if (channel === 'caption_relations') return joinValues(parsedQuery.caption_relations) || '—';
  if (channel === 'caption_unique_clues') return joinValues(parsedQuery.caption_unique_clues) || '—';
  if (channel === 'ocr') return joinValues(parsedQuery.ocr_queries) || '—';
  if (channel === 'object' || channel === 'objects') return joinValues(parsedQuery.object_queries) || '—';
  return parsedQuery.retrieval_query;
};

const getUnderstandingMode = (parsedQuery: ParsedQuery): EngineTraceInfo['retrieval_mode'] => {
  if (parsedQuery.understanding_source === 'llm') return 'live';
  if (parsedQuery.understanding_source === 'disabled') return 'disabled';
  if (parsedQuery.understanding_source === 'mock' || parsedQuery.understanding_source === 'raw_fallback') return 'fallback';
  return 'error';
};

const AUDIT_LABELS: Record<string, string> = {
  CREATED: 'Khởi tạo', QUERY_PARSED: 'Đã phân tích', PENDING_QUERY_REVIEW: 'Chờ duyệt',
  QUERY_APPROVED: 'Đã duyệt', ENHANCED: 'Đã tăng cường',
  PENDING_ENHANCEMENT_REVIEW: 'Chờ duyệt tăng cường', SEARCHING: 'Retrieval', FUSING: 'Fusion',
  RERANKING: 'Rerank', ANSWERING: 'Trả lời QA', COMPLETED: 'Hoàn tất',
  COMPLETED_WITH_ERRORS: 'Hoàn tất có lỗi', FAILED: 'Thất bại',
};

const ExecutionPlan: React.FC<{ parsedQuery: ParsedQuery | null | undefined }> = ({ parsedQuery }) => {
  if (!parsedQuery) {
    return <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Chưa có Execution Plan.</section>;
  }

  const fields = buildPlanFields(parsedQuery).filter((field) => field.value);

  return (
    <details className="rounded-lg border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/40">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ListTree className="h-4 w-4 text-violet-600" aria-hidden="true" /> Query Understanding details
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">{fields.length} trường có giá trị</p>
        </div>
        <Badge variant={parsedQuery.understanding_source === 'llm' ? 'emerald' : 'amber'}>
          {parsedQuery.understanding_source ?? 'unknown'}
        </Badge>
      </summary>

      <div className="space-y-3 border-t border-slate-100 p-4">
        <dl className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 text-[11px]">
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 bg-slate-50 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-medium text-slate-500">raw_query</dt>
            <dd className="line-clamp-2 break-words font-medium leading-4 text-slate-800" title={parsedQuery.raw_query}>{parsedQuery.raw_query}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-medium text-slate-500">task_type</dt>
            <dd className="font-mono text-slate-700">{parsedQuery.task_type}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-medium text-slate-500">language</dt>
            <dd className="font-mono uppercase text-slate-700">{parsedQuery.language ?? 'vi'}</dd>
          </div>
          {fields.map((field) => (
            <div key={field.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt className="font-medium text-slate-500">{field.label}</dt>
              <dd className="line-clamp-2 break-words font-mono leading-4 text-slate-700" title={field.value}>{field.value}</dd>
            </div>
          ))}
        </dl>

        {parsedQuery.event_queries?.length ? (
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold text-slate-700">Event queries ({parsedQuery.event_queries.length}/3)</h4>
            {parsedQuery.event_queries.map((event) => (
              <div key={event.event_id} className="rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-[10px]">
                <div className="mb-2 flex items-center gap-2 font-semibold text-slate-800">
                  <span>#{event.order + 1} · {event.event_id}</span>
                  {event.is_anchor ? <Badge variant="amber">anchor</Badge> : null}
                </div>
                <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-2 gap-y-1 font-mono leading-4">
                  <dt className="text-slate-400">raw_event</dt><dd className="break-words text-slate-700">{event.raw_event}</dd>
                  <dt className="text-slate-400">siglip</dt><dd className="break-words text-slate-700">{event.siglip_query || '—'}</dd>
                  <dt className="text-slate-400">qwen</dt><dd className="break-words text-slate-700">{event.qwen_query || '—'}</dd>
                  {EVENT_LIST_FIELDS.map(({ key, label }) => {
                    const values = event[key];
                    return Array.isArray(values) && values.length ? (
                      <React.Fragment key={key}><dt className="text-slate-400">{label}</dt><dd className="break-words text-slate-700">{values.join(' · ')}</dd></React.Fragment>
                    ) : null;
                  })}
                </dl>
              </div>
            ))}
          </div>
        ) : null}

        <p className="text-[10px] leading-4 text-slate-400">caption.caption là một chuỗi mô tả đầy đủ; các trường nhiều giá trị được gộp bằng dấu ·. Engine Runtime xác nhận engine thực tế đã chạy.</p>

        {parsedQuery.understanding_fallback_reason ? (
          <div role="status" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-4 text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span><span className="font-semibold">Parser fallback:</span> {parsedQuery.understanding_fallback_reason}</span>
          </div>
        ) : null}
      </div>
    </details>
  );
};

export const WorkflowTimeline: React.FC<{
  auditLog: Array<Record<string, unknown>>;
  understandingDurationMs?: number | null;
  pipelineDurationMs?: number | null;
}> = ({ auditLog, understandingDurationMs, pipelineDurationMs }) => {
  const milestones = auditLog.filter((entry, index) => {
    const state = String(entry.state ?? 'EVENT');
    return state in AUDIT_LABELS && !auditLog.slice(0, index).some((previous) => previous.state === entry.state);
  });

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="workflow-timeline-heading">
      <div className="border-b border-slate-100 px-4 py-3">
        <h3 id="workflow-timeline-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Clock3 className="h-4 w-4 text-slate-600" aria-hidden="true" /> Workflow Timeline
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-500">Chỉ hiển thị thời gian được workflow ghi nhận trực tiếp</p>
      </div>
      <div className="space-y-3 p-4">
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Query understanding</dt><dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-800">{formatDuration(understandingDurationMs)}</dd></div>
          <div className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Search pipeline</dt><dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-800">{formatDuration(pipelineDurationMs)}</dd></div>
        </dl>
        {milestones.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-1 gap-y-2" role="list" aria-label="Workflow milestones">
            {milestones.map((entry, index) => {
              const state = String(entry.state ?? 'EVENT');
              const isIssue = state === 'FAILED' || state === 'COMPLETED_WITH_ERRORS';
              return (
                <React.Fragment key={`${String(entry.timestamp ?? index)}-${state}`}>
                  {index > 0 ? <span className="text-slate-300" aria-hidden="true">→</span> : null}
                  <div role="listitem" className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 ${isIssue ? 'border-amber-200 bg-amber-50 text-amber-800' : state === 'COMPLETED' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-700'}`} title={String(entry.timestamp ?? '')}>
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isIssue ? 'bg-amber-500' : state === 'COMPLETED' ? 'bg-emerald-500' : 'bg-blue-500'}`} aria-hidden="true" />
                    <span className="text-[11px] font-medium">{AUDIT_LABELS[state] ?? state}</span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : <p className="text-[11px] text-slate-500">Chưa có workflow milestone.</p>}
        <p className="text-[10px] leading-4 text-slate-400">Các engine chạy song song; xem thời gian từng engine ở bảng bên dưới.</p>
      </div>
    </section>
  );
};

const EngineRuntimeTable: React.FC<{
  traces: EngineTraceInfo[];
  parsedQuery: ParsedQuery | null | undefined;
  queryUnderstandingLatencyMs?: number | null;
}> = ({ traces, parsedQuery, queryUnderstandingLatencyMs }) => {
  const sortedTraces = [...traces].sort((left, right) => {
    const orderDifference = (left.event_order ?? -1) - (right.event_order ?? -1);
    if (orderDifference) return orderDifference;
    const leftPriority = CHANNEL_PRIORITY[left.engine.toLowerCase()] ?? Number.MAX_SAFE_INTEGER;
    const rightPriority = CHANNEL_PRIORITY[right.engine.toLowerCase()] ?? Number.MAX_SAFE_INTEGER;
    return leftPriority - rightPriority;
  });

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="retrieval-plan-heading">
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="min-w-0">
          <h3 id="retrieval-plan-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Database className="h-4 w-4 text-blue-600" aria-hidden="true" /> Retrieval Plan &amp; Runtime</h3>
        </div>
      </div>
      <div className="space-y-3 p-4">
      {parsedQuery ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-[11px]">
            <caption className="sr-only">Engine runtime, status, database, hits và latency</caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500"><tr><th scope="col" className="px-3 py-2 font-medium">Channel</th><th scope="col" className="px-3 py-2 font-medium">Query used</th><th scope="col" className="px-3 py-2 font-medium">Status</th><th scope="col" className="px-3 py-2 text-right font-medium">Hits</th><th scope="col" className="px-3 py-2 text-right font-medium">Latency</th></tr></thead>
            <tbody>
              {(() => {
                const understandingMode = getUnderstandingMode(parsedQuery);
                const badge = getModeBadge(understandingMode);
                const fieldCount = buildPlanFields(parsedQuery).filter((field) => field.value).length;
                const hasWarning = understandingMode === 'error' || understandingMode === 'fallback';
                return <tr className={`border-b border-slate-100 ${hasWarning ? 'bg-amber-50/70' : ''}`}>
                  <td className="px-3 py-2.5"><span className="block font-mono font-semibold text-slate-800">Query Understanding</span><span className="block break-words font-mono text-[10px] text-slate-400">{parsedQuery.understanding_model ?? parsedQuery.understanding_source ?? '—'}</span></td>
                  <td className="px-3 py-2.5 align-top"><span className="block whitespace-normal break-words leading-4 text-slate-600">{parsedQuery.raw_query}</span></td>
                  <td className="px-3 py-2.5"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">{fieldCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{formatDuration(queryUnderstandingLatencyMs)}</td>
                </tr>;
              })()}
              {sortedTraces.map((trace) => {
                const badge = getModeBadge(trace.retrieval_mode, trace.embedding_mode);
                const hasWarning = trace.retrieval_mode === 'error' || trace.retrieval_mode === 'fallback';
                const queryUsed = trace.query_used || getEngineQuery(trace.engine, parsedQuery, trace.event_id);
                return <tr key={`${trace.event_id ?? 'full'}:${trace.engine}`} className={`border-b border-slate-100 last:border-0 ${hasWarning ? 'bg-amber-50/70' : ''}`}>
                  <td className="px-3 py-2.5"><span className="block font-mono font-semibold text-slate-800">{trace.event_id ? `${trace.event_id} · ` : ''}{getChannelName(trace.engine)}</span><span className="block break-words font-mono text-[10px] text-slate-400">{trace.database ?? '—'}</span></td>
                  <td className="px-3 py-2.5 align-top"><span className="block whitespace-normal break-words leading-4 text-slate-600">{queryUsed}</span></td>
                  <td className="px-3 py-2.5"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">{trace.result_count}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{formatDuration(trace.engine_latency_ms)}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      ) : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Chưa có telemetry engine.</div>}
      <ExecutionPlan parsedQuery={parsedQuery} />
      </div>
    </section>
  );
};

export const TraceDrawer: React.FC<TraceDrawerProps> = ({
  isOpen,
  onToggle,
  traceData,
  workflowStartedAt,
  workflowCompletedAt,
  pipelineDurationMs,
}) => {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const traces = traceData?.engine_traces ?? [];
  const healthyEngines = traces.filter((trace) => trace.retrieval_mode === 'live' || trace.retrieval_mode === 'empty_result').length;
  const totalHits = traces.reduce((total, trace) => total + trace.result_count, 0);
  const timerStartedAt = traceData?.created_at ?? workflowStartedAt;
  const timerCompletedAt = traceData?.search_completed_at ?? workflowCompletedAt;
  const isTimerRunning = Boolean(timerStartedAt) && !timerCompletedAt;
  const completedDurationMs = getTotalDuration(timerStartedAt, timerCompletedAt);
  const totalDurationMs = completedDurationMs ?? (timerStartedAt
    ? Math.max(0, nowMs - new Date(timerStartedAt).getTime())
    : null);
  const displayedPipelineDurationMs = traceData?.search_duration_ms ?? pipelineDurationMs;

  useEffect(() => {
    if (!isTimerRunning) return;
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(intervalId);
  }, [isTimerRunning]);

  const copySummary = () => {
    if (!traceData) return;
    void navigator.clipboard.writeText(JSON.stringify(traceData, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Debug và runtime">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <button type="button" onClick={onToggle} aria-expanded={isOpen} aria-controls="debug-console-content" className="flex min-w-0 items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Terminal className="h-4 w-4" aria-hidden="true" /></span>
          <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">Debug & Runtime</span><span className="block truncate text-[11px] text-slate-500">Retrieval plan & engine health</span></span>
          {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-[11px]" aria-live="polite">
          <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">Total: {formatDuration(totalDurationMs)}</span>
          <span className="rounded-full bg-blue-50 px-2 py-1 text-blue-700">Pipeline: {formatDuration(displayedPipelineDurationMs)}</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{healthyEngines}/{traces.length} engines</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{totalHits} hits</span>
        </div>
      </div>

      {isOpen ? (
        <div id="debug-console-content" className="space-y-5 border-t border-slate-200 bg-slate-50/60 p-4 text-xs text-slate-700">
          {traceData ? (
            <>
              <EngineRuntimeTable
                traces={traces}
                parsedQuery={traceData.parsed_query}
                queryUnderstandingLatencyMs={traceData.query_understanding_latency_ms}
              />
              <details className="rounded-xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/40"><span className="inline-flex items-center gap-2"><GitBranch className="h-4 w-4 text-slate-500" aria-hidden="true" /> Advanced Debug</span><Button type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); copySummary(); }} variant="ghost" size="sm" className="h-7 px-2 text-[11px]" title="Sao chép telemetry JSON">{copied ? <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" /> : <Copy className="mr-1 h-3.5 w-3.5" />}{copied ? 'Đã sao chép' : 'Copy JSON'}</Button></summary>
                <div className="space-y-3 border-t border-slate-100 p-4">
                  <dl className="grid gap-3 font-mono text-[11px] sm:grid-cols-3"><div><dt className="text-slate-400">query_id</dt><dd className="mt-1 break-all text-slate-700" translate="no">{traceData.query_id}</dd></div><div><dt className="text-slate-400">state</dt><dd className="mt-1 text-slate-700">{traceData.state}</dd></div><div><dt className="text-slate-400">version</dt><dd className="mt-1 text-slate-700">{traceData.version}</dd></div></dl>
                  <details className="rounded-lg bg-slate-950 p-3 text-slate-100"><summary className="cursor-pointer font-mono text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300">Raw telemetry JSON</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-4">{JSON.stringify(traceData, null, 2)}</pre></details>
                </div>
              </details>
            </>
          ) : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center"><FileJson className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" /><p className="mt-2 font-medium text-slate-600">Chưa có dữ liệu trace cho truy vấn này.</p><p className="mt-1 text-[11px] text-slate-400">Thực hiện một lượt tìm kiếm để thu thập telemetry.</p></div>}
        </div>
      ) : null}
    </section>
  );
};
