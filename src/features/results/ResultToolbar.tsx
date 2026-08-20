import React from 'react';
import { ArrowUpDown, Grid, LayoutGrid } from 'lucide-react';

export interface ResultToolbarProps {
  totalResults: number;
  sortBy: 'final_score' | 'fused_score' | 'llm_score' | 'rank';
  setSortBy: (sort: 'final_score' | 'fused_score' | 'llm_score' | 'rank') => void;
  selectedEngineFilter?: string;
  selectedEngine?: string;
  setSelectedEngineFilter?: (engine: string) => void;
  setSelectedEngine?: (engine: string) => void;
  hideDuplicates: boolean;
  setHideDuplicates: (hide: boolean) => void;
  density?: 'comfortable' | 'compact';
  setDensity?: (d: 'comfortable' | 'compact') => void;
}

export const ResultToolbar: React.FC<ResultToolbarProps> = ({
  totalResults,
  sortBy,
  setSortBy,
  selectedEngineFilter = 'all',
  selectedEngine = 'all',
  setSelectedEngineFilter,
  setSelectedEngine,
  hideDuplicates,
  setHideDuplicates,
  density = 'comfortable',
  setDensity,
}) => {
  const currentEngine = selectedEngine !== 'all' ? selectedEngine : selectedEngineFilter;
  const handleEngineChange = (val: string) => {
    if (setSelectedEngine) setSelectedEngine(val);
    if (setSelectedEngineFilter) setSelectedEngineFilter(val);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 shadow-subtle flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-slate-900 text-sm">Results</h2>
        <span className="bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded-full border border-slate-200">
          {totalResults}
        </span>
      </div>

      <div className="flex items-center gap-4 flex-wrap text-slate-600">
        {/* Sort selector */}
        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <label htmlFor="result-sort" className="font-medium text-slate-500">Sort by:</label>
          <select
            id="result-sort"
            name="result-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 text-slate-900 rounded px-2 py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
          >
            <option value="final_score">Final ranking</option>
            <option value="llm_score">LLM score</option>
            <option value="fused_score">RRF fusion (raw)</option>
            <option value="rank">Backend rank</option>
          </select>
        </div>

        {/* Source Engine filter */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="engine-filter" className="font-medium text-slate-500">Engine:</label>
          <select
            id="engine-filter"
            name="engine-filter"
            value={currentEngine}
            onChange={(e) => handleEngineChange(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-900 rounded px-2 py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 capitalize"
          >
            <option value="all">All Engines</option>
            <option value="visual">Visual</option>
            <option value="caption">Caption</option>
            <option value="ocr">OCR</option>
            <option value="object">Object</option>
          </select>
        </div>

        {/* Hide Near Duplicates Checkbox */}
        <label className="flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hideDuplicates}
            onChange={(e) => setHideDuplicates(e.target.checked)}
            className="rounded text-blue-600 focus:ring-blue-500"
          />
          <span>Hide Near Duplicates</span>
        </label>

        {/* Density View Toggle */}
        {setDensity && (
          <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
            <button
              onClick={() => setDensity('comfortable')}
              className={`p-1 rounded ${density === 'comfortable' ? 'bg-white shadow-xs text-blue-600' : 'text-slate-500'}`}
              title="Comfortable (4 cols)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setDensity('compact')}
              className={`p-1 rounded ${density === 'compact' ? 'bg-white shadow-xs text-blue-600' : 'text-slate-500'}`}
              title="Compact (5-6 cols)"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
