import React, { useState } from 'react';
import { QAResult } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { CheckCircle2, HelpCircle } from 'lucide-react';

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
  const [confidence, setConfidence] = useState(qaResult.confidence);

  return (
    <Panel
      title={
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-blue-600" />
          <span className="font-semibold text-slate-900">QA Answer Solver</span>
          <Badge variant="blue">Visual QA</Badge>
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
        >
          <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" /> Accept Answer & Evidence
        </Button>
      }
    >
      <div className="space-y-4 text-xs text-slate-700">
        <div>
          <label className="text-slate-500 block mb-1 font-medium">Question</label>
          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-900 font-medium">
            {question}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-slate-500 block mb-1 font-medium">Short Answer</label>
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-600 outline-none"
            />
          </div>

          <div>
            <label className="text-slate-500 block mb-1 font-medium">Confidence Score</label>
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              value={confidence}
              onChange={(e) => setConfidence(parseFloat(e.target.value))}
              className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-sm font-mono text-slate-900 focus:border-blue-600 outline-none"
            />
          </div>
        </div>
      </div>
    </Panel>
  );
};
