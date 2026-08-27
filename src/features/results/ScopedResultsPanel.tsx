import React, { memo, useCallback, useState } from 'react';
import { ChevronDown, ChevronUp, LoaderCircle, Search, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import type { Candidate, KISCandidate, VideoScopedResult } from '../../api/types';
import { ResultCard } from './ResultCard';

interface ScopedResultsPanelProps {
  queryId: string;
  videoId: string;
  /** Disable the deep-retrieve action when the parent query cannot run it. */
  isEnabled?: boolean;
}

const toCandidate = (c: KISCandidate): Candidate => {
  const candidateId = `${c.video_id}_${c.frame_id}`;
  return {
    candidate_id: candidateId,
    keyframe_id: candidateId,
    video_id: c.video_id,
    frame_id: c.frame_id,
    timestamp: c.timestamp ?? 0,
    source: c.source ?? 'visual',
    score: c.score,
    final_score: c.score,
    fused_score: c.fused_score ?? undefined,
    rrf_normalized_score: c.rrf_normalized_score ?? undefined,
    llm_score: c.llm_score ?? undefined,
    text_llm_score: c.text_llm_score ?? null,
    text_rerank_score: c.text_rerank_score ?? null,
    vlm_score: c.vlm_score ?? null,
    rerank_mode: c.rerank_mode ?? null,
    evidence: c.evidence,
    rank: c.rank ?? 1,
    image_path: c.image_path ?? undefined,
    thumbnail_url: c.thumbnail_url ?? undefined,
    metadata: c.metadata,
  };
};

const cacheLabel = (status: VideoScopedResult['cache_status']) => {
  if (status === 'hit') return { label: 'Từ cache', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  if (status === 'bypass') return { label: 'Làm mới', className: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: 'Mới', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
};

export const ScopedResultsPanel: React.FC<ScopedResultsPanelProps> = memo(({
  queryId,
  videoId,
  isEnabled = true,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoScopedResult | null>(null);
  const [showTrace, setShowTrace] = useState(false);

  const handleRetrieve = useCallback(async () => {
    if (!queryId || isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const scoped = await api.retrieveVideoScoped(queryId, videoId);
      setResult(scoped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chạy tìm sâu trong video.');
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }, [queryId, videoId, isLoading]);

  const badge = result ? cacheLabel(result.cache_status) : null;
  const trace = result?.trace;
  const hasScopedResults = result && result.results.length > 0;

  return (
    <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800">
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            Tìm sâu trong video này
          </span>
          {badge && (
            <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.className}`}>
              {badge.label}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleRetrieve}
          disabled={!isEnabled || isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
        >
          {isLoading ? (
            <>
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Đang tìm sâu…
            </>
          ) : (
            'Chạy tìm sâu'
          )}
        </button>
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!result && !error && !isLoading && (
        <p className="mt-2 text-[11px] text-slate-600">
          Chỉ xếp hạng các keyframe của {videoId}. Kết quả có rank riêng (trong video), không thay đổi kết quả toàn cục.
        </p>
      )}

      {result && !error && (
        <div className="mt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-slate-700">
              {hasScopedResults
                ? `${result.results.length} keyframe phù hợp nhất trong video`
                : result.trace.error
                  ? 'Không trả về kết quả do lỗi pipeline.'
                  : 'Không tìm thấy keyframe phù hợp trong video này.'}
            </p>
            {trace && (
              <button
                type="button"
                onClick={() => setShowTrace((v) => !v)}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {showTrace ? <ChevronUp className="h-3 w-3" aria-hidden="true" /> : <ChevronDown className="h-3 w-3" aria-hidden="true" />}
                {showTrace ? 'Ẩn trace' : 'Xem trace'}
              </button>
            )}
          </div>

          {hasScopedResults && (
            <>
              <RankTimeline result={result} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {result.results.map((candidate) => (
                <div key={`${candidate.video_id}_${candidate.frame_id}`} className="relative">
                  <ResultCard
                    candidate={toCandidate(candidate)}
                    isSelected={false}
                    onSelect={() => {}}
                    isDebugMode={false}
                  />
                  <span className="absolute left-2 top-2 z-10 rounded-md bg-violet-600/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                    Trong video
                  </span>
                </div>
              ))}
              </div>
            </>
          )}

          {showTrace && trace && (
            <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-white p-3 font-mono text-[10px] text-slate-600">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>cache: <strong>{trace.cache_status}</strong></span>
                <span>duration: <strong>{trace.duration_ms.toFixed(0)}ms</strong></span>
                <span>engines: <strong>{Object.keys(trace.candidate_counts.retrieved_by_engine).length}</strong></span>
                <span>retrieved: <strong>{Object.values(trace.candidate_counts.retrieved_by_engine).reduce((a, b) => a + b, 0)}</strong></span>
                <span>fused: <strong>{trace.candidate_counts.fused_unique_frames}</strong></span>
                <span>reranked: <strong>{trace.candidate_counts.reranked_frames}</strong></span>
                <span>rerank mode: <strong>{trace.rerank.mode}</strong></span>
              </div>
              {trace.engine_traces.length > 0 && (
                <ul className="space-y-1 border-t border-slate-100 pt-2">
                  {trace.engine_traces.map((et, idx) => (
                    <li key={idx} className="flex flex-wrap gap-x-3 gap-y-0.5">
                      <span className="font-semibold text-slate-800">{et.engine}</span>
                      <span>{et.retrieval_mode}</span>
                      {et.database && <span>{et.database}</span>}
                      <span>{et.engine_latency_ms?.toFixed(0)}ms</span>
                      <span>count={et.result_count}</span>
                      {et.fallback_reason && <span className="text-amber-600">{et.fallback_reason}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const formatTimeShort = (seconds?: number | null) => {
  if (seconds == null) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

/** Horizontal timeline placing each ranked frame at its timestamp in the video. */
const RankTimeline: React.FC<{ result: VideoScopedResult }> = memo(({ result }) => {
  const duration = result.video_duration_seconds ?? 0;
  if (duration <= 0 || result.results.length === 0) return null;
  const maxRank = Math.max(...result.results.map((c) => c.rank ?? 1));

  const rankColor = (rank: number) => {
    if (rank === 1) return 'bg-red-500';
    if (rank <= 3) return 'bg-orange-400';
    return 'bg-amber-300';
  };

  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5">
      <div className="mb-1 flex items-center justify-between font-mono text-[9px] text-slate-400">
        <span>0:00</span>
        <span className="font-semibold text-slate-500">Timeline · vị trí các frame theo thời gian</span>
        <span>{formatTimeShort(duration)}</span>
      </div>
      <div className="relative h-5 rounded-full bg-gradient-to-r from-blue-50 via-slate-100 to-blue-50">
        {result.results.map((c) => {
          const rank = c.rank ?? 1;
          const pct = Math.min(100, Math.max(0, ((c.timestamp ?? 0) / duration) * 100));
          const t = (rank - 1) / Math.max(1, maxRank - 1); // 0 = top, 1 = lowest
          const size = Math.max(10, 22 - 10 * t);
          const opacity = Math.max(0.35, 1 - 0.6 * t);
          return (
            <span
              key={`${c.video_id}_${c.frame_id}`}
              title={`#${rank} · ${formatTimeShort(c.timestamp)} (${pct.toFixed(0)}% video)`}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow ${rankColor(rank)}`}
              style={{ left: `${pct}%`, width: size, height: size, opacity }}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[9px] text-slate-500">
        {result.results.slice(0, 8).map((c) => {
          const rank = c.rank ?? 1;
          return (
            <span key={`${c.video_id}_${c.frame_id}`} className="inline-flex items-center gap-1">
              <span className={`inline-block h-2 w-2 rounded-full ${rankColor(rank)}`} />
              <span className="text-slate-700">#{rank}</span>
              <span>{formatTimeShort(c.timestamp)}</span>
            </span>
          );
        })}
        {result.results.length > 8 && (
          <span className="text-slate-400">+{result.results.length - 8} more</span>
        )}
      </div>
    </div>
  );
});
