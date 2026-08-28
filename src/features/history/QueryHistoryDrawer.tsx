import { Clock3, X } from 'lucide-react';
import type { QueryStateRecord } from '../../api/types';
import { Button } from '../../components/Button';

interface QueryHistoryDrawerProps {
  isOpen: boolean;
  records: QueryStateRecord[];
  isLoading: boolean;
  onClose: () => void;
  onSelect: (record: QueryStateRecord) => void;
}

const DATE_FORMAT = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export function QueryHistoryDrawer({ isOpen, records, isLoading, onClose, onSelect }: QueryHistoryDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Lịch sử truy vấn">
      <button className="absolute inset-0 bg-slate-950/30" aria-label="Đóng lịch sử" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col overscroll-contain bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-slate-500" />
            <h2 className="font-semibold">Lịch sử truy vấn</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Đóng">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {isLoading && <p className="py-8 text-center text-sm text-slate-500">Đang tải…</p>}
          {!isLoading && records.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Chưa có truy vấn nào.</p>}
          {records.map((record) => (
            <button
              key={record.query_id}
              className="w-full rounded-lg border border-slate-200 p-3 text-left transition-[border-color,background-color] hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
              onClick={() => onSelect(record)}
            >
              <div className="mb-1 flex items-center justify-between gap-3 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  {record.input_type === 'image' ? (
                    <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-1.5 py-0.5 font-semibold text-purple-700">
                      Ảnh
                    </span>
                  ) : (
                    <span>{record.task_type ?? 'KIS'}</span>
                  )}
                  <span>·</span>
                  <span>{(record.language ?? 'vi').toUpperCase()}</span>
                </div>
                <span>{DATE_FORMAT.format(new Date(record.created_at))}</span>
              </div>
              <p className="line-clamp-2 text-sm font-medium text-slate-800">
                {record.input_type === 'image' ? '🖼️ Tìm kiếm bằng hình ảnh' : record.raw_query}
              </p>
              <p className={`mt-1 text-xs ${record.has_workflow_result === false ? 'text-amber-700' : 'text-slate-500'}`}>
                {record.has_workflow_result === false
                  ? 'Không có kết quả đã lưu'
                  : record.state}
              </p>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
