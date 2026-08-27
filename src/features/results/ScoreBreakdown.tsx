import React from 'react';
import { Cpu, Sparkles, Eye, FileText, Layers } from 'lucide-react';
import { Candidate } from '../../api/types';

interface ScoreBreakdownProps {
  candidate: Candidate;
}

type ScoreRow = {
  label: string;
  score: number;
  raw?: boolean;
  colorClass?: string;
  icon?: React.ReactNode;
};

export const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({ candidate }) => {
  const mode = candidate.rerank_mode;

  const pipelineScores: ScoreRow[] = [
    ...(candidate.final_score != null
      ? [
          {
            label: 'Final score',
            score: candidate.final_score,
            raw: false,
            colorClass: 'bg-blue-600',
            icon: <Layers className="h-3 w-3 text-blue-600" />,
          },
        ]
      : []),
    ...(candidate.vlm_score != null
      ? [
          {
            label: 'VLM visual score',
            score: candidate.vlm_score,
            raw: false,
            colorClass: 'bg-emerald-600',
            icon: <Eye className="h-3 w-3 text-emerald-600" />,
          },
        ]
      : []),
    ...(candidate.text_rerank_score != null && mode === 'hybrid'
      ? [
          {
            label: 'Text stage score',
            score: candidate.text_rerank_score,
            raw: false,
            colorClass: 'bg-purple-600',
            icon: <FileText className="h-3 w-3 text-purple-600" />,
          },
        ]
      : []),
    ...(candidate.text_llm_score != null
      ? [
          {
            label: 'Text LLM score',
            score: candidate.text_llm_score,
            raw: false,
            colorClass: 'bg-indigo-600',
            icon: <FileText className="h-3 w-3 text-indigo-600" />,
          },
        ]
      : candidate.llm_score != null && candidate.vlm_score == null
        ? [
            {
              label: 'LLM score',
              score: candidate.llm_score,
              raw: false,
              colorClass: 'bg-indigo-600',
              icon: <FileText className="h-3 w-3 text-indigo-600" />,
            },
          ]
        : []),
    ...(candidate.rrf_normalized_score != null
      ? [
          {
            label: 'RRF normalized',
            score: candidate.rrf_normalized_score,
            raw: false,
            colorClass: 'bg-amber-600',
          },
        ]
      : []),
    ...(candidate.fused_score != null
      ? [
          {
            label: 'RRF raw score',
            score: candidate.fused_score,
            raw: true,
          },
        ]
      : []),
  ];

  const evidence = candidate.evidence ?? [];

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Cpu className="h-3.5 w-3.5 text-indigo-600" /> Pipeline scores
          </h4>
          {mode && (
            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
              Mode: <span className="font-semibold uppercase">{mode}</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pipelineScores.map(({ label, score, raw, colorClass = 'bg-blue-600', icon }) => {
            const percentage = Math.round(score * 100);
            return (
              <div key={label} className="rounded-lg border border-slate-100 bg-white p-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1 text-slate-600">
                    {icon}
                    <span>{label}</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {raw ? score.toFixed(6) : `${percentage}%`}
                  </span>
                </div>
                {!raw && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${colorClass}`}
                      style={{ width: `${Math.max(0, Math.min(100, percentage))}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      {evidence.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Rerank evidence
          </h4>
          <ul className="space-y-1 text-xs font-medium text-slate-700">
            {evidence.map((item, index) => (
              <li key={index} className="flex gap-1.5">
                <span className="text-emerald-500">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
