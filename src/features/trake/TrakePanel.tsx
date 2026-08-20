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
      </div>
    </Panel>
  );
};
