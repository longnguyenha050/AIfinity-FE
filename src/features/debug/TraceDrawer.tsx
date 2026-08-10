import React, { useEffect } from 'react';
import { QueryTraceResponse } from '../../api/types';
import { Button } from '../../components/Button';
import { X, Clock, Terminal } from 'lucide-react';

interface TraceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  traceData: QueryTraceResponse | null;
}

export const TraceDrawer: React.FC<TraceDrawerProps> = ({
  isOpen,
  onClose,
  traceData,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'd' || e.key === 'D') {
        if (
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA'
        ) {
          e.preventDefault();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-sm transition-opacity">
      <div className="w-full max-w-md bg-white border-l border-slate-200 h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-slate-700" />
            <h3 className="font-semibold text-slate-900 text-sm">Debug telemetry</h3>
          </div>
          <Button onClick={onClose} variant="ghost" size="sm">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-5 overflow-y-auto space-y-5 text-xs text-slate-700">
          {traceData ? (
            <>
              {/* Query ID & Metadata */}
              <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1 font-mono text-[11px]">
                <div><span className="text-slate-400">query_id:</span> {traceData.query_id}</div>
                <div><span className="text-slate-400">state:</span> {traceData.state}</div>
                <div><span className="text-slate-400">mode:</span> {traceData.mode}</div>
                <div><span className="text-slate-400">version:</span> {traceData.version}</div>
              </div>

              {/* Status Summary */}
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" /> Execution trace
                </h4>
                <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-2">
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-500">Current state</span>
                    <span className="font-bold text-blue-600">{traceData.state}</span>
                  </div>
                </div>
              </div>

              {/* Raw Audit Logs JSON */}
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 text-xs">Raw audit log</h4>
                <pre className="bg-slate-900 text-slate-100 p-3 rounded text-[10px] font-mono overflow-x-auto max-h-60 leading-relaxed">
                  {JSON.stringify(traceData.audit_log, null, 2)}
                </pre>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-slate-400 space-y-1">
              <p>No trace data available for the current query.</p>
              <p className="text-[11px]">Run a query to generate debug telemetry.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 text-center font-mono">
          Press <kbd className="bg-white border border-slate-300 px-1 py-0.5 rounded text-slate-700 font-semibold">D</kbd> to close debug drawer.
        </div>
      </div>
    </div>
  );
};
