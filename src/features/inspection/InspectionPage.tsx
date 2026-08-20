import React, { useState, useMemo } from 'react';
import { InspectionFrame } from '../../api/types';
import { api } from '../../api/client';
import { Button } from '../../components/Button';
import { SelectedFramesPanel } from './SelectedFramesPanel';
import { Upload, Search } from 'lucide-react';

export function InspectionPage() {
  const [sources, setSources] = useState<File[]>([]);
  const [frames, setFrames] = useState<InspectionFrame[]>([]);
  const [selectedFrames, setSelectedFrames] = useState<InspectionFrame[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterFolder, setFilterFolder] = useState('');
  const [filterVideo, setFilterVideo] = useState('');
  const [filterFrame, setFilterFrame] = useState('');

  const handleAddSources = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSources(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handleMerge = async () => {
    if (sources.length === 0) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.uploadAndMergeCSVs(sources);
      setFrames(res.results);
    } catch (err: any) {
      setError(err.message || 'Lỗi khi gộp file CSV');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadDirect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setIsLoading(true);
      setError(null);
      try {
        const res = await api.uploadDirectCSV(e.target.files[0]);
        setFrames(res.results);
      } catch (err: any) {
        setError(err.message || 'Lỗi khi parse file CSV');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const filteredFrames = useMemo(() => {
    return frames.filter(f => {
      if (filterFolder && f.folder_id !== filterFolder) return false;
      if (filterVideo && f.video_id !== filterVideo) return false;
      if (filterFrame && String(f.frame_id) !== filterFrame) return false;
      return true;
    });
  }, [frames, filterFolder, filterVideo, filterFrame]);

  const toggleFrameSelection = (frame: InspectionFrame) => {
    const key = `${frame.folder_id}_${frame.video_id}_${frame.frame_id}`;
    setSelectedFrames(current => {
      const isSelected = current.some(c => `${c.folder_id}_${c.video_id}_${c.frame_id}` === key);
      let next = current.filter(c => `${c.folder_id}_${c.video_id}_${c.frame_id}` !== key);
      
      if (!isSelected) {
        // Append to the end
        next.push({ ...frame });
      }
      
      // Update selection_order
      return next.map((f, idx) => ({ ...f, selection_order: idx + 1 }));
    });
  };

  const handleMoveSelected = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedFrames.length) return;

    setSelectedFrames(current => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((f, idx) => ({ ...f, selection_order: idx + 1 }));
    });
  };

  const handleExportFinal = () => {
    if (selectedFrames.length === 0) return;
    // Format: <video_id>,<frame_id>
    const lines = selectedFrames.map(f => `${f.video_id},${f.frame_id}`);
    const csvContent = lines.join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "final_submission.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportMerge = () => {
    if (frames.length === 0) return;
    const header = "rank,folder_id,video_id,frame_id,match_count,priority_score,sources";
    const lines = frames.map(f => `${f.rank},${f.folder_id},${f.video_id},${f.frame_id},${f.match_count},${f.priority_score},"${f.sources.join(',')}"`);
    const csvContent = [header, ...lines].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "merged_results.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full gap-6">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="mb-6 bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <h2 className="text-lg font-semibold mb-4">Tải lên kết quả (Upload CSV)</h2>
          
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-4">
              <div>
                <h3 className="font-medium text-slate-700 mb-2">1. Trộn nhiều nguồn (Merge & Rerank)</h3>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input 
                      type="file" 
                      multiple 
                      accept=".csv" 
                      onChange={handleAddSources} 
                      className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                  {sources.length > 0 && (
                    <div className="text-sm text-slate-600 bg-slate-50 p-2 rounded max-h-32 overflow-y-auto">
                      {sources.map((s, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span>Source {idx + 1}: {s.name}</span>
                          <button onClick={() => setSources(sources.filter((_, i) => i !== idx))} className="text-rose-500 hover:underline">Xóa</button>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button onClick={handleMerge} disabled={sources.length === 0 || isLoading} variant="primary">
                    {isLoading ? 'Đang xử lý...' : 'Merge Results'}
                  </Button>
                </div>
              </div>
            </div>

            <div className="space-y-4 border-l pl-8">
              <div>
                <h3 className="font-medium text-slate-700 mb-2">2. Upload trực tiếp một file CSV</h3>
                <input 
                  type="file" 
                  accept=".csv" 
                  onChange={handleUploadDirect}
                  disabled={isLoading}
                  className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
            </div>
          </div>
          
          {error && <div className="mt-4 p-3 bg-rose-50 text-rose-700 rounded text-sm">{error}</div>}
        </div>

        {frames.length > 0 && (
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Kết quả ({filteredFrames.length} / {frames.length})</h2>
              <Button onClick={handleExportMerge} variant="secondary" size="sm">Export Merge CSV</Button>
            </div>
            
            <div className="flex gap-4 mb-4">
              <input type="text" placeholder="Folder ID..." value={filterFolder} onChange={e => setFilterFolder(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
              <input type="text" placeholder="Video ID..." value={filterVideo} onChange={e => setFilterVideo(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
              <input type="text" placeholder="Frame ID..." value={filterFrame} onChange={e => setFilterFrame(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
            </div>

            <div className="flex-1 overflow-auto border rounded">
              <table className="w-full text-sm text-left text-slate-700">
                <thead className="text-xs uppercase bg-slate-50 border-b sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 w-16 text-center">Select</th>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Folder</th>
                    <th className="px-4 py-3">Video</th>
                    <th className="px-4 py-3">Frame</th>
                    <th className="px-4 py-3 text-center">Match Count</th>
                    <th className="px-4 py-3 text-center">Priority</th>
                    <th className="px-4 py-3">Sources</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFrames.map(frame => {
                    const key = `${frame.folder_id}_${frame.video_id}_${frame.frame_id}`;
                    const isSelected = selectedFrames.some(c => `${c.folder_id}_${c.video_id}_${c.frame_id}` === key);
                    
                    return (
                      <tr key={key} className="border-b hover:bg-slate-50">
                        <td className="px-4 py-2 text-center">
                          <input 
                            type="checkbox" 
                            checked={isSelected} 
                            onChange={() => toggleFrameSelection(frame)} 
                            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-4 py-2 font-medium">{frame.rank}</td>
                        <td className="px-4 py-2">{frame.folder_id}</td>
                        <td className="px-4 py-2">{frame.video_id}</td>
                        <td className="px-4 py-2">{frame.frame_id}</td>
                        <td className="px-4 py-2 text-center">{frame.match_count}</td>
                        <td className="px-4 py-2 text-center text-emerald-600 font-semibold">{frame.priority_score}</td>
                        <td className="px-4 py-2 truncate max-w-[150px]" title={frame.sources.join(', ')}>{frame.sources.join(', ')}</td>
                      </tr>
                    );
                  })}
                  {filteredFrames.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        Không có frame nào thỏa mãn bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="w-80 shrink-0">
        <SelectedFramesPanel 
          selectedFrames={selectedFrames}
          onRemove={(key) => {
            setSelectedFrames(current => {
              const next = current.filter(c => `${c.folder_id}_${c.video_id}_${c.frame_id}` !== key);
              return next.map((f, idx) => ({ ...f, selection_order: idx + 1 }));
            });
          }}
          onClearAll={() => setSelectedFrames([])}
          onMove={handleMoveSelected}
          onExport={handleExportFinal}
        />
      </div>
    </div>
  );
}
