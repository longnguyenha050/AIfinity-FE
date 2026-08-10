import React, { useState } from 'react';
import { EnhancedQuery } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/Button';
import { Plus, X, Check } from 'lucide-react';

export interface EnhancementPanelProps {
  enhancedQuery: EnhancedQuery;
  isReviewMode?: boolean;
  onApprove: (updatedEnhanced: EnhancedQuery) => void;
  isLoading: boolean;
}

export const EnhancementPanel: React.FC<EnhancementPanelProps> = ({
  enhancedQuery,
  isReviewMode = true,
  onApprove,
  isLoading,
}) => {
  const [semanticQueries, setSemanticQueries] = useState<string[]>(enhancedQuery.semantic_queries || []);
  const [visualQueries] = useState<string[]>(enhancedQuery.visual_queries || []);
  const [keywords, setKeywords] = useState<string[]>(enhancedQuery.keyword_queries || []);
  const [newSemantic, setNewSemantic] = useState('');
  const [newKeyword, setNewKeyword] = useState('');

  const handleAddSemantic = () => {
    if (newSemantic.trim() && semanticQueries.length < 3) {
      setSemanticQueries([...semanticQueries, newSemantic.trim()]);
      setNewSemantic('');
    }
  };

  const handleRemoveSemantic = (idx: number) => {
    setSemanticQueries(semanticQueries.filter((_, i) => i !== idx));
  };

  const handleAddKeyword = () => {
    if (newKeyword.trim()) {
      setKeywords([...keywords, newKeyword.trim()]);
      setNewKeyword('');
    }
  };

  const handleRemoveKeyword = (idx: number) => {
    setKeywords(keywords.filter((_, i) => i !== idx));
  };

  const handleSubmitApprove = () => {
    onApprove({
      ...enhancedQuery,
      semantic_queries: semanticQueries,
      visual_queries: visualQueries,
      keyword_queries: keywords,
    });
  };

  return (
    <Panel
      title={<span className="font-semibold text-slate-900">Query Enhancement & Expansion</span>}
      action={
        isReviewMode && (
          <Button onClick={handleSubmitApprove} isLoading={isLoading} variant="primary" size="sm">
            <Check className="w-4 h-4 mr-1" /> Approve Enhancement
          </Button>
        )
      }
    >
      <div className="space-y-4 text-xs text-slate-700">
        <div>
          <label className="text-slate-500 block mb-1 font-medium">Semantic Query Variants (Max 3)</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {semanticQueries.map((sq, idx) => (
              <span
                key={idx}
                className="bg-blue-50 border border-blue-200 text-blue-800 px-2.5 py-1 rounded text-xs flex items-center gap-1 font-sans font-medium"
              >
                {sq}
                <button onClick={() => handleRemoveSemantic(idx)} className="hover:text-red-600">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          {semanticQueries.length < 3 && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newSemantic}
                onChange={(e) => setNewSemantic(e.target.value)}
                placeholder="Add semantic query variant..."
                className="flex-1 bg-white border border-slate-200 rounded px-3 py-1 text-xs outline-none focus:border-blue-600"
              />
              <Button size="xs" variant="secondary" onClick={handleAddSemantic}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div>
          <label className="text-slate-500 block mb-1 font-medium">Keywords</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {keywords.map((kw, idx) => (
              <span
                key={idx}
                className="bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-xs flex items-center gap-1 font-mono"
              >
                {kw}
                <button onClick={() => handleRemoveKeyword(idx)} className="hover:text-red-600">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              placeholder="Add keyword..."
              className="flex-1 bg-white border border-slate-200 rounded px-3 py-1 text-xs outline-none focus:border-blue-600"
            />
            <Button size="xs" variant="secondary" onClick={handleAddKeyword}>
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
};
