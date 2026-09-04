import React, { useRef, useState } from 'react';
import { Language, RerankMode, TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import { Search, RotateCcw, SlidersHorizontal, ChevronDown, ChevronUp, Image as ImageIcon, Check, Mic } from 'lucide-react';
import { ImageSearchInput } from './ImageSearchInput';
interface QueryBarProps {
  query: string;
  setQuery: (q: string) => void;
  taskType: TaskType;
  setTaskType: (t: TaskType) => void;
  language?: Language;
  setLanguage?: (language: Language) => void;
  unavailableLanguages?: Language[];
  rerankMode?: RerankMode;
  setRerankMode?: (mode: RerankMode) => void;
  mode?: 'auto' | 'review';
  setMode?: (m: 'auto' | 'review') => void;
  onSearch: () => void;
  searchMode?: 'text' | 'image' | 'asr';
  setSearchMode?: (mode: 'text' | 'image' | 'asr') => void;
  onImageSearch?: (file: File) => void;
  onAsrSearch?: () => void;
  isLoading: boolean;
  currentState: string;
  onReset: () => void;
  topKSettings?: TopKSettings;
  setTopKSettings?: (settings: TopKSettings) => void;
}

export interface TopKSettings {
  visualTopK: number;
  captionTopK: number;
  ocrTopK: number;
  objectTopK: number;
  asrTopK: number;
  fusionTopK: number;
  rerankTopK: number;
  vlmRerankTopK: number;
  qaTopK: number;
}

const DEFAULT_TOP_K: TopKSettings = {
  visualTopK: 100,
  captionTopK: 100,
  ocrTopK: 100,
  objectTopK: 100,
  asrTopK: 100,
  fusionTopK: 100,
  rerankTopK: 100,
  vlmRerankTopK: 100,
  qaTopK: 3,
};

const TOP_K_FIELDS: Array<{ key: keyof TopKSettings; label: string; max: number }> = [
  { key: 'visualTopK', label: 'Qdrant Visual', max: 500 },
  { key: 'captionTopK', label: 'Caption (ES + Qdrant)', max: 500 },
  { key: 'ocrTopK', label: 'Elasticsearch OCR', max: 500 },
  { key: 'objectTopK', label: 'Elasticsearch Object', max: 500 },
  { key: 'asrTopK', label: 'Elasticsearch ASR', max: 500 },
  { key: 'fusionTopK', label: 'Fusion', max: 200 },
  { key: 'rerankTopK', label: 'LLM Rerank', max: 100 },
  { key: 'vlmRerankTopK', label: 'VLM Rerank', max: 100 },
  { key: 'qaTopK', label: 'QA Evidence', max: 20 },
];

export const QueryBar: React.FC<QueryBarProps> = ({
  query,
  setQuery,
  taskType,
  setTaskType,
  language = 'vi',
  setLanguage,
  unavailableLanguages = [],
  rerankMode = 'off',
  setRerankMode,
  mode = 'auto',
  setMode,
  searchMode = 'text',
  setSearchMode,
  onImageSearch,
  onAsrSearch,
  onSearch,
  isLoading,
  currentState,
  onReset,
  topKSettings = DEFAULT_TOP_K,
  setTopKSettings,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const steps = [
    { label: 'Parsed', active: ['CREATED', 'QUERY_PARSED', 'PENDING_QUERY_REVIEW'], done: ['QUERY_APPROVED', 'ENHANCED', 'PENDING_ENHANCEMENT_REVIEW', 'SEARCHING', 'FUSING', 'RERANKING', 'ANSWERING', 'COMPLETED', 'COMPLETED_WITH_ERRORS'] },
    { label: 'Retrieved', active: ['SEARCHING'], done: ['FUSING', 'RERANKING', 'ANSWERING', 'COMPLETED', 'COMPLETED_WITH_ERRORS'] },
    { label: 'Reranked', active: ['RERANKING', 'ANSWERING'], done: ['COMPLETED', 'COMPLETED_WITH_ERRORS'] },
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (query.trim() && !isLoading) {
        if (searchMode === 'asr') onAsrSearch?.();
        else onSearch();
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-subtle space-y-3">
      {/* Mode Switcher: Text Search vs Image Search */}
      <div className="flex items-center gap-1 border-b border-slate-100 pb-2.5">
        <button
          type="button"
          onClick={() => setSearchMode?.('text')}
          aria-pressed={searchMode === 'text'}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
            searchMode === 'text'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Tìm bằng văn bản</span>
        </button>
        <button
          type="button"
          onClick={() => setSearchMode?.('image')}
          aria-pressed={searchMode === 'image'}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
            searchMode === 'image'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Tìm bằng hình ảnh</span>
        </button>
        <button
          type="button"
          onClick={() => setSearchMode?.('asr')}
          aria-pressed={searchMode === 'asr'}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
            searchMode === 'asr'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Tìm bằng lời thoại (ASR)</span>
        </button>
      </div>

      {searchMode === 'image' ? (
        /* Image Search Drop Zone / Preview */
        <ImageSearchInput
          onSearch={(file) => onImageSearch?.(file)}
          isLoading={isLoading}
          onClear={onReset}
        />
      ) : (
        /* Search Input Box */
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
            placeholder={searchMode === 'asr'
              ? 'Nhập câu thoại hoặc từ khóa đã được nói trong video...'
              : language === 'en'
                ? "Enter an English video search query... (Press '/' to focus)"
                : "Nhập câu truy vấn tìm kiếm video AIC 2026... (Ấn '/' để nhắm vào ô này)"}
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
              onClick={searchMode === 'asr' ? onAsrSearch : onSearch}
              isLoading={isLoading}
              disabled={!query.trim()}
              className="h-8 shadow-xs"
            >
              {searchMode === 'asr' ? <Mic className="w-3.5 h-3.5 mr-1" /> : <Search className="w-3.5 h-3.5 mr-1" />}
              {searchMode === 'asr' ? 'Tìm lời thoại' : 'Tìm kiếm'}
            </Button>
          </div>
        </div>
      )}
      {/* Control Bar: Task, Mode, Advanced & Compact Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 border-t border-slate-100">
        {/* Left Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200" aria-label="Dataset language">
            <span className="text-[11px] font-medium text-slate-500 px-2">Dataset:</span>
            {(['vi', 'en'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setLanguage?.(value)}
                disabled={unavailableLanguages.includes(value)}
                aria-pressed={language === value}
                title={unavailableLanguages.includes(value) ? `${value.toUpperCase()} dataset is unavailable` : undefined}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  unavailableLanguages.includes(value)
                    ? 'cursor-not-allowed text-slate-300'
                    : language === value
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Task Type Selector (Text search only) */}
          {searchMode === 'text' && (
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
          )}

          {/* Per-query reranker selector (Text search only) */}
          {searchMode === 'text' && (
            <label className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1">
              <span className="text-[11px] font-medium text-slate-500">Reranker:</span>
              <select
                aria-label="Chọn chế độ reranker"
                value={rerankMode}
                onChange={(event) => setRerankMode?.(event.target.value as RerankMode)}
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
              >
                <option value="text">LLM</option>
                <option value="vlm">VLM</option>
                <option value="hybrid">Hybrid</option>
                <option value="off">RRF only</option>
              </select>
            </label>
          )}

          {searchMode === 'text' && setMode && (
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
