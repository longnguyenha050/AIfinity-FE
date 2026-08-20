import React, { useState } from 'react';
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
import { EngineTraceInfo, ParsedQuery, QueryTraceResponse } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';

interface TraceDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  traceData: QueryTraceResponse | null;
}

type StatusTone = 'success' | 'warning' | 'error' | 'neutral';

interface PlanField {
  label: string;
  value: string;
}

const formatDuration = (value?: number | null) => {
  if (value == null) return '—';
  return value < 1000 ? `${value.toFixed(0)}ms` : `${(value / 1000).toFixed(1)}s`;
};

const getModeBadge = (mode: EngineTraceInfo['retrieval_mode'], embeddingMode?: string | null) => {
  if (embeddingMode === 'fake' || mode === 'fake') return { variant: 'amber' as const, label: 'fake embed' };
  if (mode === 'live') return { variant: 'emerald' as const, label: 'live' };
  if (mode === 'fallback') return { variant: 'amber' as const, label: 'fallback' };
  if (mode === 'error') return { variant: 'rose' as const, label: 'error' };
  if (mode === 'empty_result') return { variant: 'slate' as const, label: '0 hits' };
  return { variant: 'slate' as const, label: mode };
};

const getOperationalStatus = (traceData: QueryTraceResponse | null, traces: EngineTraceInfo[]) => {
  if (!traceData) return { label: 'Chưa có telemetry', tone: 'neutral' as StatusTone };
  if (traceData.state === 'FAILED' || traces.some((trace) => trace.retrieval_mode === 'error')) {
    return { label: 'Cần xử lý', tone: 'error' as StatusTone };
  }
  if (traceData.state === 'COMPLETED_WITH_ERRORS' || traces.some((trace) => trace.retrieval_mode === 'fallback')) {
    return { label: 'Có cảnh báo', tone: 'warning' as StatusTone };
  }
  if (traceData.state === 'COMPLETED') return { label: 'Hoàn tất', tone: 'success' as StatusTone };
  return { label: 'Đang chạy', tone: 'neutral' as StatusTone };
};

const getStatusClass = (tone: StatusTone) => ({
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  error: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-blue-50 text-blue-700 ring-blue-200',
}[tone]);

const joinValues = (values?: string[] | null, separator = ' · ') => values?.filter(Boolean).join(separator) ?? '';

