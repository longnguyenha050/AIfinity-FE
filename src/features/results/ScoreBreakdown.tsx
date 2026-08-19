import React from 'react';
import { Cpu, Sparkles } from 'lucide-react';
import { Candidate } from '../../api/types';

interface ScoreBreakdownProps { candidate: Candidate; }

type ScoreRow = { label: string; score: number; raw?: boolean };

export const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({ candidate }) => {
  const pipelineScores: ScoreRow[] = [
    ...(candidate.final_score != null && candidate.llm_score != null
      ? [{ label: 'Final rerank score', score: candidate.final_score, raw: true }]
      : []),
    ...(candidate.fused_score != null ? [{ label: 'RRF raw', score: candidate.fused_score, raw: true }] : []),
    ...(candidate.rrf_normalized_score != null ? [{ label: 'RRF normalized', score: candidate.rrf_normalized_score }] : []),
    ...(candidate.llm_score != null ? [{ label: 'LLM relevance', score: candidate.llm_score }] : []),
  ];

  const evidence = candidate.evidence ?? [];
  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Cpu className="h-3.5 w-3.5 text-indigo-600" /> Pipeline scores
        </h4>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pipelineScores.map(({ label, score, raw }) => {
            const percentage = Math.round(score * 100);
            return <div key={label} className="rounded-lg border border-slate-100 bg-white p-2.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-600">{label}</span>
                <span className="font-mono font-semibold text-slate-900">{raw ? score.toFixed(6) : `${percentage}%`}</span>
              </div>
              {!raw && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(0, Math.min(100, percentage))}%` }} /></div>}
            </div>;
          })}
        </div>
      </section>
      {evidence.length > 0 && <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900"><Sparkles className="h-3.5 w-3.5 text-emerald-600" /> LLM evidence</h4>
        <ul className="space-y-1 text-xs font-medium text-slate-700">{evidence.map((item, index) => <li key={index} className="flex gap-1.5"><span className="text-emerald-500">•</span><span>{item}</span></li>)}</ul>
      </section>}
    </div>
  );
};
