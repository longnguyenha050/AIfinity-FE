import React, { useEffect, useState } from 'react';
import { QueryTraceResponse, EngineTraceInfo } from '../../api/types';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { X, Clock, Terminal, Database, AlertCircle, Copy, Check, FileText } from 'lucide-react';

interface TraceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  traceData: QueryTraceResponse | null;
}

const getModeBadge = (mode: EngineTraceInfo['retrieval_mode'], embeddingMode?: string | null): {
  variant: 'emerald' | 'amber' | 'rose' | 'slate';
  label: string;
  tooltip?: string;
} => {
  if (embeddingMode === 'fake' || mode === 'fake') {
    return {
      variant: 'amber',
      label: 'fake embed',
      tooltip: 'Fake deterministic embedding - không dùng để đánh giá semantic relevance',
    };
  }
  switch (mode) {
    case 'live':
      return { variant: 'emerald', label: 'live', tooltip: 'Truy vấn dữ liệu thật thành công' };
    case 'fallback':
      return { variant: 'amber', label: 'fallback', tooltip: 'Fallback sang mock engine' };
    case 'error':
      return { variant: 'rose', label: 'error', tooltip: 'Lỗi truy vấn DB/Engine' };
    case 'empty_result':
      return { variant: 'slate', label: '0 hits', tooltip: 'DB không tìm thấy kết quả phù hợp' };
    case 'disabled':
      return { variant: 'slate', label: 'disabled', tooltip: 'Engine không được kích hoạt cho query này' };
    default:
      return { variant: 'slate', label: mode };
  }
};

const renderValues = (values: string[] | undefined | null) =>
  values && values.length > 0 ? values.join(' · ') : '—';

type AuditEntry = { state?: string; timestamp?: string; action?: string; version?: number };

const AUDIT_STATE_LABELS: Record<string, string> = {
  CREATED: 'Đã tạo query',
  QUERY_PARSED: 'Đã hiểu query',
  PENDING_QUERY_REVIEW: 'Chờ duyệt query',
  QUERY_APPROVED: 'Đã duyệt query',
  SEARCHING: 'Đang retrieve',
  FUSING: 'Đang fusion',
  RERANKING: 'Đang rerank',
  ANSWERING: 'Đang trả lời QA',
  COMPLETED: 'Hoàn tất',
  FAILED: 'Thất bại',
};

const auditActionLabel = (action?: string) => {
  const labels: Record<string, string> = {
    created: 'Khởi tạo trace', query_parsed: 'Query Understanding hoàn tất',
    pending_query_review: 'Chờ người dùng duyệt', auto_approved: 'Tự động duyệt',
    manually_approved: 'Duyệt thủ công', modified_parsed_query: 'Đã sửa query plan',
    ready_for_search: 'Bắt đầu retrieval', workflow_fusing: 'Fusion candidates',
    workflow_reranking: 'Rerank candidates', workflow_answering: 'Sinh câu trả lời',
    workflow_completed: 'Lưu kết quả',
  };
  if (!action) return '—';
  if (labels[action]) return labels[action];
  if (action.startsWith('understanding_failed:') || action.startsWith('execution_failed:') || action.startsWith('search_failed:')) {
    return `Lỗi: ${action.slice(action.indexOf(':') + 1).trim()}`;
  }
  return action.replace(/_/g, ' ');
};

const formatAuditTime = (timestamp?: string) => {
  if (!timestamp) return '—';
  const value = new Date(timestamp);
  return Number.isNaN(value.getTime()) ? timestamp : value.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const formatStepDuration = (previous?: AuditEntry, current?: AuditEntry) => {
  if (!previous?.timestamp || !current?.timestamp) return null;
  const elapsed = new Date(current.timestamp).getTime() - new Date(previous.timestamp).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) return null;
  return elapsed < 1000 ? `+${elapsed}ms` : `+${(elapsed / 1000).toFixed(1)}s`;
};

