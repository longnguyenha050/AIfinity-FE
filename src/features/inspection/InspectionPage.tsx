import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { Candidate, FpsMap, KeyframeDetail } from '../../api/types';
import { api } from '../../api/client';
import { Button } from '../../components/Button';
import { ResultsGrid } from '../results/ResultsGrid';
import { getYouTubeThumbnailUrl, getYouTubeVideoId } from '../../utils/youtube';

interface FrameReference {
  videoId: string;
  frameId: number;
  keyframeIndex?: number;
}

const isHeader = (values: string[]) =>
  values.some((value) => /^(video_id|frame_id|keyframe_index|rank|folder_id)$/i.test(value));

export function parseFrameReferences(input: string): FrameReference[] {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const rows = lines.map((line) => line.split(/[,;\t]/).map((value) => value.trim().replace(/^['"]|['"]$/g, '')));
  const header = isHeader(rows[0]) ? rows.shift()!.map((value) => value.toLowerCase()) : null;
  const references: FrameReference[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    let videoId: string | undefined;
    let frameValue: string | undefined;
    let keyframeValue: string | undefined;

    if (header) {
      videoId = row[header.indexOf('video_id')];
      frameValue = row[header.indexOf('frame_id')];
      const keyframeIndex = header.indexOf('keyframe_index');
      keyframeValue = keyframeIndex >= 0 ? row[keyframeIndex] : undefined;
    } else if (row.length >= 4 && /^\d+$/.test(row[0])) {
      // Merged inspection CSV: rank,folder_id,video_id,frame_id,...
      [,, videoId, frameValue] = row;
    } else {
      [videoId, frameValue, keyframeValue] = row;
    }

    const frameId = Number(frameValue);
    const keyframeIndex = keyframeValue ? Number(keyframeValue) : undefined;
    if (!videoId || !Number.isInteger(frameId) || frameId < 0) continue;

    const key = `${videoId}:${frameId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    references.push({
      videoId,
      frameId,
      keyframeIndex: Number.isInteger(keyframeIndex) && keyframeIndex! > 0 ? keyframeIndex : undefined,
    });
  }

  return references;
}

const toCandidate = (detail: KeyframeDetail, rank: number, fpsMap: FpsMap): Candidate => {
  const exactMatch = detail.metadata.exact_metadata_match !== false;
  const fps = fpsMap[detail.video_id]?.fps ?? 25;
  const timestamp = exactMatch ? detail.timestamp : detail.frame_id / fps;
  const youtubeThumbnail = getYouTubeThumbnailUrl(detail.watch_url);

  return ({
  candidate_id: `inspection_${detail.video_id}_${detail.frame_id}`,
  keyframe_id: detail.keyframe_id,
  video_id: detail.video_id,
  frame_id: detail.frame_id,
  timestamp,
  source: 'inspection',
  score: 0,
  rank,
  image_path: exactMatch ? detail.image_url : undefined,
  thumbnail_url: exactMatch ? detail.image_url : youtubeThumbnail,
  metadata: {
    ...detail.metadata,
    watch_url: detail.watch_url,
    keyframe_index: detail.keyframe_index,
    score_available: false,
    exact_metadata_match: exactMatch,
    fps,
  },
  });
};

const toUnavailableCandidate = (
  reference: FrameReference,
  rank: number,
  fpsMap: FpsMap,
  reason: unknown,
): Candidate => {
  const fps = fpsMap[reference.videoId]?.fps ?? 25;
  return {
    candidate_id: `inspection_${reference.videoId}_${reference.frameId}`,
    keyframe_id: `${reference.videoId}/${reference.frameId}`,
    video_id: reference.videoId,
    frame_id: reference.frameId,
    timestamp: reference.frameId / fps,
    source: 'inspection',
    score: 0,
    rank,
    metadata: {
      keyframe_index: reference.keyframeIndex,
      exact_metadata_match: false,
      metadata_status: 'unavailable',
      metadata_error: reason instanceof Error ? reason.message : String(reason),
      score_available: false,
      fps,
    },
  };
};

function InspectionDetailDialog({
  candidate,
  relatedFrames,
  onSelect,
  onClose,
}: {
  candidate: Candidate;
  relatedFrames: Candidate[];
  onSelect: (candidate: Candidate) => void;
  onClose: () => void;
}) {
  const watchUrl = typeof candidate.metadata?.watch_url === 'string' ? candidate.metadata.watch_url : null;
  const youtubeId = getYouTubeVideoId(watchUrl);
  const exactMatch = candidate.metadata?.exact_metadata_match !== false;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-label={`Kiểm tra ${candidate.video_id}`} className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="font-mono text-sm font-semibold">{candidate.video_id} · frame {candidate.frame_id}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {exactMatch ? 'Có metadata chính xác trong Elasticsearch' : 'Không có frame chính xác · đang dùng metadata cấp video'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng kiểm tra frame" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-4">
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              {youtubeId ? (
                <iframe
                  key={`${youtubeId}-${Math.floor(candidate.timestamp)}`}
                  title={`Video ${candidate.video_id}`}
                  src={`https://www.youtube.com/embed/${youtubeId}?start=${Math.floor(candidate.timestamp)}&autoplay=1`}
                  className="h-full w-full"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : candidate.thumbnail_url ? (
                <img src={candidate.thumbnail_url} alt={`${candidate.video_id} frame ${candidate.frame_id}`} className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">Không tìm thấy URL video</div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-xs font-semibold text-slate-800">Frame đã paste của video này</h3>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700">
                  {relatedFrames.filter((frame) => frame.metadata?.exact_metadata_match === true).length}/{relatedFrames.length} có database
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {relatedFrames.map((frame) => {
                  const isInDatabase = frame.metadata?.exact_metadata_match === true;
                  return (
                    <button
                      key={frame.candidate_id}
                      type="button"
                      disabled={!isInDatabase}
                      onClick={() => onSelect(frame)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition ${
                        isInDatabase
                          ? `cursor-pointer border-emerald-400 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200 hover:border-emerald-600 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${frame.candidate_id === candidate.candidate_id ? 'border-emerald-700 bg-emerald-100 ring-2 ring-emerald-400' : ''}`
                          : 'cursor-default border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                      title={isInDatabase ? `Mở video tại ${frame.timestamp.toFixed(2)} giây` : 'Frame không có trong database'}
                    >
                      <span className="block font-mono text-[10px] font-semibold">Frame {frame.frame_id}</span>
                      <span className={`mt-0.5 block text-[9px] ${isInDatabase ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {isInDatabase ? `${frame.timestamp.toFixed(2)}s · Nhấn để xem` : 'Không có'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Metadata của frame</h3>
            <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
              <dt className="text-slate-500">video_id</dt><dd className="font-mono">{candidate.video_id}</dd>
              <dt className="text-slate-500">frame_id</dt><dd className="font-mono">{candidate.frame_id}</dd>
              <dt className="text-slate-500">timestamp</dt><dd className="font-mono">{candidate.timestamp.toFixed(3)}s</dd>
              <dt className="text-slate-500">keyframe_index</dt><dd className="font-mono">{String(candidate.metadata?.keyframe_index ?? '—')}</dd>
            </dl>
            <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">{JSON.stringify(candidate.metadata ?? {}, null, 2)}</pre>
          </div>
        </div>
      </section>
    </div>
  );
}

export function InspectionPage() {
  const [input, setInput] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const references = useMemo(() => parseFrameReferences(input), [input]);
  const databaseCandidates = useMemo(
    () => candidates.filter((candidate) => candidate.metadata?.exact_metadata_match === true),
    [candidates]
  );

  const handleLoad = async () => {
    if (references.length === 0) {
      setError('Không tìm thấy dòng hợp lệ. Hãy dùng định dạng video_id,frame_id.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setCandidates([]);
    setSelectedCandidate(null);

    const fpsMap = await api.getFpsMap().catch(() => ({} as FpsMap));
    const results = await Promise.allSettled(
      references.map((reference) =>
        api.getInspectionFrameDetail(reference.videoId, reference.frameId, reference.keyframeIndex)
      )
    );
    const loaded = results.map((result, index) =>
      result.status === 'fulfilled'
        ? toCandidate(result.value, index + 1, fpsMap)
        : toUnavailableCandidate(references[index], index + 1, fpsMap, result.reason)
    );
    const failedCount = results.filter((result) => result.status === 'rejected').length;

    setCandidates(loaded);
    setIsLoading(false);
    if (failedCount > 0) {
      setError(`${failedCount} frame không thể kiểm tra metadata. Các dòng này vẫn được giữ trong danh sách để đối chiếu.`);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Kiểm tra kết quả đã tìm kiếm</h2>
          <p className="mt-1 text-sm text-slate-500">
            Dán mỗi kết quả trên một dòng theo định dạng <code>video_id,frame_id</code>. Có thể dán cả file CSV có hàng tiêu đề.
          </p>
        </div>

        <textarea
          aria-label="Danh sách kết quả cần kiểm tra"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={'L25_V001,1250\nL25_V007,28719'}
          className="min-h-40 w-full resize-y rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{references.length} frame hợp lệ</span>
          <Button onClick={() => void handleLoad()} disabled={isLoading || references.length === 0} variant="primary">
            {isLoading ? 'Đang tải thông tin...' : 'Tải và hiển thị frame'}
          </Button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      )}

      {databaseCandidates.length > 0 && (
        <ResultsGrid
          candidates={databaseCandidates}
          selectedCandidate={selectedCandidate}
          onSelectCandidate={setSelectedCandidate}
          hideScores
          highlightMetadataMatches
          hideMissingMetadataImages
        />
      )}

      {candidates.length > 0 && databaseCandidates.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
          Không có frame nào trong danh sách paste tồn tại chính xác trong database.
        </div>
      )}

      {selectedCandidate && (
        <InspectionDetailDialog
          candidate={selectedCandidate}
          relatedFrames={candidates.filter((item) => item.video_id === selectedCandidate.video_id)}
          onSelect={setSelectedCandidate}
          onClose={() => setSelectedCandidate(null)}
        />
      )}
    </div>
  );
}
