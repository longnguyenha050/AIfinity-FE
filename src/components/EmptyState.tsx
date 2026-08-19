import React from 'react';
import { Search, LucideIcon } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  suggestions?: string[];
  onSelectSuggestion?: (query: string) => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Search,
  title,
  description,
  actionLabel,
  onAction,
  suggestions = [],
  onSelectSuggestion,
}) => {
  return (
    <div className="py-12 px-6 flex flex-col items-center justify-center text-center bg-white border border-slate-200 border-dashed rounded-xl my-4">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900 mb-1">{title}</h3>
      <p className="text-xs text-slate-500 max-w-sm mb-4">{description}</p>
      
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}

      {suggestions.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 w-full max-w-md">
          <span className="text-[11px] font-medium text-slate-400 block mb-2 uppercase tracking-wider">
            Gợi ý truy vấn mẫu AIC 2026:
          </span>
          <div className="flex flex-wrap justify-center gap-1.5">
            {suggestions.map((s, idx) => (
              <button
                key={idx}
                onClick={() => onSelectSuggestion?.(s)}
                className="text-xs px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 rounded-md transition-colors"
              >
                "{s}"
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
