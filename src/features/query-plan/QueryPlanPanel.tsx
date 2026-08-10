import React, { useState } from 'react';
import { ParsedQuery, SearchStrategy, TaskType } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/Button';
import { Plus, X, Check } from 'lucide-react';

export interface QueryPlanPanelProps {
  parsedQuery: ParsedQuery;
  isReviewMode?: boolean;
  onApprove: (updatedParsed: ParsedQuery) => void;
  isLoading: boolean;
}

export const QueryPlanPanel: React.FC<QueryPlanPanelProps> = ({
  parsedQuery,
  isReviewMode = true,
  onApprove,
  isLoading,
}) => {
  const [taskType, setTaskType] = useState<TaskType>(parsedQuery.task_type || 'KIS');
  const [retrievalQuery, setRetrievalQuery] = useState(parsedQuery.retrieval_query || '');
  const [strategy, setStrategy] = useState<SearchStrategy>(
    parsedQuery.search_strategy || {
      visual: true,
      caption: true,
      ocr: true,
      asr: false,
      object: false,
    }
  );
  const [subQueries, setSubQueries] = useState<string[]>(parsedQuery.sub_queries || []);
  const [newSubQuery, setNewSubQuery] = useState('');

  const toggleEngine = (key: keyof SearchStrategy) => {
    setStrategy((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddSubQuery = () => {
    if (newSubQuery.trim()) {
      setSubQueries([...subQueries, newSubQuery.trim()]);
      setNewSubQuery('');
    }
  };

  const handleRemoveSubQuery = (idx: number) => {
    setSubQueries(subQueries.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    onApprove({
      ...parsedQuery,
      task_type: taskType,
      retrieval_query: retrievalQuery,
      search_strategy: strategy,
      sub_queries: subQueries,
    });
  };

  const engineList: Array<{ key: keyof SearchStrategy; label: string }> = [
    { key: 'visual', label: 'Visual Engine' },
    { key: 'caption', label: 'Caption Engine' },
    { key: 'ocr', label: 'OCR Engine' },
    { key: 'asr', label: 'ASR Engine' },
    { key: 'object', label: 'Object Engine' },
  ];

  return (
    <Panel
      title={<span className="font-semibold text-slate-900">Query Understanding & Plan</span>}
      action={
        isReviewMode && (
          <Button onClick={handleSubmit} isLoading={isLoading} variant="primary" size="sm">
            <Check className="w-4 h-4 mr-1" /> Approve Query Plan
          </Button>
        )
      }
    >
      <div className="space-y-4 text-xs text-slate-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-slate-500 block mb-1 font-medium">Task Type</label>
            <div className="flex gap-2">
              {(['KIS', 'QA', 'TRAKE'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTaskType(t)}
                  className={`px-3 py-1.5 rounded border text-xs font-semibold ${
                    taskType === t
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-slate-500 block mb-1 font-medium">Retrieval Query</label>
            <input
              type="text"
              value={retrievalQuery}
              onChange={(e) => setRetrievalQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-xs text-slate-900 font-medium focus:border-blue-600 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-slate-500 block mb-1 font-medium">Select Retrieval Engines</label>
          <div className="flex flex-wrap gap-2">
            {engineList.map((e) => (
              <label
                key={e.key}
                className={`flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                  strategy[e.key]
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                <input
                  type="checkbox"
                  checked={strategy[e.key]}
                  onChange={() => toggleEngine(e.key)}
                  className="rounded text-blue-600"
                />
                <span>{e.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="text-slate-500 block mb-1 font-medium">Sub-Queries & Keywords</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {subQueries.map((sq, idx) => (
              <span
                key={idx}
                className="bg-slate-100 border border-slate-200 text-slate-700 px-2 py-1 rounded text-xs flex items-center gap-1 font-mono"
              >
                {sq}
                <button onClick={() => handleRemoveSubQuery(idx)} className="hover:text-red-600">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubQuery}
              onChange={(e) => setNewSubQuery(e.target.value)}
              placeholder="Add sub-query..."
              className="flex-1 bg-white border border-slate-200 rounded px-3 py-1 text-xs outline-none focus:border-blue-600"
            />
            <Button size="xs" variant="secondary" onClick={handleAddSubQuery}>
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
};
