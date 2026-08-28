import React, { useState } from 'react';
import { TRAKEResult, Candidate } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { EventTimeline } from './EventTimeline';
import { EventCandidate } from './EventCandidate';
import { Layers, Plus, CheckCircle2, AlertCircle } from 'lucide-react';

interface TrakePanelProps {
  result: TRAKEResult;
  candidates?: Candidate[];
  onSelectCandidate?: (candidate: Candidate) => void;
  onAddSequenceToSubmission?: (result: TRAKEResult) => void;
}

export const TrakePanel: React.FC<TrakePanelProps> = ({
  result,
  candidates = [],
  onSelectCandidate,
  onAddSequenceToSubmission,
}) => {
  const [selectedEventIndex, setSelectedEventIndex] = useState(0);

  // Generate candidates for frame_ids if matching ones are missing
  const frameCandidates: Candidate[] = result.frame_ids.map((fid, idx) => {
    const existing = candidates.find((c) => c.video_id === result.video_id && c.frame_id === fid);
    if (existing) return existing;
    return {
      candidate_id: `${result.video_id}_${fid}`,
      keyframe_id: `${result.video_id}/${fid.toString().padStart(4, '0')}`,
      video_id: result.video_id,
      frame_id: fid,
      timestamp: 0,
      score: 0,
      rank: idx + 1,
      source: 'visual',
      metadata: {
        task_type: 'TRAKE',
        event_index: idx + 1,
        score_available: false,
        timestamp_available: false,
      },
    };
  });

  const handleAddAllToSubmission = () => {
    onAddSequenceToSubmission?.(result);
  };

  // Ranked alternates from the v2 solver (best-in-top-k scoring makes every
  // extra distinct row free expected value).
  const sequences = result.sequences ?? [];
  const handleAddSequence = (seq: { video_id: string; frame_ids: number[] }) => {
    onAddSequenceToSubmission?.({
      ...result,
      video_id: seq.video_id,
      frame_ids: seq.frame_ids,
    });
  };
  const handleAddTopSequences = (count: number) => {
    sequences.slice(0, count).forEach(handleAddSequence);
  };

  const sourceBadgeVariant = (source: string): 'purple' | 'blue' | 'amber' | 'slate' => {
    if (source === 'dp') return 'purple';
    if (source === 'dp_alt') return 'blue';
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
          <Button size="xs" variant="primary" onClick={handleAddAllToSubmission} disabled={result.frame_ids.length === 0}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            Thêm Tất Cả Vào Nộp Bài ({result.frame_ids.length})
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Header Summary */}
        <div className="p-3 bg-purple-50/50 border border-purple-100 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono">
            <span className="text-slate-500 font-sans">Video ID:</span>
            <span className="font-semibold text-purple-900 bg-purple-100 px-2 py-0.5 rounded">
              {result.video_id}
            </span>
          </div>
          <div className={`flex items-center gap-2 ${result.frame_ids.length > 0 ? 'text-purple-800' : 'text-amber-700'}`}>
            {result.frame_ids.length > 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="h-4 w-4" />}
            <span>{result.frame_ids.length > 0 ? `Phát hiện chuỗi ${result.frame_ids.length} sự kiện theo thời gian` : 'Không tìm thấy chuỗi sự kiện phù hợp'}</span>
          </div>
        </div>

        {result.frame_ids.length > 0 ? <>
          {/* Timeline Visualization */}
          <EventTimeline
          frameIds={result.frame_ids}
          videoId={result.video_id}
          candidates={frameCandidates}
          activeIndex={selectedEventIndex}
          onSelectEvent={(idx) => setSelectedEventIndex(idx)}
          />

        {/* Event Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {result.frame_ids.map((frameId, idx) => {
            const cand = frameCandidates[idx];
            return (
              <EventCandidate
                key={`${frameId}-${idx}`}
                eventIndex={idx}
                frameId={frameId}
                videoId={result.video_id}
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

        {/* Ranked answer sequences (TRAKE v2) */}
        {sequences.length > 0 && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
              <div className="text-xs font-semibold text-slate-600">
                Danh Sách Xếp Hạng ({sequences.length} phương án)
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
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {sequences.map((seq, idx) => (
                <div
                  key={`${seq.video_id}-${seq.frame_ids.join('-')}`}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                >
                  <span className="w-8 text-right font-mono text-slate-400">#{idx + 1}</span>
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
                  <Button size="xs" variant="ghost" onClick={() => handleAddSequence(seq)}>
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
};
