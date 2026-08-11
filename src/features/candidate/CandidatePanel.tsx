import React, { useState } from 'react';
import { Candidate } from '../../api/types';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/Button';
import { Tabs } from '../../components/Tabs';
import { ScoreBreakdown } from '../results/ScoreBreakdown';
import { SurroundingFrames } from './SurroundingFrames';
import { getYouTubeVideoId } from '../../utils/youtube';
import { X, Check } from 'lucide-react';

interface CandidatePanelProps {
  candidate: Candidate;
  onClose: () => void;
  onSelectFrame: (vid: string, fid: number) => void;
  onAddToSubmission: (cand: Candidate) => void;
  isSubmitted: boolean;
}

export const CandidatePanel: React.FC<CandidatePanelProps> = ({
  candidate,
  onClose,
  onSelectFrame,
  onAddToSubmission,
  isSubmitted,
}) => {
  const [activeTab, setActiveTab] = useState<'scores' | 'caption' | 'ocr' | 'asr' | 'objects'>('scores');

  const formatTime = (seconds?: number | null) => {
    if (seconds == null) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;
  const watchUrl = typeof candidate.metadata?.watch_url === 'string' ? candidate.metadata.watch_url : undefined;
  const youtubeId = getYouTubeVideoId(watchUrl);
  const startTime = Math.floor(candidate.timestamp ?? 0);
  const tabsList = [
    { id: 'scores', label: 'Score Breakdown' },
    { id: 'caption', label: 'Caption Text' },
    { id: 'ocr', label: 'OCR Text' },
    { id: 'asr', label: 'ASR Audio' },
    { id: 'objects', label: 'Detected Objects' },
  ];

  return (
    <Panel
      title={
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-slate-900">
            {candidate.video_id}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-mono text-xs text-slate-600">
            Frame #{candidate.frame_id}
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-xs text-slate-500 font-mono">
            {formatTime(candidate.timestamp)}
          </span>
        </div>
      }
      action={
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant={isSubmitted ? 'secondary' : 'primary'}
            onClick={() => onAddToSubmission(candidate)}
          >
            <Check className="w-3.5 h-3.5 mr-1" />
            {isSubmitted ? 'Đã trong Nộp bài' : 'Thêm vào Nộp bài'}
          </Button>
          <Button size="xs" variant="ghost" onClick={onClose}>
            <X className="w-4 h-4 text-slate-500" />
          </Button>
        </div>
      }
      bodyClassName="p-0 overflow-hidden"
    >
      <div className="flex flex-col space-y-0 divide-y divide-slate-200">
        {/* Top Split Layout: High-Res Keyframe Preview + Compact Meta */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50">
          {/* Main Preview: YouTube Video Player or Keyframe Image */}
          <div className="relative aspect-video bg-slate-900 rounded-lg overflow-hidden border border-slate-200 shadow-sm flex items-center justify-center">
            {youtubeId ? (
              <iframe
                key={`${youtubeId}_${startTime}`}
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}?start=${startTime}&autoplay=1&controls=1`}
                title={`YouTube video player - ${candidate.video_id}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full rounded-lg border border-slate-200"
              />
            ) : (
              <img
                src={
                  candidate.image_path ||
                  `https://picsum.photos/seed/${candidate.video_id}_${candidate.frame_id}/640/360`
                }
                alt={`${candidate.video_id}_${candidate.frame_id}`}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://placehold.co/640x360/0f172a/94a3b8?text=Keyframe+Image';
                }}
              />
            )}
          </div>

          {/* Quick Metrics & Metadata Card */}
          <div className="space-y-3 flex flex-col justify-between">
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 font-mono">
                <span className="text-slate-500">Overall Score:</span>
                <span className="font-bold text-blue-600 text-sm">
                  {(finalScore * 100).toFixed(1)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div>
                  <span className="text-slate-400 block text-[10px]">RANK:</span>
                  <span className="text-slate-900 font-medium">#{candidate.rank || 1}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">SOURCE:</span>
                  <span className="text-slate-900 font-medium capitalize">
                    {candidate.source || 'visual'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 bg-white border border-slate-200 rounded-lg p-3">
              <span className="font-semibold text-slate-700 block mb-1">
                Hotkeys gợi ý:
              </span>
              <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">A</kbd> Nộp bài
                <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">R</kbd> Loại bỏ
                <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">←/→</kbd> Khung lân cận
                <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">Esc</kbd> Đóng
              </div>
            </div>
          </div>
        </div>

        {/* Surrounding Keyframe Navigation (Section 18) */}
        <div className="p-4 bg-white">
          <SurroundingFrames
            videoId={candidate.video_id}
            frameId={candidate.frame_id}
            onSelectFrame={onSelectFrame}
          />
        </div>

        {/* Tabbed Metadata & Detailed Score Breakdown */}
        <div className="p-4 bg-white space-y-3">
          <Tabs
            tabs={tabsList}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as 'scores' | 'caption' | 'ocr' | 'asr' | 'objects')}
            size="sm"
          />

          <div className="pt-2 min-h-[160px]">
            {activeTab === 'scores' && <ScoreBreakdown candidate={candidate} />}

            {activeTab === 'caption' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans leading-relaxed text-slate-700">
                {String(
                  candidate.metadata?.caption ||
                    'Cảnh quay mô tả người di chuyển trong môi trường công cộng với các chi tiết màu sắc tương phản rõ nét.'
                )}
              </div>
            )}

            {activeTab === 'ocr' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800">
                {String(candidate.metadata?.ocr_text || 'Không ghi nhận văn bản OCR hiển thị trên màn hình.')}
              </div>
            )}

            {activeTab === 'asr' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans text-slate-700 italic">
                {String(candidate.metadata?.asr_transcript || 'Không ghi nhận giọng nói ASR trong phân đoạn âm thanh này.')}
              </div>
            )}

            {activeTab === 'objects' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono flex flex-wrap gap-1.5">
                {(candidate.metadata?.detected_objects as string[])?.map((obj, i) => (
                  <span key={i} className="px-2 py-1 bg-white border border-slate-200 rounded text-slate-700">
                    {obj}
                  </span>
                )) || (
                  <span className="text-slate-500">person, bicycle, backpack, traffic_light, car</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
};
