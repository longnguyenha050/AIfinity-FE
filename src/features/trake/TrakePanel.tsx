import React, { useState } from 'react';
import { TRAKEResult, Candidate } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { EventTimeline } from './EventTimeline';
import { EventCandidate } from './EventCandidate';
import { Layers, Plus, CheckCircle2, Download } from 'lucide-react';

interface TrakePanelProps {
  result: TRAKEResult;
  candidates?: Candidate[];
  onSelectCandidate?: (candidate: Candidate) => void;
  onAddCandidateToSubmission?: (candidate: Candidate) => void;
}

export const TrakePanel: React.FC<TrakePanelProps> = ({
  result,
  candidates = [],
  onSelectCandidate,
  onAddCandidateToSubmission,
}) => {
  const [selectedEventIndex, setSelectedEventIndex] = useState(0);

  // Generate candidates for frame_ids if matching ones are missing
  const frameCandidates: Candidate[] = result.frame_ids.map((fid, idx) => {
    const existing = candidates.find((c) => c.frame_id === fid);
    if (existing) return existing;
    return {
      candidate_id: `${result.video_id}_${fid}`,
      keyframe_id: `${result.video_id}/${fid.toString().padStart(4, '0')}`,
      video_id: result.video_id,
      frame_id: fid,
      timestamp: fid / 25.0,
      image_url: `https://picsum.photos/seed/${result.video_id}_${fid}/320/180`,
      score: 0.95 - idx * 0.05,
      fused_score: 0.9 - idx * 0.04,
      vlm_score: 0.92 - idx * 0.03,
      rank: idx + 1,
      source: 'visual',
      metadata: {
        task_type: 'TRAKE',
        event_index: idx + 1,
      },
    };
  });

  const handleAddAllToSubmission = () => {
    frameCandidates.forEach((cand) => {
      onAddCandidateToSubmission?.(cand);
    });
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
          <Button size="xs" variant="primary" onClick={handleAddAllToSubmission}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            Thêm Tất Cả Vào Nộp Bài ({result.frame_ids.length})
          </Button>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => {
              const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(result, null, 2));
              const downloadAnchor = document.createElement('a');
              downloadAnchor.setAttribute('href', dataStr);
              downloadAnchor.setAttribute('download', `trake_${result.video_id}.json`);
              document.body.appendChild(downloadAnchor);
              downloadAnchor.click();
              downloadAnchor.remove();
            }}
          >
            <Download className="w-3.5 h-3.5 mr-1" /> Export TRAKE JSON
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
          <div className="flex items-center gap-2 text-purple-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Phát hiện thành công chuỗi {result.frame_ids.length} sự kiện theo thời gian</span>
          </div>
        </div>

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
                key={frameId}
                eventIndex={idx}
                frameId={frameId}
                videoId={result.video_id}
                candidate={cand}
                isSelected={idx === selectedEventIndex}
                onSelect={() => {
                  setSelectedEventIndex(idx);
                  if (cand) onSelectCandidate?.(cand);
                }}
                onAddToSubmission={() => {
                  if (cand) onAddCandidateToSubmission?.(cand);
                }}
              />
            );
          })}
        </div>
      </div>
    </Panel>
  );
};
