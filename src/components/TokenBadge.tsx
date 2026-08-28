import React, { useState, useRef, useEffect } from 'react';
import { Zap, Sparkles, Brain, Layers, HelpCircle } from 'lucide-react';
import { TokenUsageSummary } from '../api/types';
import { formatCostUSD, formatTokens } from '../utils/tokenFormat';

export interface TokenBadgeProps {
  tokenUsage?: TokenUsageSummary | null;
  compact?: boolean;
  showCost?: boolean;
  className?: string;
  onClick?: () => void;
}

export const TokenBadge: React.FC<TokenBadgeProps> = ({
  tokenUsage,
  compact = false,
  showCost = true,
  className = '',
  onClick,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!tokenUsage || tokenUsage.total_tokens <= 0) {
    return null;
  }

  const {
    total_tokens,
    input_tokens,
    output_tokens,
    reasoning_tokens,
    estimated_cost_usd,
    query_understanding,
    reranker,
    qa,
  } = tokenUsage;

  // output_tokens already includes reasoning_tokens, so the bar must be
  // split into input + reasoning + visible-output to sum to 100%.
  const visibleOutput = Math.max(0, output_tokens - reasoning_tokens);
  const inPercent = total_tokens > 0 ? Math.max(2, Math.round((input_tokens / total_tokens) * 100)) : 0;
  const reasPercent = total_tokens > 0 && reasoning_tokens > 0
    ? Math.max(2, Math.round((reasoning_tokens / total_tokens) * 100))
    : 0;
  const outVisiblePercent = total_tokens > 0 && visibleOutput > 0
    ? Math.max(2, Math.round((visibleOutput / total_tokens) * 100))
    : 0;

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={(e) => {
          if (onClick) {
            e.stopPropagation();
            onClick();
          } else {
            setIsOpen((prev) => !prev);
          }
        }}
        aria-label={`Số lượng token: ${formatTokens(total_tokens)} tokens (${formatCostUSD(estimated_cost_usd)})`}
        className={`inline-flex items-center gap-1.5 font-medium rounded-full border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
        <span>{formatTokens(total_tokens, compact)} tokens</span>
        {showCost && !compact && estimated_cost_usd > 0 && (
          <>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600 font-semibold">{formatCostUSD(estimated_cost_usd)}</span>
          </>
        )}
      </button>

      {/* Minimalist Popover Breakdown */}
      {isOpen && (
        <div
          role="tooltip"
          className="absolute right-0 sm:left-1/2 sm:-translate-x-1/2 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-slate-200 shadow-lg p-3 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
            <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-900">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Token Usage</span>
            </div>
            <span className="bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded-full text-[11px] border border-slate-200">
              {formatCostUSD(estimated_cost_usd)}
            </span>
          </div>

          {/* Mini Distribution Bar */}
          <div className="space-y-1 mb-2.5">
            <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
              <span>Input: {formatTokens(input_tokens)} ({inPercent}%)</span>
              <span>Output: {formatTokens(output_tokens)} ({reasPercent > 0 ? `${outVisiblePercent + reasPercent}%` : outVisiblePercent}%)</span>
              {reasPercent > 0 && (
                <span className="text-amber-600">incl. {formatTokens(reasoning_tokens)} reasoning</span>
              )}
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${inPercent}%` }}
                className="bg-blue-500 h-full"
                title={`Input: ${formatTokens(input_tokens)}`}
              />
              {reasPercent > 0 && (
                <div
                  style={{ width: `${reasPercent}%` }}
                  className="bg-amber-500 h-full"
                  title={`Reasoning: ${formatTokens(reasoning_tokens)}`}
                />
              )}
              <div
                style={{ width: `${outVisiblePercent}%` }}
                className="bg-emerald-500 h-full"
                title={`Output (visible): ${formatTokens(visibleOutput)}`}
              />
            </div>
          </div>

          {/* Stage Breakdown Items */}
          <div className="space-y-1.5 text-xs divide-y divide-slate-50">
            {/* Query Understanding */}
            {query_understanding ? (
              <div className="flex items-start justify-between pt-1 text-slate-700">
                <div className="flex items-start gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-[11px] text-slate-900 leading-tight">Query Understanding</div>
                    <div className="text-[10px] text-slate-400 font-mono leading-tight">
                      {query_understanding.model || 'gpt-5.6-luna'}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-900 text-[11px]">
                    {formatTokens(query_understanding.total_tokens)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatCostUSD(query_understanding.estimated_cost_usd)}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Reranker */}
            {reranker ? (
              <div className="flex items-start justify-between pt-1 text-slate-700">
                <div className="flex items-start gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-[11px] text-slate-900 leading-tight">Reranker</div>
                    <div className="text-[10px] text-slate-400 font-mono leading-tight">
                      {reranker.model || 'Azure Reranker'}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-900 text-[11px]">
                    {formatTokens(reranker.total_tokens)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatCostUSD(reranker.estimated_cost_usd)}
                  </div>
                </div>
              </div>
            ) : null}

            {/* QA Solver */}
            {qa ? (
              <div className="flex items-start justify-between pt-1 text-slate-700">
                <div className="flex items-start gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-[11px] text-slate-900 leading-tight">QA Solver</div>
                    <div className="text-[10px] text-slate-400 font-mono leading-tight">
                      {qa.model || 'gpt-5.6-luna'}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-900 text-[11px]">
                    {formatTokens(qa.total_tokens)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatCostUSD(qa.estimated_cost_usd)}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