const buildPlanFields = (parsedQuery: ParsedQuery): PlanField[] => [
  {
    label: 'vector: siglip2',
    value: parsedQuery.retrieval_query,
  },
  {
    label: 'vector: caption',
    value: parsedQuery.retrieval_query,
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

const AUDIT_LABELS: Record<string, string> = {
  CREATED: 'Khởi tạo', QUERY_PARSED: 'Đã phân tích', PENDING_QUERY_REVIEW: 'Chờ duyệt',
  QUERY_APPROVED: 'Đã duyệt', SEARCHING: 'Retrieval', FUSING: 'Fusion',
  RERANKING: 'Rerank', ANSWERING: 'Trả lời QA', COMPLETED: 'Hoàn tất',
  COMPLETED_WITH_ERRORS: 'Hoàn tất có lỗi', FAILED: 'Thất bại',
};

const ExecutionPlan: React.FC<{ parsedQuery: ParsedQuery | null | undefined }> = ({ parsedQuery }) => {
  if (!parsedQuery) {
    return <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Chưa có Execution Plan.</section>;
  }

  const fields = buildPlanFields(parsedQuery).filter((field) => field.value);

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="execution-plan-heading">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h3 id="execution-plan-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ListTree className="h-4 w-4 text-violet-600" aria-hidden="true" /> Execution Plan
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">{fields.length} trường có giá trị</p>
        </div>
        <Badge variant={parsedQuery.understanding_source === 'llm' ? 'emerald' : 'amber'}>
          {parsedQuery.understanding_source ?? 'unknown'}
        </Badge>
      </div>

      <div className="space-y-3 p-4">
        <dl className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 text-[11px]">
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 bg-slate-50 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-medium text-slate-500">raw_query</dt>
            <dd className="line-clamp-2 break-words font-medium leading-4 text-slate-800" title={parsedQuery.raw_query}>{parsedQuery.raw_query}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-medium text-slate-500">task_type</dt>
            <dd className="font-mono text-slate-700">{parsedQuery.task_type}</dd>
          </div>
          {fields.map((field) => (
            <div key={field.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt className="font-medium text-slate-500">{field.label}</dt>
              <dd className="line-clamp-2 break-words font-mono leading-4 text-slate-700" title={field.value}>{field.value}</dd>
            </div>
          ))}
        </dl>

        <p className="text-[10px] leading-4 text-slate-400">caption.caption là một chuỗi mô tả đầy đủ; các trường nhiều giá trị được gộp bằng dấu ·. Engine Runtime xác nhận engine thực tế đã chạy.</p>

        {parsedQuery.understanding_fallback_reason ? (
          <div role="status" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-4 text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span><span className="font-semibold">Parser fallback:</span> {parsedQuery.understanding_fallback_reason}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
};

const WorkflowTimeline: React.FC<{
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

const EngineRuntimeTable: React.FC<{ traces: EngineTraceInfo[] }> = ({ traces }) => {
  const sortedTraces = [...traces].sort((left, right) => {
    const leftIssue = left.retrieval_mode === 'error' || left.retrieval_mode === 'fallback';
    const rightIssue = right.retrieval_mode === 'error' || right.retrieval_mode === 'fallback';
    return Number(rightIssue) - Number(leftIssue);
  });

  return (
    <section aria-labelledby="engine-runtime-heading">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="engine-runtime-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Database className="h-4 w-4 text-blue-600" aria-hidden="true" /> Engine Runtime</h3>
        <span className="font-mono text-[11px] tabular-nums text-slate-500">{traces.length} engines</span>
      </div>
      {sortedTraces.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[620px] text-left text-[11px]">
            <caption className="sr-only">Engine runtime, status, database, hits và latency</caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500"><tr><th scope="col" className="px-3 py-2 font-medium">Engine</th><th scope="col" className="px-3 py-2 font-medium">Status</th><th scope="col" className="px-3 py-2 text-right font-medium">Hits</th><th scope="col" className="px-3 py-2 text-right font-medium">Latency</th><th scope="col" className="px-3 py-2 font-medium">Database / warning</th></tr></thead>
            <tbody>
              {sortedTraces.map((trace) => {
                const badge = getModeBadge(trace.retrieval_mode, trace.embedding_mode);
                const hasWarning = trace.retrieval_mode === 'error' || trace.retrieval_mode === 'fallback';
                return <tr key={trace.engine} className={`border-b border-slate-100 last:border-0 ${hasWarning ? 'bg-amber-50/70' : ''}`}>
                  <td className="px-3 py-2.5 font-mono font-semibold uppercase text-slate-800" translate="no">{trace.engine}</td>
                  <td className="px-3 py-2.5"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">{trace.result_count}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{formatDuration(trace.engine_latency_ms)}</td>
                  <td className="max-w-72 px-3 py-2.5 text-slate-500"><span className="block truncate" title={trace.fallback_reason ?? trace.database ?? undefined}>{trace.fallback_reason ? <span className="inline-flex items-center gap-1 text-amber-800"><AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />{trace.fallback_reason}</span> : trace.database ?? '—'}</span></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      ) : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Chưa có telemetry engine.</div>}
    </section>
  );
};

export const TraceDrawer: React.FC<TraceDrawerProps> = ({ isOpen, onToggle, traceData }) => {
  const [copied, setCopied] = useState(false);
  const traces = traceData?.engine_traces ?? [];
  const status = getOperationalStatus(traceData, traces);
  const healthyEngines = traces.filter((trace) => trace.retrieval_mode === 'live' || trace.retrieval_mode === 'empty_result').length;
  const totalHits = traces.reduce((total, trace) => total + trace.result_count, 0);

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
          <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">Debug & Runtime</span><span className="block truncate text-[11px] text-slate-500">Execution plan, workflow & engine health</span></span>
          {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-[11px]" aria-live="polite">
          <span className={`rounded-full px-2 py-1 ring-1 ${getStatusClass(status.tone)}`}>{status.label}</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">Task {traceData?.parsed_query?.task_type ?? '—'}</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{healthyEngines}/{traces.length} engines</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{totalHits} hits</span>
          <span className="rounded-full bg-blue-50 px-2 py-1 text-blue-700">{formatDuration(traceData?.search_duration_ms)}</span>
          {traceData ? <Button type="button" onClick={copySummary} variant="ghost" size="sm" className="h-7 px-2 text-[11px]" title="Sao chép telemetry JSON">{copied ? <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" /> : <Copy className="mr-1 h-3.5 w-3.5" />}{copied ? 'Đã sao chép' : 'Copy JSON'}</Button> : null}
        </div>
      </div>

      {isOpen ? (
        <div id="debug-console-content" className="space-y-5 border-t border-slate-200 bg-slate-50/60 p-4 text-xs text-slate-700">
          {traceData ? (
            <>
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)]">
                <ExecutionPlan parsedQuery={traceData.parsed_query} />
                <WorkflowTimeline
                  auditLog={traceData.audit_log}
                  understandingDurationMs={traceData.query_understanding_latency_ms}
                  pipelineDurationMs={traceData.search_duration_ms}
                />
              </div>
              <EngineRuntimeTable traces={traces} />
              <details className="rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/40"><span className="inline-flex items-center gap-2"><GitBranch className="h-4 w-4 text-slate-500" aria-hidden="true" /> Advanced Debug</span></summary>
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
