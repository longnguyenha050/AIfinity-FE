import React, { useEffect, useMemo, useState } from 'react';
import { TRAKEResult, TRAKESequence, Candidate, FpsMap } from '../../api/types';
import { api } from '../../api/client';
import { Panel } from '../../components/Panel';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { EventTimeline } from './EventTimeline';
import { EventCandidate } from './EventCandidate';
import { Layers, Plus, CheckCircle2, AlertCircle, ArrowUp } from 'lucide-react';

interface TrakePanelProps {
  result: TRAKEResult;
  candidates?: Candidate[];
  fpsMap?: FpsMap | null;
  onSelectCandidate?: (candidate: Candidate) => void;
  onAddSequenceToSubmission?: (result: TRAKEResult) => void;
}

// Rows built from indexed keyframes; anything else (refine/judge/hedge) sits
// between keyframes and is served from the source video or its nearest frame.
const EXACT_KEYFRAME_SOURCES = new Set(['dp', 'dp_alt', 'lineup', 'vote']);

export const TrakePanel: React.FC<TrakePanelProps> = ({
  result,
  candidates = [],
  fpsMap,
  onSelectCandidate,
  onAddSequenceToSubmission,
}) => {
  const [selectedEventIndex, setSelectedEventIndex] = useState(0);
  const [resolvedCandidates, setResolvedCandidates] = useState<Record<number, Candidate>>({});
  // Which ranked row the timeline and event cards show. The solver's top-1
  // is only its best guess: the true video often sits at rank 2-5, so the
  // operator must be able to inspect every row's frames, not just the first.
  const [activeIndex, setActiveIndex] = useState(0);

  const sequences = useMemo(() => result.sequences ?? [], [result]);

  useEffect(() => {
    setActiveIndex(0);
    setSelectedEventIndex(0);
  }, [result]);

  const viewed: TRAKESequence = useMemo(() => (
    sequences[activeIndex] ?? {
      video_id: result.video_id,
      frame_ids: result.frame_ids,
      score: 0,
      source: 'vote',
      event_coverage: 0,
    }
  ), [sequences, activeIndex, result]);
  const viewedRank = sequences.length > 0 ? activeIndex + 1 : 1;
  const trakeFps = fpsMap?.[viewed.video_id]?.fps ?? 25;
  const exactKeyframe = EXACT_KEYFRAME_SOURCES.has(viewed.source);

  useEffect(() => {
    let cancelled = false;
    setResolvedCandidates({});
    void Promise.all(viewed.frame_ids.map(async (frameId, index) => {
      const existing = candidates.find(
        (candidate) => candidate.video_id === viewed.video_id && candidate.frame_id === frameId
      );
      if (existing?.metadata?.keyframe_index != null) return existing;
      try {
        const detail = await api.getKeyframeDetail(viewed.video_id, frameId);
        if (detail.keyframe_index == null || detail.metadata?.exact_metadata_match === false) return null;
        return {
          ...(existing ?? {
            candidate_id: `${viewed.video_id}_${frameId}`,
            keyframe_id: detail.keyframe_id,
            video_id: viewed.video_id,
            frame_id: frameId,
            score: 0,
            rank: index + 1,
            source: 'visual',
          }),
          timestamp: detail.timestamp,
          image_path: detail.image_url,
          thumbnail_url: detail.image_url,
          metadata: {
            ...(existing?.metadata ?? {}),
            ...detail.metadata,
            keyframe_index: detail.keyframe_index,
            exact_keyframe: true,
            timestamp_available: true,
            score_available: false,
          },
        } satisfies Candidate;
      } catch {
        return null;
      }
    })).then((resolved) => {
      if (cancelled) return;
      setResolvedCandidates(Object.fromEntries(
        resolved.filter((candidate): candidate is Candidate => candidate != null)
          .map((candidate) => [candidate.frame_id, candidate])
      ));
    });
    return () => { cancelled = true; };
  }, [candidates, viewed]);

  // Generate candidates for frame_ids if matching ones are missing
  const frameCandidates: Candidate[] = viewed.frame_ids.map((fid, idx) => {
    const resolved = resolvedCandidates[fid];
    if (resolved) return resolved;
    const existing = candidates.find((c) => c.video_id === viewed.video_id && c.frame_id === fid);
    if (existing?.metadata?.keyframe_index != null) return existing;
    return {
      candidate_id: `${viewed.video_id}_${fid}`,
      keyframe_id: `${viewed.video_id}/${fid.toString().padStart(4, '0')}`,
      video_id: viewed.video_id,
      frame_id: fid,
      timestamp: fid / trakeFps,
      score: 0,
      rank: idx + 1,
      source: 'visual',
      metadata: {
        task_type: 'TRAKE',
        event_index: idx + 1,
        score_available: false,
        timestamp_available: true,
        fps: trakeFps,
        trake_frame_source: viewed.source,
        exact_keyframe: exactKeyframe,
      },
    };
  });

  // Ranked alternates from the v2 solver (best-in-top-k scoring makes every
  // extra distinct row free expected value).
  const handleAddSequence = (seq: { video_id: string; frame_ids: number[] }) => {
    onAddSequenceToSubmission?.({
      ...result,
      video_id: seq.video_id,
      frame_ids: seq.frame_ids,
    });
  };
  const handleAddViewed = () => handleAddSequence(viewed);
  const handleAddTopSequences = (count: number) => {
    sequences.slice(0, count).forEach(handleAddSequence);
  };

  const sourceBadgeVariant = (source: string): 'purple' | 'blue' | 'amber' | 'slate' => {
    if (source === 'dp' || source === 'refine') return 'purple';
    if (source === 'dp_alt' || source === 'judge') return 'blue';
    if (source === 'hedge') return 'amber';
    return 'slate';
  };

  return (
    <Panel
      title={
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-purple-600" />
          <span>TRAKE Workflow — Chuỗi Sự Kiện Theo Thời Gian</span>
          <Badge variant="purple">TRAKE Task</Badge>
        </div>
      }
      action={
        <div className="flex items-center gap-2">
          <Button size="xs" variant="primary" onClick={handleAddViewed} disabled={viewed.frame_ids.length === 0}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            Thêm Phương Án #{viewedRank} Vào Nộp Bài ({viewed.frame_ids.length})
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Header Summary */}
        <div className="p-3 bg-purple-50/50 border border-purple-100 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono">
            <span className="text-slate-500 font-sans">Video ID:</span>
            <span className="font-semibold text-purple-900 bg-purple-100 px-2 py-0.5 rounded" data-testid="trake-viewed-video">
              {viewed.video_id}
            </span>
            <Badge variant={sourceBadgeVariant(viewed.source)} size="sm">
              #{viewedRank} · {viewed.source}
            </Badge>
            {activeIndex > 0 && (
              <Button size="xs" variant="ghost" onClick={() => setActiveIndex(0)}>
                <ArrowUp className="w-3 h-3 mr-1" />
                Về top 1
              </Button>
            )}
          </div>
          <div className={`flex items-center gap-2 ${viewed.frame_ids.length > 0 ? 'text-purple-800' : 'text-amber-700'}`}>
            {viewed.frame_ids.length > 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="h-4 w-4" />}
            <span>{viewed.frame_ids.length > 0 ? `Phát hiện chuỗi ${viewed.frame_ids.length} sự kiện theo thời gian` : 'Không tìm thấy chuỗi sự kiện phù hợp'}</span>
          </div>
        </div>

        {viewed.frame_ids.length > 0 ? <>
          {/* Timeline Visualization */}
          <EventTimeline
          frameIds={viewed.frame_ids}
          videoId={viewed.video_id}
          candidates={frameCandidates}
          activeIndex={selectedEventIndex}
          onSelectEvent={(idx) => setSelectedEventIndex(idx)}
          />

        {/* Event Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {viewed.frame_ids.map((frameId, idx) => {
            const cand = frameCandidates[idx];
            return (
              <EventCandidate
                key={`${viewed.video_id}-${frameId}-${idx}`}
                eventIndex={idx}
                frameId={frameId}
                videoId={viewed.video_id}
                candidate={cand}
                isSelected={idx === selectedEventIndex}
                onSelect={() => {
                  setSelectedEventIndex(idx);
                  if (cand) onSelectCandidate?.(cand);
                }}
                onAddToSubmission={undefined}
              />
            );
          })}
          </div>
        </> : null}

        {/* Ranked answer sequences (TRAKE v2) — click a row to inspect it */}
        {sequences.length > 0 && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
              <div className="text-xs font-semibold text-slate-600">
                Danh Sách Xếp Hạng ({sequences.length} phương án) — bấm một dòng để xem khung hình
              </div>
              <div className="flex items-center gap-1.5">
                <Button size="xs" variant="secondary" onClick={() => handleAddTopSequences(20)}>
                  <Plus className="w-3 h-3 mr-1" />
                  Thêm Top 20
                </Button>
                <Button size="xs" variant="secondary" onClick={() => handleAddTopSequences(sequences.length)}>
                  <Plus className="w-3 h-3 mr-1" />
                  Thêm Tất Cả
                </Button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {sequences.map((seq, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={`${seq.video_id}-${seq.frame_ids.join('-')}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isActive}
                    aria-label={`Xem phương án #${idx + 1}: ${seq.video_id}`}
                    onClick={() => setActiveIndex(idx)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setActiveIndex(idx);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer border-l-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
                      isActive
                        ? 'bg-purple-50 border-purple-500'
                        : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-8 text-right font-mono ${isActive ? 'text-purple-700 font-semibold' : 'text-slate-400'}`}>#{idx + 1}</span>
                    <span className="font-mono font-semibold text-purple-900">{seq.video_id}</span>
                    <span className="font-mono text-slate-600 truncate flex-1">
                      {seq.frame_ids.join(', ')}
                    </span>
                    <Badge variant={sourceBadgeVariant(seq.source)} size="sm">
                      {seq.source}
                    </Badge>
                    <span
                      className="font-mono text-slate-400"
                      title="Số sự kiện tìm thấy video này (bằng chứng đa sự kiện)"
                    >
                      {seq.event_coverage}ev
                    </span>
                    {seq.validation_score != null && (
                      <span
                        className="font-mono text-emerald-600"
                        title="Điểm LLM xác thực chuỗi (0-10)"
                      >
                        ✓{seq.validation_score.toFixed(1)}
                      </span>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      aria-label={`Thêm phương án #${idx + 1} vào nộp bài`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddSequence(seq);
                      }}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
};
