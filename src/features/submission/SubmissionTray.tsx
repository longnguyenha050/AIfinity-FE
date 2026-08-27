import { Download, Trash2, X } from 'lucide-react';
import { SubmissionEntry, TaskType } from '../../api/types';
import { Button } from '../../components/Button';

export interface SubmissionTrayProps {
  isOpen?: boolean;
  onClose?: () => void;
  submissionList: SubmissionEntry[];
  onRemove?: (submissionId: string) => void;
  onClearAll?: () => void;
}

export const sanitizeVideoIdForSubmission = (videoId: string): string => {
  if (!videoId) return '';
  return videoId.trim().replace(/^L(\d+)_?[a-eA-E]?_V(\d+)$/i, (_, batch, video) => {
    return `L${batch.padStart(2, '0')}_V${video.padStart(3, '0')}`;
  });
};

const escapeCsvCell = (value: string | number) => {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const buildSubmissionCsv = (taskType: TaskType, entries: SubmissionEntry[]) => {
  let rows: Array<Array<string | number>>;
  if (taskType === 'KIS') {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'KIS' }> => entry.task_type === 'KIS'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), entry.frame_id]);
  } else if (taskType === 'QA') {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'QA' }> => entry.task_type === 'QA'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), entry.frame_id, entry.answer]);
  } else {
    const taskEntries = entries.filter(
      (entry): entry is Extract<SubmissionEntry, { task_type: 'TRAKE' }> => entry.task_type === 'TRAKE'
    );
    rows = taskEntries.map((entry) => [sanitizeVideoIdForSubmission(entry.video_id), ...entry.frame_ids]);
  }
  if (rows.length === 0) return null;

  // The preliminary-round specification defines every line as one answer;
  // there is no header row in <video_id>,<frame_id...>[,<answer>] format.
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
};

const downloadCsv = (taskType: TaskType, entries: SubmissionEntry[]) => {
  const csv = buildSubmissionCsv(taskType, entries);
  if (csv === null) return;

  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `aic2026_${taskType.toLowerCase()}_submission.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
};

const describeEntry = (entry: SubmissionEntry) => {
  if (entry.task_type === 'TRAKE') return entry.frame_ids.join(', ');
  if (entry.task_type === 'QA') return `Frame ${entry.frame_id} · ${entry.answer}`;
  return `Frame ${entry.frame_id}`;
};

export const SubmissionTray = ({
  isOpen = true,
  onClose,
  submissionList,
  onRemove,
  onClearAll,
}: SubmissionTrayProps) => {
  if (!isOpen) return null;
  const availableTasks = (['KIS', 'QA', 'TRAKE'] as const).filter((task) =>
    submissionList.some((entry) => entry.task_type === task)
  );

  return (
    <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overscroll-contain border-l border-slate-200 bg-white shadow-2xl" aria-label="Submission tray" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Submission Tray</h3>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
            {submissionList.length}/100
          </span>
        </div>
        <div className="flex items-center gap-2">
          {submissionList.length > 0 ? (
            <button
              onClick={() => {
                if (window.confirm('Xóa toàn bộ câu trả lời của truy vấn hiện tại?')) onClearAll?.();
              }}
              className="p-1 text-slate-400 transition-colors hover:text-red-600"
              title="Xóa tất cả"
              aria-label="Xóa tất cả câu trả lời"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : null}
          {onClose ? (
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Đóng submission tray">
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {submissionList.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">Chưa có câu trả lời nào. Tối đa 100 câu trả lời cho mỗi truy vấn.</p>
        ) : (
          submissionList.map((entry, index) => (
            <div key={entry.submission_id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                  {index + 1}
                </span>
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-slate-900">{entry.task_type} · {sanitizeVideoIdForSubmission(entry.video_id)}</div>
                  <div className="truncate font-mono text-[11px] text-slate-500">{describeEntry(entry)}</div>
                </div>
              </div>
              <button onClick={() => onRemove?.(entry.submission_id)} className="rounded p-1 text-slate-400 hover:text-red-600" aria-label={`Xóa câu trả lời ${index + 1}`}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {availableTasks.length > 0 ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 p-4">
          {availableTasks.map((task) => (
            <Button key={task} size="xs" variant="primary" onClick={() => downloadCsv(task, submissionList)}>
              <Download className="mr-1 h-3.5 w-3.5" /> Export {task} CSV
            </Button>
          ))}
        </div>
      ) : null}
    </aside>
  );
};