export const TraceDrawer: React.FC<TraceDrawerProps> = ({
  isOpen,
  onClose,
  traceData,
}) => {
  const [copiedQueryId, setCopiedQueryId] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'd' || e.key === 'D') {
        if (
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA'
        ) {
          e.preventDefault();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  const engineTraces = traceData?.engine_traces ?? [];

  const handleCopyQueryId = () => {
    if (!traceData?.query_id) return;
    navigator.clipboard.writeText(traceData.query_id);
    setCopiedQueryId(true);
    setTimeout(() => setCopiedQueryId(false), 2000);
  };

  const handleCopyDebugSummary = () => {
    if (!traceData) return;
    const summary = {
      query_id: traceData.query_id,
      state: traceData.state,
      mode: traceData.mode,
      version: traceData.version,
      raw_query: traceData.parsed_query?.raw_query,
      engine_traces: traceData.engine_traces,
    };
    navigator.clipboard.writeText(JSON.stringify(summary, null, 2));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-sm transition-opacity">
      <div className="w-full max-w-lg bg-white border-l border-slate-200 h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-slate-700" />
            <h3 className="font-semibold text-slate-900 text-sm">Debug Telemetry & Query Trace</h3>
          </div>
          <div className="flex items-center gap-1">
            {traceData && (
              <Button
                onClick={handleCopyDebugSummary}
                variant="ghost"
                size="sm"
                className="text-[11px] h-7 px-2"
                title="Sao chép toàn bộ telemetry JSON"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedSummary ? 'Đã sao chép' : 'Sao chép JSON'}</span>
              </Button>
            )}
            <Button onClick={onClose} variant="ghost" size="sm" className="h-7 w-7 p-0">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-5 overflow-y-auto space-y-5 text-xs text-slate-700">
          {traceData ? (
            <>
              {/* Query ID & Metadata Header Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 truncate">
                    <span className="text-slate-400">query_id:</span>
                    <span className="font-semibold text-slate-800 truncate">{traceData.query_id}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyQueryId}
                    className="shrink-0 inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-100"
                    title="Sao chép query ID"
                  >
                    {copiedQueryId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedQueryId ? 'Đã chép' : 'Copy'}</span>
                  </button>
                </div>

                {traceData.parsed_query?.raw_query && (
                  <div className="truncate text-slate-600">
                    <span className="text-slate-400">query:</span> "{traceData.parsed_query.raw_query}"
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 text-slate-600">
                  <div>
                    <span className="text-slate-400">state:</span>{' '}
                    <span className="font-semibold text-blue-600">{traceData.state}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">mode:</span> {traceData.mode}
                  </div>
                  <div>
                    <span className="text-slate-400">version:</span> {traceData.version}
                  </div>
                </div>
              </div>

              {/* Query Understanding output */}
              <div className="space-y-2" data-testid="query-understanding-trace">
                <h4 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-violet-600" /> Query Understanding
                </h4>
                {traceData.parsed_query ? (
                  <div className="bg-violet-50/50 border border-violet-100 rounded-lg p-3 space-y-2 font-mono text-[11px]">
                    <div className="grid grid-cols-3 gap-2">
                      <div><span className="text-slate-400">source:</span> <span className="font-semibold text-violet-700">{traceData.parsed_query.understanding_source ?? 'unknown'}</span></div>
                      <div><span className="text-slate-400">task:</span> <span className="font-semibold text-slate-800">{traceData.parsed_query.task_type}</span></div>
                      <div><span className="text-slate-400">latency:</span> <span className="font-semibold text-slate-800">{traceData.query_understanding_latency_ms != null ? `${traceData.query_understanding_latency_ms.toFixed(1)}ms` : '—'}</span></div>
                    </div>
                    <div><span className="text-slate-400">retrieval query:</span> {traceData.parsed_query.retrieval_query}</div>
                    <div><span className="text-slate-400">caption.caption:</span> {renderValues(traceData.parsed_query.caption_caption_queries)}</div>
                    <div><span className="text-slate-400">caption.scene:</span> {renderValues(traceData.parsed_query.caption_scene_queries)}</div>
                    <div><span className="text-slate-400">caption.actions:</span> {renderValues(traceData.parsed_query.caption_actions)}</div>
                    <div><span className="text-slate-400">caption.relations:</span> {renderValues(traceData.parsed_query.caption_relations)}</div>
                    <div><span className="text-slate-400">caption.unique_clues:</span> {renderValues(traceData.parsed_query.caption_unique_clues)}</div>
                    <div><span className="text-slate-400">ocr.ocr_concat:</span> {renderValues(traceData.parsed_query.ocr_queries)}</div>
                    <div><span className="text-slate-400">object.objects_list (en):</span> {renderValues(traceData.parsed_query.object_queries)}</div>
                    <div><span className="text-slate-400">strategy:</span> {Object.entries(traceData.parsed_query.search_strategy).filter(([, enabled]) => enabled).map(([name]) => name).join(' · ') || '—'}</div>
                    {traceData.parsed_query.understanding_fallback_reason && (
                      <div className="text-amber-700"><span className="text-slate-400">fallback:</span> {traceData.parsed_query.understanding_fallback_reason}</div>
                    )}
                  </div>
                ) : (
                  <div className="text-slate-400">Chưa hoàn thành Query Understanding.</div>
                )}
              </div>

              {/* Multi-Engine Retrieval Telemetry */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-blue-600" /> Multi-Engine Retrieval Telemetry
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {engineTraces.length} engines
                  </span>
                </div>

                {engineTraces.length > 0 ? (
                  <div className="space-y-2.5">
                    {engineTraces.map((trace) => {
                      const badgeInfo = getModeBadge(trace.retrieval_mode, trace.embedding_mode);
                      return (
                        <div
                          key={trace.engine}
                          className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 font-mono text-[11px]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold uppercase tracking-wider text-slate-800">
                              {trace.engine}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={badgeInfo.variant}
                                title={badgeInfo.tooltip}
                              >
                                {badgeInfo.label}
                              </Badge>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-slate-600">
                            <div>
                              <span className="text-slate-400">Độ trễ:</span>{' '}
                              <span className="font-semibold text-slate-800">{trace.engine_latency_ms.toFixed(1)}ms</span>
                            </div>
                            <div>
                              <span className="text-slate-400">Candidates:</span>{' '}
                              <span className="font-semibold text-slate-800">{trace.result_count}</span>
                            </div>
                          </div>

                          {trace.database && (
                            <div className="text-slate-500 truncate" title={trace.database}>
                              <span className="text-slate-400">Database:</span> {trace.database}
                            </div>
                          )}

                          {trace.query_used && (
                            <div className="text-slate-500 truncate" title={trace.query_used}>
                              <span className="text-slate-400">Query text:</span> "{trace.query_used}"
                            </div>
                          )}

                          {trace.query_mode && (
                            <div className="text-slate-500">
                              <span className="text-slate-400">Query mode:</span>{' '}
                              {trace.query_mode}
                              {trace.query_understanding_fallback ? ' (QU fallback)' : ''}
                            </div>
                          )}

                          {trace.query_understanding_fallback_reason && (
                            <div className="text-amber-700 text-[10px]">
                              QU: {trace.query_understanding_fallback_reason}
                            </div>
                          )}

                          {trace.fallback_reason && (
                            <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 flex items-start gap-1.5 text-[10px] leading-relaxed">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span>{trace.fallback_reason}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    Chưa có telemetry engine nào được ghi nhận cho request này.
                  </div>
                )}
              </div>

              {/* Query workflow timeline */}
              {traceData.audit_log && traceData.audit_log.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" /> Query workflow timeline
                  </h4>
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-0" data-testid="workflow-timeline">
                    {traceData.audit_log.map((rawEntry, idx) => {
                      const entry = rawEntry as AuditEntry;
                      const previous = idx > 0 ? traceData.audit_log[idx - 1] as AuditEntry : undefined;
                      const isFailed = entry.state === 'FAILED';
                      const isCompleted = entry.state === 'COMPLETED';
                      const duration = formatStepDuration(previous, entry);
                      return (
                        <div key={`${entry.timestamp ?? idx}-${entry.state ?? entry.action}`} className="relative flex gap-3 pb-3 last:pb-0">
                          {idx < traceData.audit_log.length - 1 && <span className="absolute left-[5px] top-3 h-[calc(100%-4px)] w-px bg-slate-200" />}
                          <span className={`relative z-10 mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-white ${isFailed ? 'bg-rose-500' : isCompleted ? 'bg-emerald-500' : 'bg-blue-500'}`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`font-semibold text-[11px] ${isFailed ? 'text-rose-700' : isCompleted ? 'text-emerald-700' : 'text-slate-800'}`}>
                                {AUDIT_STATE_LABELS[entry.state ?? ''] ?? entry.state ?? 'Workflow event'}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-slate-400">{formatAuditTime(entry.timestamp)}</span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500 break-words">{auditActionLabel(entry.action)}</div>
                            <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-400">
                              {entry.version != null && <span>v{entry.version}</span>}
                              {duration && <span>{duration}</span>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <FileText className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-medium text-slate-600">Chưa có dữ liệu trace cho truy vấn này.</p>
              <p className="text-[11px] text-slate-400">Hãy thực hiện một lượt tìm kiếm để thu thập telemetry.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between font-mono">
          <span>Phím tắt: <kbd className="bg-white border border-slate-300 px-1 py-0.5 rounded text-slate-700 font-semibold">D</kbd> để đóng</span>
          <span className="text-slate-400">AIC 2026 Telemetry</span>
        </div>
      </div>
    </div>
  );
};
