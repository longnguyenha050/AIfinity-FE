import React from 'react';
import { Cpu, Sparkles } from 'lucide-react';
import { Candidate } from '../../api/types';

interface ScoreBreakdownProps {
  candidate: Candidate;
}

const toScore = (value: unknown) => {
  const score = Number(value);
  return Number.isFinite(score) ? score : null;
};

export const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({ candidate }) => {
  const engineScores = [
    { label: 'Thị giác', value: candidate.metadata?.visual_score ?? candidate.score },
    { label: 'Mô tả', value: candidate.metadata?.caption_score },
    { label: 'OCR', value: candidate.metadata?.ocr_score },
    { label: 'ASR', value: candidate.metadata?.asr_score },
    { label: 'Vật thể', value: candidate.metadata?.object_score },
  ]
    .map(({ label, value }) => ({ label, score: toScore(value) }))
    .filter((item): item is { label: string; score: number } => item.score != null);

  const vlmLabels: Record<string, string> = {
    subject: 'Chủ thể',
    action: 'Hành động',
    object: 'Vật thể',
    attribute: 'Thuộc tính',
    spatial: 'Không gian',
    context: 'Bối cảnh',
  };
  const vlmScores = Object.entries(
    (candidate.metadata?.vlm_breakdown as Record<string, unknown> | undefined) || {}
  )
    .map(([key, value]) => ({ label: vlmLabels[key] || key, score: toScore(value) }))
    .filter((item): item is { label: string; score: number } => item.score != null);

  const scoreGrid = (scores: { label: string; score: number }[]) => (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {scores.map(({ label, score }) => {
        const percentage = Math.round(score * 100);
        return (
          <div key={label} className="rounded-lg border border-slate-100 bg-white p-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">{label}</span>
              <span className="font-mono font-semibold text-slate-900">{percentage}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${Math.max(0, Math.min(100, percentage))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Cpu className="h-3.5 w-3.5 text-indigo-600" />
          Điểm truy xuất
        </h4>
        {scoreGrid(engineScores)}
      </section>

      {vlmScores.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Đánh giá VLM
          </h4>
          {scoreGrid(vlmScores)}
        </section>
      )}
    </div>
  );
};
