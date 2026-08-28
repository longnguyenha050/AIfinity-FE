import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Database, Film, Images, LoaderCircle, X } from 'lucide-react';
import { api, getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import type { LibraryBatchSummary, LibraryFrame, LibraryVideoPage, LibraryVideoSummary } from '../../api/types';
import { lockBodyScroll } from '../../utils/scrollLock';

const FRAME_PAGE_SIZE = 24;

const getLibraryFrameImageUrl = (videoId: string, frame: LibraryFrame) => {
  const metadataIndex = frame.metadata?.keyframe_index;
  const metadataFilename = frame.metadata?.keyframe_filename;
  const relativePath = frame.metadata?.relative_keyframe_path;
  const filenameIndex = typeof metadataFilename === 'string'
    ? metadataFilename.match(/^(\d+)/)?.[1]
    : undefined;
  const pathIndex = typeof relativePath === 'string'
    ? relativePath.match(/(?:^|[\\/])(\d+)\.[^.\\/]+$/)?.[1]
    : undefined;
  const keyframeIndex = frame.keyframe_index
    ?? (typeof metadataIndex === 'number' || typeof metadataIndex === 'string' ? metadataIndex : null)
    ?? filenameIndex
    ?? pathIndex
    ?? null;
  return withFreshKeyframeImageUrl(
    getKeyframeImageUrl(videoId, frame.frame_id, keyframeIndex)
  );
};

export function LibraryPage() {
  const [batches, setBatches] = useState<LibraryBatchSummary[]>([]);
  const [batchVideos, setBatchVideos] = useState<Record<string, LibraryVideoSummary[]>>({});
  const [expandedBatches, setExpandedBatches] = useState<Set<string>>(new Set());
  const [loadingBatches, setLoadingBatches] = useState<Set<string>>(new Set());
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<LibraryVideoPage | null>(null);
  const [selectedFrame, setSelectedFrame] = useState<LibraryFrame | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => ({
    videos: batches.reduce((sum, batch) => sum + batch.video_count, 0),
    frames: batches.reduce((sum, batch) => sum + batch.frame_count, 0),
  }), [batches]);

  useEffect(() => {
    void api.getLibraryBatches()
      .then(setBatches)
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Không thể tải thư viện.'))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedFrame) return;
    const unlock = lockBodyScroll();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSelectedFrame(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlock();
    };
  }, [selectedFrame]);

  const toggleBatch = async (batchId: string) => {
    if (expandedBatches.has(batchId)) {
      setExpandedBatches((current) => {
        const next = new Set(current);
        next.delete(batchId);
        return next;
      });
      return;
    }
    setExpandedBatches((current) => new Set(current).add(batchId));
    if (batchVideos[batchId]) return;
    setLoadingBatches((current) => new Set(current).add(batchId));
    try {
      const videos = await api.getLibraryBatchVideos(batchId);
      setBatchVideos((current) => ({ ...current, [batchId]: videos }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải danh sách video.');
    } finally {
      setLoadingBatches((current) => {
        const next = new Set(current);
        next.delete(batchId);
        return next;
      });
    }
  };

  const selectVideo = async (videoId: string, page = 1) => {
    setSelectedVideoId(videoId);
    setSelectedVideo(null);
    setSelectedFrame(null);
    setIsLoadingVideo(true);
    setError(null);
    try {
      setSelectedVideo(await api.getLibraryVideo(videoId, page, FRAME_PAGE_SIZE));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải frame của video.');
    } finally {
      setIsLoadingVideo(false);
    }
  };

  if (isLoading) {
    return <div className="flex min-h-64 items-center justify-center text-sm text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Đang tải danh sách cụm…</div>;
  }

  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-blue-50 p-2 text-blue-700"><Database className="h-5 w-5" /></span>
          <div><h2 className="text-lg font-semibold text-slate-900">Thư viện keyframe</h2><p className="mt-1 text-xs text-slate-500">{batches.length} cụm · {totals.videos} video · {totals.frames} frame</p></div>
        </div>
      </header>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid min-h-[640px] grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700">Chọn L** → V**</div>
          <div className="max-h-[72vh] overflow-y-auto p-2">
            {batches.map((batch) => {
              const expanded = expandedBatches.has(batch.batch_id);
              const loading = loadingBatches.has(batch.batch_id);
              return (
                <div key={batch.batch_id} className="mb-1">
                  <button type="button" onClick={() => void toggleBatch(batch.batch_id)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100">
                    {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span>{batch.batch_id}</span><span className="ml-auto text-[9px] font-normal text-slate-400">{batch.video_count} V · {batch.frame_count} frames</span>
                  </button>
                  {expanded && batchVideos[batch.batch_id] && (
                    <div className="ml-4 border-l border-slate-200 pl-2">
                      {batchVideos[batch.batch_id].map((video) => (
                        <button key={video.video_id} type="button" onClick={() => void selectVideo(video.video_id)} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] ${selectedVideoId === video.video_id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
                          <Film className="h-3.5 w-3.5" /><span className="font-mono">{video.video_id}</span><span className="ml-auto text-[9px] text-slate-400">{video.frame_count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {isLoadingVideo ? (
            <div className="flex min-h-64 items-center justify-center text-sm text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Đang tải trang frame…</div>
          ) : selectedVideo ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3"><div><h3 className="font-mono text-sm font-semibold text-slate-900">{selectedVideo.video_id}</h3><p className="mt-1 text-xs text-slate-500">{selectedVideo.total_frames} frame · chỉ tải {selectedVideo.page_size} frame/trang</p></div><span className="text-xs text-slate-500">Trang {selectedVideo.page}/{selectedVideo.total_pages}</span></div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {selectedVideo.frames.map((frame) => (
                  <button type="button" onClick={() => setSelectedFrame(frame)} key={`${selectedVideo.video_id}-${frame.frame_id}`} className="overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition hover:border-blue-400 hover:shadow-sm">
                    <div className="relative aspect-video bg-slate-100"><img src={getLibraryFrameImageUrl(selectedVideo.video_id, frame)} alt={`${selectedVideo.video_id} frame ${frame.frame_id}`} loading="lazy" className="h-full w-full object-cover" /><span className="absolute bottom-2 left-2 rounded bg-blue-600/90 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">ES metadata</span></div>
                    <div className="p-2 font-mono text-[10px] text-slate-600"><span className="font-semibold text-slate-900">Frame {frame.frame_id}</span>{frame.timestamp != null && <span className="float-right">{frame.timestamp.toFixed(2)}s</span>}<span className="mt-1 block font-sans text-[9px] text-blue-600">Nhấn để xem metadata</span></div>
                  </button>
                ))}
              </div>
              {selectedVideo.total_pages > 1 && <nav className="flex items-center justify-center gap-3 border-t border-slate-200 pt-4"><button type="button" disabled={selectedVideo.page <= 1} onClick={() => void selectVideo(selectedVideo.video_id, selectedVideo.page - 1)} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-40">Trang trước</button><span className="font-mono text-xs text-slate-500">{selectedVideo.page}/{selectedVideo.total_pages}</span><button type="button" disabled={selectedVideo.page >= selectedVideo.total_pages} onClick={() => void selectVideo(selectedVideo.video_id, selectedVideo.page + 1)} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-40">Trang sau</button></nav>}
            </div>
          ) : <div className="flex min-h-64 flex-col items-center justify-center text-center text-slate-400"><Images className="mb-2 h-8 w-8" /><p className="text-sm">Mở một cụm L**, sau đó chọn V** để tải frame.</p></div>}
        </section>
      </div>

      {selectedFrame && selectedVideo && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedFrame(null);
          }}
        >
          <section role="dialog" aria-modal="true" aria-label="Metadata frame thư viện" className="flex max-h-[94vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h3 className="truncate font-mono text-sm font-semibold text-slate-900">{selectedVideo.video_id} · frame {selectedFrame.frame_id}</h3>
                <p className="mt-1 text-xs text-slate-500">Timestamp {selectedFrame.timestamp?.toFixed(3) ?? '—'}s · keyframe_index {selectedFrame.keyframe_index ?? '—'}</p>
              </div>
              <button type="button" onClick={() => setSelectedFrame(null)} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100" aria-label="Quay lại thư viện"><X className="h-3.5 w-3.5" />Quay lại thư viện</button>
            </header>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto bg-slate-50/60 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:overflow-hidden">
              <div className="min-w-0 space-y-3">
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-sm">
                  <img src={getLibraryFrameImageUrl(selectedVideo.video_id, selectedFrame)} alt={`Frame ${selectedFrame.frame_id}`} className="h-full w-full object-contain" />
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm sm:grid-cols-4">
                  <div><p className="text-[9px] uppercase text-slate-400">Video</p><p className="mt-1 truncate font-mono font-semibold text-slate-800">{selectedVideo.video_id}</p></div>
                  <div><p className="text-[9px] uppercase text-slate-400">Frame</p><p className="mt-1 font-mono font-semibold text-slate-800">{selectedFrame.frame_id}</p></div>
                  <div><p className="text-[9px] uppercase text-slate-400">Timestamp</p><p className="mt-1 font-mono font-semibold text-slate-800">{selectedFrame.timestamp?.toFixed(3) ?? '—'}s</p></div>
                  <div><p className="text-[9px] uppercase text-slate-400">Keyframe</p><p className="mt-1 font-mono font-semibold text-slate-800">{selectedFrame.keyframe_index ?? '—'}</p></div>
                </div>
              </div>

              <div className="min-w-0 space-y-3 overflow-y-visible lg:max-h-[calc(94vh-7rem)] lg:overflow-y-auto lg:pr-2">

              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                <h4 className="border-b border-slate-100 pb-2 font-semibold text-slate-900">Metadata Elasticsearch</h4>
                {typeof (selectedFrame.metadata.caption as Record<string, unknown> | undefined)?.caption === 'string' && (
                  <div><p className="mb-1 font-mono text-[10px] font-semibold text-slate-500">caption.caption</p><p className="rounded-md bg-white p-2.5 leading-relaxed text-slate-800">{String((selectedFrame.metadata.caption as Record<string, unknown>).caption)}</p></div>
                )}
                {(selectedFrame.metadata.caption as Record<string, unknown> | undefined)?.scene != null && (
                  <div><p className="mb-1 font-mono text-[10px] font-semibold text-slate-500">caption.scene</p><p className="rounded-md bg-white p-2.5 text-slate-700">{String((selectedFrame.metadata.caption as Record<string, unknown>).scene)}</p></div>
                )}
                {(selectedFrame.metadata.ocr as Record<string, unknown> | undefined)?.ocr_concat != null && (
                  <div><p className="mb-1 font-mono text-[10px] font-semibold text-slate-500">ocr.ocr_concat</p><p className="rounded-md bg-white p-2.5 text-slate-700">{String((selectedFrame.metadata.ocr as Record<string, unknown>).ocr_concat)}</p></div>
                )}
                {Array.isArray((selectedFrame.metadata.object as Record<string, unknown> | undefined)?.objects_list) && (
                  <div><p className="mb-1 font-mono text-[10px] font-semibold text-slate-500">object.objects_list</p><div className="flex flex-wrap gap-1">{((selectedFrame.metadata.object as Record<string, unknown>).objects_list as unknown[]).map((item, index) => <span key={`${String(item)}-${index}`} className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] text-blue-700">{String(item)}</span>)}</div></div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">JSON đầy đủ từ Elasticsearch</p>
                <pre className="max-h-[42vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">{JSON.stringify(selectedFrame.metadata, null, 2)}</pre>
              </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
