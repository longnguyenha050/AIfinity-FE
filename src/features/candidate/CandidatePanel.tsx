import React, { useState } from 'react';
import { Check, Copy, Image as ImageIcon, Tv, X } from 'lucide-react';
import { getKeyframeImageUrl, withFreshKeyframeImageUrl } from '../../api/client';
import { Candidate, CaptionExtract, ObjectExtract, OCRExtract } from '../../api/types';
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
  onAddToSubmission?: (cand: Candidate) => void;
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
    'scores' | 'caption' | 'ocr' | 'objects' | 'metadata'
  >('scores');
  const [previewMode, setPreviewMode] = useState<'frame' | 'youtube'>('frame');
  const [copiedOcr, setCopiedOcr] = useState(false);
  const finalScore = candidate.final_score ?? candidate.fused_score ?? candidate.score;
  const scoreAvailable = candidate.metadata?.score_available !== false;
  const timestampAvailable = candidate.metadata?.timestamp_available !== false;
  const watchUrl =
    typeof candidate.metadata?.watch_url === 'string'
      ? candidate.metadata.watch_url
      : undefined;
  const youtubeId = getYouTubeVideoId(watchUrl);

  const tabs = [
    { id: 'scores', label: 'Điểm số' },
    { id: 'caption', label: 'Mô tả' },
    { id: 'ocr', label: 'Văn bản OCR' },
    { id: 'objects', label: 'Vật thể' },
    { id: 'metadata', label: 'Metadata & DB' },
  ];

  // Extract structured caption data safely
  const rawCaption = candidate.metadata?.caption;
  const captionObj: CaptionExtract =
    typeof rawCaption === 'object' && rawCaption !== null
      ? (rawCaption as CaptionExtract)
      : typeof rawCaption === 'string'
        ? { caption: rawCaption }
        : {};

  const mainCaptionText = captionObj.caption || 'Chưa có mô tả chính cho khung hình này.';
  const sceneList = Array.isArray(captionObj.scene)
    ? captionObj.scene.filter((s): s is string => typeof s === 'string')
    : typeof captionObj.scene === 'string'
      ? [captionObj.scene]
      : [];
  const actionsList = Array.isArray(captionObj.actions)
    ? captionObj.actions.filter((a): a is string => typeof a === 'string')
    : typeof captionObj.actions === 'string'
      ? [captionObj.actions]
      : [];
  const relationsList = Array.isArray(captionObj.relations)
    ? captionObj.relations.filter((r): r is string => typeof r === 'string')
    : typeof captionObj.relations === 'string'
      ? [captionObj.relations]
      : [];
  const uniqueCluesList = Array.isArray(captionObj.unique_clues)
    ? captionObj.unique_clues.filter((c): c is string => typeof c === 'string')
    : typeof captionObj.unique_clues === 'string'
      ? [captionObj.unique_clues]
      : [];

  // Extract structured OCR data safely
  const rawOcr = candidate.metadata?.ocr ?? candidate.metadata?.ocr_text;
  const ocrObj: OCRExtract =
    typeof rawOcr === 'object' && rawOcr !== null
      ? (rawOcr as OCRExtract)
      : typeof rawOcr === 'string'
        ? { ocr_concat: rawOcr }
        : {};

  let ocrConcatText = ocrObj.ocr_concat || '';
  if (!ocrConcatText && Array.isArray(ocrObj.texts)) {
    ocrConcatText = ocrObj.texts.join(' ');
  }
  if (!ocrConcatText && Array.isArray(ocrObj.detections)) {
    ocrConcatText = ocrObj.detections.map((d) => d.text).filter(Boolean).join(' ');
  }

  // Extract structured Object data safely
  const rawObject = candidate.metadata?.object ?? candidate.metadata?.detected_objects;
  const objectObj: ObjectExtract =
    typeof rawObject === 'object' && rawObject !== null
      ? (rawObject as ObjectExtract)
      : Array.isArray(rawObject)
        ? { objects_list: rawObject.filter((o): o is string => typeof o === 'string') }
        : {};

  const detectedObjectsList = Array.isArray(objectObj.objects_list)
    ? objectObj.objects_list.filter((o): o is string => typeof o === 'string')
    : [];

  const handleCopyOcr = () => {
    if (!ocrConcatText) return;
    navigator.clipboard.writeText(ocrConcatText);
    setCopiedOcr(true);
    setTimeout(() => setCopiedOcr(false), 2000);
  };

  return (
    <Panel
      title={
        <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
          <span className="truncate font-mono text-xs font-semibold text-slate-900">
            {candidate.video_id}
          </span>
          <span className="hidden text-slate-300 sm:inline">·</span>
          <span className="truncate font-mono text-[11px] font-normal text-slate-500 sm:text-xs">
            Khung {candidate.frame_id}{timestampAvailable ? ` · ${formatTime(candidate.timestamp)}` : ''}
          </span>
        </div>
      }
      action={
        <div className="flex items-center gap-1 sm:gap-2">
          {onAddToSubmission ? (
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
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="h-11 px-2 sm:h-8"
            title="Đóng panel chi tiết (Phím Esc)"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      <div className="divide-y divide-slate-200">
        <div className="grid grid-cols-1 gap-3 bg-slate-50 p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(14rem,1fr)] lg:gap-4">
          <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-900 shadow-sm">
            {previewMode === 'youtube' && youtubeId ? (
              <iframe
                title={`Khung ${candidate.frame_id} của video ${candidate.video_id}`}
                src={`https://www.youtube.com/embed/${youtubeId}?start=${Math.floor(candidate.timestamp || 0)}&autoplay=1`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="relative h-full w-full">
                <img
                  src={
                    withFreshKeyframeImageUrl(candidate.thumbnail_url ||
                    (candidate.image_path?.startsWith('http://') || candidate.image_path?.startsWith('https://')
                      ? candidate.image_path
                      : getKeyframeImageUrl(
                          candidate.video_id,
                          candidate.frame_id,
                          candidate.metadata?.keyframe_index
                        )))
                  }
                  alt={`Khung ${candidate.frame_id} của ${candidate.video_id}`}
                  width={960}
                  height={540}
                  className="h-full w-full object-contain"
                  onError={(e) => {
                    // Browser normalizes `img.src` to an absolute URL. Compare
                    // normalized URLs so a failed local keyframe URL is never
                    // assigned to itself repeatedly (which would hammer the API).
                    const fallback = new URL(
                      getKeyframeImageUrl(
                        candidate.video_id,
                        candidate.frame_id,
                        candidate.metadata?.keyframe_index
                      ),
                      window.location.href
                    ).href;
                    if (e.currentTarget.src !== fallback) {
                      e.currentTarget.src = fallback;
                    } else {
                      e.currentTarget.onerror = null;
                    }
                  }}
                />
              </div>
            )}

            {youtubeId && (
              <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/70 p-1 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setPreviewMode('frame')}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    previewMode === 'frame'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  Ảnh khung hình
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('youtube')}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    previewMode === 'youtube'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Tv className="h-3 w-3" />
                  YouTube ({formatTime(candidate.timestamp)})
                </button>
              </div>
            )}
          </div>

          <div className="self-start rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex items-end justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-medium text-slate-500">Điểm tổng</span>
              <span className="font-mono text-2xl font-bold text-blue-600">
                {scoreAvailable ? `${(finalScore * 100).toFixed(1)}%` : '—'}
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
                  {candidate.metadata?.retrieval_backend || candidate.source || 'visual'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-4">
          <SurroundingFrames
            videoId={candidate.video_id}
            frameId={candidate.frame_id}
            keyframeIndex={candidate.metadata?.keyframe_index}
            onSelectFrame={onSelectFrame}
          />
        </div>

        <div className="space-y-3 bg-white p-3 sm:p-4">
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) =>
              setActiveTab(id as 'scores' | 'caption' | 'ocr' | 'objects' | 'metadata')
            }
            size="sm"
          />

          <div className="min-h-[140px] pt-2">
            {activeTab === 'scores' && <ScoreBreakdown candidate={candidate} />}

            {activeTab === 'caption' && (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 font-medium">
                  {mainCaptionText}
                </div>

                {sceneList.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Bối cảnh (Scene)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {sceneList.map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] text-blue-700"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {actionsList.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Hành động (Actions)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {actionsList.map((a, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] text-emerald-700"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {uniqueCluesList.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Dấu hiệu đặc biệt (Unique Clues)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {uniqueCluesList.map((c, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] text-amber-800"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {relationsList.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Mối quan hệ (Relations)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {relationsList.map((r, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] text-purple-700"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'ocr' && (
              <div className="space-y-3">
                {ocrConcatText ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        Văn bản nhận diện (OCR Concat)
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyOcr}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedOcr ? 'Đã sao chép' : 'Sao chép văn bản'}</span>
                      </button>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 leading-relaxed">
                      {ocrConcatText}
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-400">
                    Không ghi nhận văn bản OCR cho khung hình này.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'objects' && (
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Danh sách vật thể phát hiện
                </span>
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
                  {detectedObjectsList.length > 0 ? (
                    detectedObjectsList.map((object, idx) => (
                      <span
                        key={idx}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-800 shadow-2xs font-medium"
                      >
                        {object}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">Chưa ghi nhận vật thể nào.</span>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'metadata' && (
              <div className="space-y-3 font-mono text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                  <div>
                    <span className="text-slate-400">video_id:</span> {candidate.video_id}
                  </div>
                  <div>
                    <span className="text-slate-400">frame_id:</span> {candidate.frame_id}
                  </div>
                  <div>
                    <span className="text-slate-400">timestamp:</span> {timestampAvailable ? `${candidate.timestamp}s` : '—'}
                  </div>
                  <div>
                    <span className="text-slate-400">retrieval_backend:</span>{' '}
                    <span className="font-semibold text-blue-600">
                      {candidate.metadata?.retrieval_backend || candidate.source}
                    </span>
                  </div>
                  {candidate.metadata?.embedding_model && (
                    <div>
                      <span className="text-slate-400">embedding_model:</span>{' '}
                      {candidate.metadata.embedding_model}
                    </div>
                  )}
                  {candidate.metadata?.embedding_mode && (
                    <div>
                      <span className="text-slate-400">embedding_mode:</span>{' '}
                      <span className={candidate.metadata.embedding_mode === 'fake' ? 'text-amber-600 font-semibold' : 'text-emerald-600'}>
                        {candidate.metadata.embedding_mode}
                      </span>
                    </div>
                  )}
                  {candidate.metadata?.point_id && (
                    <div>
                      <span className="text-slate-400">point_id:</span> {String(candidate.metadata.point_id)}
                    </div>
                  )}
                  {candidate.metadata?.full_keyframe_id && (
                    <div>
                      <span className="text-slate-400">full_keyframe_id:</span> {String(candidate.metadata.full_keyframe_id)}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
};
