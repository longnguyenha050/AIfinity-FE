import React, { useEffect, useState } from 'react';
import { QAResult } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { CheckCircle2, HelpCircle } from 'lucide-react';
import { getQAEvidencePresentation } from './qaEvidence';

export interface QAPanelProps {
  qaResult: QAResult;
  question?: string;
  onAcceptAnswer?: (answer: string, videoId: string, frameId: number) => void;
  onAcceptCandidate?: () => void;
}

export const QAPanel: React.FC<QAPanelProps> = ({
  qaResult,
  question = 'Câu hỏi QA tìm kiếm chi tiết trong video',
  onAcceptAnswer,
  onAcceptCandidate,
}) => {
  const [answer, setAnswer] = useState(qaResult.answer);
  const evidence = getQAEvidencePresentation(qaResult.evidence_mode);
  const answerUnavailable = !answer.trim() || answer.trim().toUpperCase() === 'UNKNOWN';
  useEffect(() => {
    setAnswer(qaResult.answer);
  }, [qaResult.answer, qaResult.query_id]);

  return (
    <Panel
      title={
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-blue-600" />
          <span className="font-semibold text-slate-900">QA Answer Solver</span>
          <Badge variant={evidence.badgeVariant}>
            {evidence.label}
          </Badge>
        </div>
      }
      action={
        <Button
          onClick={() => {
            if (onAcceptAnswer) onAcceptAnswer(answer, qaResult.video_id, qaResult.frame_id);
            if (onAcceptCandidate) onAcceptCandidate();
          }}
          variant="secondary"
          size="sm"
          disabled={answerUnavailable || !evidence.submittable}
        >
          <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" /> Accept Answer & Evidence
        </Button>
      }
    >
      <div className="space-y-4 text-xs text-slate-700">
        <div>
          <div className="text-slate-500 block mb-1 font-medium">Question</div>
          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-900 font-medium">
            {question}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qa-short-answer" className="text-slate-500 block mb-1 font-medium">Short Answer</label>
            <input
              id="qa-short-answer"
              name="qa-short-answer"
              type="text"
              autoComplete="off"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-sm font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
            />
          </div>

          <div>
            <div className="text-slate-500 block mb-1 font-medium">Confidence Score</div>
            <div className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm text-slate-900">
              {qaResult.confidence.toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
};
