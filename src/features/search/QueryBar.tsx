import React, { useEffect, useRef, useState } from 'react';
import { TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import { Search, RotateCcw, Check, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';

interface QueryBarProps {
  query: string;
  setQuery: (q: string) => void;
  taskType: TaskType;
  setTaskType: (t: TaskType) => void;
  mode?: 'auto' | 'review';
  setMode?: (m: 'auto' | 'review') => void;
  onSearch: () => void;
  isLoading: boolean;
  currentState: string;
  workflowStartedAt?: string | null;
  workflowCompletedAt?: string | null;
  retrievalDurationMs?: number | null;
  onReset: () => void;
  topKSettings?: TopKSettings;
  setTopKSettings?: (settings: TopKSettings) => void;
}

export interface TopKSettings {
  visualTopK: number;
  captionTopK: number;
  ocrTopK: number;
  objectTopK: number;
  fusionTopK: number;
  rerankTopK: number;
  qaTopK: number;
}

const DEFAULT_TOP_K: TopKSettings = {
  visualTopK: 50,
  captionTopK: 50,
  ocrTopK: 50,
  objectTopK: 50,
  fusionTopK: 50,
  rerankTopK: 20,
  qaTopK: 3,
};

const TOP_K_FIELDS: Array<{ key: keyof TopKSettings; label: string; max: number }> = [
  { key: 'visualTopK', label: 'Qdrant Visual', max: 500 },
  { key: 'captionTopK', label: 'Caption (ES + Qdrant)', max: 500 },
  { key: 'ocrTopK', label: 'Elasticsearch OCR', max: 500 },
  { key: 'objectTopK', label: 'Elasticsearch Object', max: 500 },
  { key: 'fusionTopK', label: 'Fusion', max: 200 },
  { key: 'rerankTopK', label: 'LLM Rerank', max: 100 },
  { key: 'qaTopK', label: 'QA Evidence', max: 20 },
];

export const QueryBar: React.FC<QueryBarProps> = ({
  query,
  setQuery,
  taskType,
  setTaskType,
  mode = 'auto',
  setMode,
  onSearch,
  isLoading,
  currentState,
  workflowStartedAt,
  workflowCompletedAt,
  retrievalDurationMs,
  onReset,
  topKSettings = DEFAULT_TOP_K,
  setTopKSettings,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isWorkflowRunning = Boolean(workflowStartedAt) && workflowCompletedAt == null;

  useEffect(() => {
    if (!isWorkflowRunning) return;
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(intervalId);
  }, [isWorkflowRunning]);

  const elapsedWorkflowMs = workflowStartedAt ? Math.max(
    0,
    (workflowCompletedAt ? new Date(workflowCompletedAt).getTime() : nowMs)
      - new Date(workflowStartedAt).getTime(),
  ) : null;
  const workflowTimerLabel = elapsedWorkflowMs == null
    ? null
    : elapsedWorkflowMs < 1000
      ? `${Math.round(elapsedWorkflowMs)}ms`
      : `${(elapsedWorkflowMs / 1000).toFixed(1)}s`;
  const retrievalTimerLabel = retrievalDurationMs == null
    ? null
    : retrievalDurationMs < 1000
      ? `${Math.round(retrievalDurationMs)}ms`
      : `${(retrievalDurationMs / 1000).toFixed(1)}s`;

  const steps = [
    { label: 'Parsed', active: ['CREATED', 'QUERY_PARSED', 'PENDING_QUERY_REVIEW'], done: ['QUERY_APPROVED', 'SEARCHING', 'FUSING', 'RERANKING', 'ANSWERING', 'COMPLETED', 'COMPLETED_WITH_ERRORS'] },
    { label: 'Retrieved', active: ['SEARCHING'], done: ['FUSING', 'RERANKING', 'ANSWERING', 'COMPLETED', 'COMPLETED_WITH_ERRORS'] },
    { label: 'Reranked', active: ['RERANKING', 'ANSWERING'], done: ['COMPLETED', 'COMPLETED_WITH_ERRORS'] },
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (query.trim() && !isLoading) {
        onSearch();
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-subtle space-y-3">
      {/* Search Input Box */}
      <div className="relative flex items-center">
        <label htmlFor="main-search-query" className="sr-only">Câu truy vấn video</label>
        <div className="absolute left-3.5 top-3.5 text-slate-400">
          <Search className="w-4 h-4" />
        </div>
        <textarea
          id="main-search-query"
          name="search-query"
          autoComplete="off"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu truy vấn tìm kiếm video AIC 2026... (Ấn '/' để nhắm vào ô này)"
          rows={2}
          className="w-full pl-10 pr-24 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 resize-none transition-[background-color,border-color,box-shadow]"
        />
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={onReset}
            title="Reset quy trình"
            className="h-8 px-2 text-slate-500 hover:text-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={onSearch}
            isLoading={isLoading}
            disabled={!query.trim()}
            className="h-8 shadow-xs"
          >
            <Search className="w-3.5 h-3.5 mr-1" /> Tìm kiếm
          </Button>
        </div>
      </div>

      {/* Control Bar: Task, Mode, Advanced & Compact Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 border-t border-slate-100">
        {/* Left Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Task Type Selector */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded-md border border-slate-200">
            <span className="text-[11px] font-medium text-slate-500 px-2">Task:</span>
            {(['KIS', 'QA', 'TRAKE'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTaskType(t)}
                aria-pressed={taskType === t}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  taskType === t
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {setMode && (
            <div
              className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5"
              aria-label="Chế độ thực thi"
            >
              <span className="px-2 text-[11px] font-medium text-slate-500">Workflow:</span>
              {(['auto', 'review'] as const).map((workflowMode) => (
                <button
                  key={workflowMode}
                  type="button"
                  onClick={() => setMode(workflowMode)}
                  aria-pressed={mode === workflowMode}
                  title={workflowMode === 'auto'
                    ? 'Tự động chạy ngay sau khi hiểu truy vấn'
                    : 'Dừng ở Query Plan để xem, chỉnh sửa và duyệt trước khi tìm kiếm'}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    mode === workflowMode
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                  }`}
                >
                  {workflowMode === 'auto' ? 'AUTO' : 'REVIEW'}
                </button>
              ))}
            </div>
          )}

          {/* Advanced Top-K Toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
              showAdvanced
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Advanced Top-K</span>
            {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {/* Compact Step Indicator */}
        <div className="flex items-center gap-2">
          {workflowTimerLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                isWorkflowRunning
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
              title="End-to-end time from workflow creation to completion"
              data-testid="search-timer"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isWorkflowRunning ? 'bg-blue-600 animate-pulse' : 'bg-emerald-600'}`} />
              Total: {workflowTimerLabel}
            </span>
          )}
          {retrievalTimerLabel && (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600"
              title="Time after Query Understanding enters retrieval"
            >
              Pipeline: {retrievalTimerLabel}
            </span>
          )}
          {steps.map((step, idx) => {
            const isDone = step.done.includes(currentState);
            const isActive = step.active.includes(currentState);

            return (
              <React.Fragment key={step.label}>
                <div
                  className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    isDone
                      ? 'bg-emerald-50 text-emerald-700 font-semibold'
                      : isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold ring-1 ring-blue-200'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone && <Check className="w-3 h-3 text-emerald-600" />}
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />}
                  <span>{step.label}</span>
                </div>
                {idx < steps.length - 1 && <span className="text-slate-300 text-[10px]">›</span>}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Advanced Top-K Settings Collapsible Panel */}
      {showAdvanced && (
        <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 pt-2 text-xs sm:grid-cols-4">
          {TOP_K_FIELDS.map((field) => (
            <div key={field.key}>
              <label htmlFor={`top-k-${field.key}`} className="mb-1 block font-medium text-slate-500">{field.label} Top-K:</label>
              <input
                id={`top-k-${field.key}`}
                name={field.key}
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={1}
                max={field.max}
                value={topKSettings[field.key]}
                onChange={(event) => {
                  const value = Number.parseInt(event.target.value, 10);
                  setTopKSettings?.({
                    ...topKSettings,
                    [field.key]: Number.isFinite(value) ? Math.min(field.max, Math.max(1, value)) : 1,
                  });
                }}
                className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
