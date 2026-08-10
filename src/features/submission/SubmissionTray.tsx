import React from 'react';
import { Candidate } from '../../api/types';
import { Button } from '../../components/Button';
import { Trash2, Download, X } from 'lucide-react';

export interface SubmissionTrayProps {
  isOpen?: boolean;
  onClose?: () => void;
  submissionList: Candidate[];
  onRemoveCandidate?: (cand: Candidate) => void;
  onRemove?: (candidateId: string) => void;
  onClearAll?: () => void;
  onClear?: () => void;
  onReorder?: (newList: Candidate[]) => void;
}

export const SubmissionTray: React.FC<SubmissionTrayProps> = ({
  isOpen = true,
  onClose,
  submissionList,
  onRemoveCandidate,
  onRemove,
  onClearAll,
  onClear,
}) => {
  if (!isOpen) return null;

  const handleRemoveItem = (cand: Candidate) => {
    if (onRemoveCandidate) onRemoveCandidate(cand);
    if (onRemove) onRemove(cand.candidate_id);
  };

  const handleClearItems = () => {
    if (onClearAll) onClearAll();
    if (onClear) onClear();
  };

  const exportCSV = () => {
    const header = 'video_id,frame_id,timestamp,score\n';
    const rows = submissionList
      .map((c) => `${c.video_id},${c.frame_id},${(c.timestamp ?? 0).toFixed(2)},${(c.final_score ?? c.score).toFixed(3)}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aic2026_submission_${Date.now()}.csv`;
    a.click();
  };

  const exportJSON = () => {
    const data = submissionList.map((c, idx) => ({
      submission_id: idx + 1,
      video_id: c.video_id,
      frame_id: c.frame_id,
      timestamp: c.timestamp,
      score: c.final_score ?? c.score,
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aic2026_submission_${Date.now()}.json`;
    a.click();
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-900 text-sm">Submission Tray</h3>
          <span className="bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full text-xs">
            {submissionList.length} items
          </span>
        </div>
        <div className="flex items-center gap-2">
          {submissionList.length > 0 && (
            <button
              onClick={handleClearItems}
              className="text-slate-400 hover:text-red-600 transition-colors p-1"
              title="Clear all"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Content Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {submissionList.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <p className="text-xs">Chưa có candidate nào được chọn vào danh sách nộp bài.</p>
          </div>
        ) : (
          submissionList.map((cand, idx) => (
            <div
              key={cand.candidate_id}
              className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-3 shadow-xs hover:border-slate-300"
            >
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px] flex items-center justify-center font-bold">
                  {idx + 1}
                </span>
                <div className="font-mono text-xs">
                  <div className="font-semibold text-slate-900">{cand.video_id}</div>
                  <div className="text-slate-500 text-[11px]">
                    Frame #{cand.frame_id} ({(cand.timestamp ?? 0).toFixed(1)}s)
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-xs text-blue-600">
                  {((cand.final_score ?? cand.score) * 100).toFixed(0)}%
                </span>
                <button
                  onClick={() => handleRemoveItem(cand)}
                  className="text-slate-400 hover:text-red-600 p-1 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Export Actions */}
      {submissionList.length > 0 && (
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <Button size="xs" variant="secondary" onClick={exportCSV}>
            <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
          </Button>
          <Button size="xs" variant="primary" onClick={exportJSON}>
            <Download className="w-3.5 h-3.5 mr-1" /> Export JSON
          </Button>
        </div>
      )}
    </div>
  );
};
