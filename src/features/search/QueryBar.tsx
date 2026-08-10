import React, { useState, useRef } from 'react';
import { TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import { Search, RotateCcw, Check, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';

interface QueryBarProps {
  query: string;
  setQuery: (q: string) => void;
  taskType: TaskType | 'auto';
  setTaskType: (t: TaskType | 'auto') => void;
  mode: 'auto' | 'review';
  setMode: (m: 'auto' | 'review') => void;
  onSearch: () => void;
  isLoading: boolean;
  currentState: string;
  onReset: () => void;
  topKSettings?: {
    visualTopK: number;
    fusionTopK: number;
    rerankTopK: number;
    qaTopK: number;
  };
  setTopKSettings?: (settings: {
    visualTopK: number;
    fusionTopK: number;
    rerankTopK: number;
    qaTopK: number;
  }) => void;
}

export const QueryBar: React.FC<QueryBarProps> = ({
  query,
  setQuery,
  taskType,
  setTaskType,
  mode,
  setMode,
  onSearch,
  isLoading,
  currentState,
  onReset,
  topKSettings = { visualTopK: 100, fusionTopK: 50, rerankTopK: 10, qaTopK: 3 },
  setTopKSettings,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const steps = [
    { key: 'QUERY_PARSED', label: 'Parsed' },
    { key: 'ENHANCED', label: 'Enhanced' },
    { key: 'SEARCHING', label: 'Retrieved' },
    { key: 'COMPLETED', label: 'Reranked' },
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
        <div className="absolute left-3.5 top-3.5 text-slate-400">
          <Search className="w-4 h-4" />
        </div>
        <textarea
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu truy vấn tìm kiếm video AIC 2026... (Ấn '/' để nhắm vào ô này)"
          rows={2}
          className="w-full pl-10 pr-24 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none resize-none transition-all"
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
            {(['auto', 'KIS', 'QA', 'TRAKE'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTaskType(t)}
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

          {/* Mode Selector */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded-md border border-slate-200">
            <span className="text-[11px] font-medium text-slate-500 px-2">Workflow:</span>
            {(['auto', 'review'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded text-xs font-semibold uppercase tracking-wider transition-colors ${
                  mode === m
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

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
            const isDone =
              currentState === step.key ||
              (step.key === 'QUERY_PARSED' &&
                ['ENHANCED', 'SEARCHING', 'COMPLETED'].includes(currentState)) ||
              (step.key === 'ENHANCED' && ['SEARCHING', 'COMPLETED'].includes(currentState)) ||
              (step.key === 'SEARCHING' && currentState === 'COMPLETED');

            return (
              <React.Fragment key={step.key}>
                <div
                  className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    isDone
                      ? 'bg-emerald-50 text-emerald-700 font-semibold'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone && <Check className="w-3 h-3 text-emerald-600" />}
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
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
          <div>
            <label className="text-slate-500 block mb-1 font-medium">Visual Top-K:</label>
            <input
              type="number"
              value={topKSettings.visualTopK}
              onChange={(e) =>
                setTopKSettings?.({
                  ...topKSettings,
                  visualTopK: parseInt(e.target.value, 10) || 100,
                })
              }
              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-slate-900 font-mono text-xs focus:border-blue-600 outline-none"
            />
          </div>
          <div>
            <label className="text-slate-500 block mb-1 font-medium">Fusion Top-K:</label>
            <input
              type="number"
              value={topKSettings.fusionTopK}
              onChange={(e) =>
                setTopKSettings?.({
                  ...topKSettings,
                  fusionTopK: parseInt(e.target.value, 10) || 50,
                })
              }
              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-slate-900 font-mono text-xs focus:border-blue-600 outline-none"
            />
          </div>
          <div>
            <label className="text-slate-500 block mb-1 font-medium">Rerank Top-K:</label>
            <input
              type="number"
              value={topKSettings.rerankTopK}
              onChange={(e) =>
                setTopKSettings?.({
                  ...topKSettings,
                  rerankTopK: parseInt(e.target.value, 10) || 10,
                })
              }
              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-slate-900 font-mono text-xs focus:border-blue-600 outline-none"
            />
          </div>
          <div>
            <label className="text-slate-500 block mb-1 font-medium">QA Top-K:</label>
            <input
              type="number"
              value={topKSettings.qaTopK}
              onChange={(e) =>
                setTopKSettings?.({
                  ...topKSettings,
                  qaTopK: parseInt(e.target.value, 10) || 3,
                })
              }
              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-slate-900 font-mono text-xs focus:border-blue-600 outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};
