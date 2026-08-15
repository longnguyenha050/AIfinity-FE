import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Candidate } from '../../api/types';
import { Button } from '../../components/Button';
import { Panel } from '../../components/Panel';
import { Tabs } from '../../components/Tabs';
import { getYouTubeVideoId } from '../../utils/youtube';
import { ScoreBreakdown } from '../results/ScoreBreakdown';
import { SurroundingFrames } from './SurroundingFrames';

interface CandidatePanelProps {
  candidate: Candidate;
  onClose: () => void;
  onSelectFrame: (vid: string, fid: number) => void;
  onAddToSubmission: (cand: Candidate) => void;
  isSubmitted: boolean;
}

const formatTime = (seconds?: number | null) => {
  if (seconds == null) return '--:--';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds % 1) * 100);
  return `${minutes.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`;
};

export const CandidatePanel: React.FC<CandidatePanelProps> = ({
  candidate,
  onClose,
  onSelectFrame,
  onAddToSubmission,
  isSubmitted,
}) => {
  const [activeTab, setActiveTab] = useState<
    'scores' | 'caption' | 'ocr' | 'asr' | 'objects'
  >('scores');

  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;
  const watchUrl =
    typeof candidate.metadata?.watch_url === 'string'
      ? candidate.metadata.watch_url
      : undefined;
  const youtubeId = getYouTubeVideoId(watchUrl);
  const startTime = Math.floor(candidate.timestamp ?? 0);
  const tabs = [
    { id: 'scores', label: 'Điểm số' },
    { id: 'caption', label: 'Mô tả' },
    { id: 'ocr', label: 'Văn bản OCR' },
    { id: 'asr', label: 'Âm thanh ASR' },
    { id: 'objects', label: 'Vật thể' },
  ];

  return (
    <Panel
      title={
        <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
          <span className="truncate font-mono text-xs font-semibold text-slate-900">
            {candidate.video_id}
          </span>
          <span className="hidden text-slate-300 sm:inline">·</span>
          <span className="truncate font-mono text-[11px] font-normal text-slate-500 sm:text-xs">
            Khung {candidate.frame_id} · {formatTime(candidate.timestamp)}
          </span>
        </div>
      }
      action={
        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            size="sm"
            variant={isSubmitted ? 'secondary' : 'primary'}
            disabled={isSubmitted}
            onClick={() => onAddToSubmission(candidate)}
            className="h-11 sm:h-8"
          >
            <Check className="h-3.5 w-3.5" />
            <span className="sm:hidden">{isSubmitted ? 'Đã thêm' : 'Thêm'}</span>
            <span className="hidden sm:inline">
              {isSubmitted ? 'Đã thêm vào nộp bài' : 'Thêm vào nộp bài'}
            </span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            aria-label="Đóng phần xem kết quả"
            title="Đóng"
            className="h-11 w-11 px-0 sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4 text-slate-500" />
          </Button>
        </div>
      }
      bodyClassName="p-0 overflow-hidden"
    >
      <div className="divide-y divide-slate-200">
        <div className="grid grid-cols-1 gap-3 bg-slate-50 p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(14rem,1fr)] lg:gap-4">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-900 shadow-sm">
            {youtubeId ? (
              <iframe
                key={`${youtubeId}_${startTime}`}
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}?start=${startTime}&autoplay=1&controls=1`}
                title={`Trình phát YouTube - ${candidate.video_id}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full"
              />
            ) : (
              <div className="relative h-full w-full">
                <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-slate-400">
                  Chưa có ảnh khung hình
                </div>
                {candidate.image_path && (
                  <img
                    src={candidate.image_path}
                    alt={`Khung ${candidate.frame_id} của ${candidate.video_id}`}
                    className="relative h-full w-full object-cover"
                    onError={(event) => event.currentTarget.classList.add('hidden')}
                  />
                )}
              </div>
            )}
          </div>

          <div className="self-start rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex items-end justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-medium text-slate-500">Điểm tổng</span>
              <span className="font-mono text-2xl font-bold text-blue-600">
                {(finalScore * 100).toFixed(1)}%
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3 pt-3 text-xs">
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Xếp hạng
                </dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">
                  #{candidate.rank || 1}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Nguồn
                </dt>
                <dd className="mt-1 font-medium capitalize text-slate-900">
                  {candidate.source || 'visual'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-4">
          <SurroundingFrames
            videoId={candidate.video_id}
            frameId={candidate.frame_id}
            onSelectFrame={onSelectFrame}
          />
        </div>

        <div className="space-y-3 bg-white p-3 sm:p-4">
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) =>
              setActiveTab(id as 'scores' | 'caption' | 'ocr' | 'asr' | 'objects')
            }
            size="sm"
          />

          <div className="min-h-[120px] pt-2">
            {activeTab === 'scores' && <ScoreBreakdown candidate={candidate} />}
            {activeTab === 'caption' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {String(candidate.metadata?.caption || 'Chưa có mô tả cho khung hình này.')}
              </div>
            )}
            {activeTab === 'ocr' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                {String(candidate.metadata?.ocr_text || 'Không ghi nhận văn bản OCR.')}
              </div>
            )}
            {activeTab === 'asr' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs italic text-slate-700">
                {String(candidate.metadata?.asr_transcript || 'Không ghi nhận giọng nói ASR.')}
              </div>
            )}
            {activeTab === 'objects' && (
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
                {(candidate.metadata?.detected_objects as string[])?.length ? (
                  (candidate.metadata?.detected_objects as string[]).map((object) => (
                    <span
                      key={object}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                    >
                      {object}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">Chưa ghi nhận vật thể.</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
};
