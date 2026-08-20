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
  const [question, setQuestion] = useState(parsedQuery.question || '');
  const [queryLists, setQueryLists] = useState(() => ({
    caption_caption_queries: parsedQuery.caption_caption_queries?.length
      ? [parsedQuery.caption_caption_queries.filter(Boolean).join(' ')]
      : [],
    caption_scene_queries: parsedQuery.caption_scene_queries || [],
    caption_actions: parsedQuery.caption_actions || [],
    caption_relations: parsedQuery.caption_relations || [],
    caption_unique_clues: parsedQuery.caption_unique_clues || [],
    ocr_queries: parsedQuery.ocr_queries || [],
    object_queries: parsedQuery.object_queries || [],
    events: parsedQuery.events || [],
  }));
  type QueryListKey = keyof typeof queryLists;
  const [newValues, setNewValues] = useState<Partial<Record<QueryListKey, string>>>({});

  const toggleEngine = (key: keyof SearchStrategy) => {
    setStrategy((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddValue = (key: QueryListKey) => {
    const value = newValues[key]?.trim();
    if (!value) return;
    setQueryLists((current) => ({
      ...current,
      [key]: key === 'caption_caption_queries' ? [value] : [...current[key], value],
    }));
    setNewValues((current) => ({ ...current, [key]: '' }));
  };

  const handleRemoveValue = (key: QueryListKey, idx: number) => {
    setQueryLists((current) => ({
      ...current,
      [key]: current[key].filter((_, itemIndex) => itemIndex !== idx),
    }));
  };

  const handleSubmit = () => {
    onApprove({
      ...parsedQuery,
      task_type: taskType,
      retrieval_query: retrievalQuery,
      question: taskType === 'QA' ? question : parsedQuery.question,
      search_strategy: strategy,
      ...queryLists,
    });
  };

  const queryFields: Array<{ key: QueryListKey; label: string; placeholder: string }> = [
    { key: 'caption_caption_queries', label: 'caption.caption', placeholder: 'Một mô tả đầy đủ duy nhất…' },
    { key: 'caption_scene_queries', label: 'Scene', placeholder: 'Thêm bối cảnh…' },
    { key: 'caption_actions', label: 'Actions', placeholder: 'Thêm hành động…' },
    { key: 'caption_relations', label: 'Relations', placeholder: 'Thêm quan hệ…' },
    { key: 'caption_unique_clues', label: 'Unique Clues', placeholder: 'Thêm dấu hiệu đặc biệt…' },
    { key: 'ocr_queries', label: 'OCR', placeholder: 'Thêm văn bản cần tìm…' },
    { key: 'object_queries', label: 'Objects (English)', placeholder: 'Thêm nhãn vật thể…' },
    { key: 'events', label: 'TRAKE Events', placeholder: 'Thêm sự kiện theo thứ tự…' },
  ];

  const engineList: Array<{ key: keyof SearchStrategy; label: string }> = [
    { key: 'visual', label: 'Visual Engine' },
    { key: 'caption', label: 'Caption Engine' },
    { key: 'ocr', label: 'OCR Engine' },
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
            <div className="text-slate-500 block mb-1 font-medium">Task Type</div>
            <div className="flex gap-2">
              {(['KIS', 'QA', 'TRAKE'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTaskType(t)}
                  aria-pressed={taskType === t}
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
            <label htmlFor="review-retrieval-query" className="text-slate-500 block mb-1 font-medium">Retrieval Query</label>
            <input
              id="review-retrieval-query"
              name="review-retrieval-query"
              type="text"
              autoComplete="off"
              value={retrievalQuery}
              onChange={(e) => setRetrievalQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-xs text-slate-900 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
            />
          </div>
        </div>

        {taskType === 'QA' && (
          <div>
            <label htmlFor="review-question" className="text-slate-500 block mb-1 font-medium">QA Question</label>
            <input
              id="review-question"
              name="review-question"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              autoComplete="off"
              className="w-full rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
            />
          </div>
        )}

        <div>
          <div className="text-slate-500 block mb-1 font-medium">Select Retrieval Engines</div>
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

        <div className="space-y-3">
          <div className="text-slate-500 font-medium">Sub-Queries & Keywords</div>
          {queryFields.map((field) => (
            <div key={field.key} className="rounded-md border border-slate-200 bg-slate-50 p-2">
              <label htmlFor={`review-${field.key}`} className="mb-1 block text-[11px] font-semibold text-slate-600">{field.label}</label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {queryLists[field.key].map((value, idx) => (
                  <span key={`${value}-${idx}`} className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-700">
                    {value}
                    <button type="button" onClick={() => handleRemoveValue(field.key, idx)} className="rounded hover:text-red-600" aria-label={`Xóa ${value}`}>
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  id={`review-${field.key}`}
                  name={`review-${field.key}`}
                  type="text"
                  value={newValues[field.key] || ''}
                  onChange={(event) => setNewValues((current) => ({ ...current, [field.key]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddValue(field.key);
                    }
                  }}
                  placeholder={field.placeholder}
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                />
                <Button size="xs" variant="secondary" onClick={() => handleAddValue(field.key)} aria-label={`Thêm ${field.label}`}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
};
