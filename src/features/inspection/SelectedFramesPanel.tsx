import React from 'react';
import { InspectionFrame } from '../../api/types';
import { Button } from '../../components/Button';
import { Trash2, ArrowUp, ArrowDown } from 'lucide-react';

interface SelectedFramesPanelProps {
  selectedFrames: InspectionFrame[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onExport: () => void;
}

export function SelectedFramesPanel({
  selectedFrames,
  onRemove,
  onClearAll,
  onMove,
  onExport,
}: SelectedFramesPanelProps) {
  if (selectedFrames.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-4 h-full flex flex-col">
        <h3 className="font-semibold text-slate-900 mb-2">Selected Frames</h3>
        <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
          Chưa có frame nào được chọn
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4 border-b pb-2">
        <h3 className="font-semibold text-slate-900 uppercase">SELECTED FRAMES</h3>
        <span className="text-sm font-medium text-slate-600">Total: {selectedFrames.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto min-h-[300px] mb-4 space-y-2">
        {selectedFrames.map((frame, index) => {
          const frameKey = `${frame.folder_id}_${frame.video_id}_${frame.frame_id}`;
          return (
            <div key={frameKey} className="flex items-center justify-between bg-slate-50 p-2 rounded border border-slate-100 text-sm">
              <div className="flex items-center gap-2 font-mono text-slate-700">
                <span className="text-slate-400 w-4">{index + 1}.</span>
                <span>{frame.video_id} - {frame.frame_id}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onMove(index, -1)}
                  disabled={index === 0}
                  className="p-1 text-slate-400 hover:text-blue-600 disabled:opacity-30 disabled:hover:text-slate-400"
                  title="Move Up"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  onClick={() => onMove(index, 1)}
                  disabled={index === selectedFrames.length - 1}
                  className="p-1 text-slate-400 hover:text-blue-600 disabled:opacity-30 disabled:hover:text-slate-400"
                  title="Move Down"
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  onClick={() => onRemove(frameKey)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  title="Remove"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-3 border-t">
        <Button variant="ghost" size="sm" onClick={onClearAll} className="text-rose-600 hover:text-rose-700 hover:bg-rose-50">
          [Clear All]
        </Button>
        <Button variant="primary" size="sm" onClick={onExport}>
          [Export Final CSV]
        </Button>
      </div>
    </div>
  );
}
