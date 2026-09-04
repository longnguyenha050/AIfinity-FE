import {
  FpsMap,
  ImageSearchOptions,
  ImageSearchResult,
  ASRSearchRequest,
  KeyframeDetail,
  KeyframeNeighborsResponse,
  ParsedQuery,
  QueryRequest,
  QueryStateRecord,
  QueryTraceResponse,
  WorkflowResult,
  HealthResponse,
  InspectionMergeResponse,
  LibraryResponse,
  LibraryBatchSummary,
  LibraryVideoSummary,
  LibraryVideoPage,
  VideoRetrievalRequest,
  VideoScopedResult,
} from "./types";

const BASE_URL = "/api/v1";
// Changes to image lookup must take effect immediately even for URLs that a
// previous app version marked as immutable in the browser cache.
const KEYFRAME_IMAGE_REVISION = "20260820";

export const withFreshKeyframeImageUrl = (url: string) => {
  if (!url.startsWith(`${BASE_URL}/keyframes/`)) return url;
  if (url.includes("image_revision=")) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}image_revision=${KEYFRAME_IMAGE_REVISION}`;
};

export const getKeyframeImageUrl = (
  videoId: string,
  frameId: number,
  keyframeIndex?: number | string | null
) => {
  const base = `${BASE_URL}/keyframes/${encodeURIComponent(videoId)}/${frameId}/image`;
  const url = keyframeIndex != null && String(keyframeIndex).trim() !== ''
    ? `${base}?keyframe_index=${encodeURIComponent(String(keyframeIndex))}`
    : base;
  return withFreshKeyframeImageUrl(url);
};

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: "Unknown error" }));
    const detail = typeof errorData.detail === "string" ? errorData.detail : JSON.stringify(errorData.detail || errorData);
    throw new Error(detail || `Request failed with status ${response.status}`);
  }
  return response.json();
}

export const api = {
  getHealth: (): Promise<HealthResponse> =>
    fetch(`${BASE_URL}/health/db`).then(async (response) => {
      if (!response.ok) throw new Error(`Health check failed: ${response.status}`);
      return response.json();
    }),

  // Main Search API
  search: (data: QueryRequest): Promise<WorkflowResult> =>
    request<WorkflowResult>("/search", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Image-only Search API
  searchImage: (file: File, options: ImageSearchOptions = {}): Promise<ImageSearchResult> => {
    const form = new FormData();
    form.append("image", file);
    if (options.language) form.append("language", options.language);
    if (options.visual_top_k != null) form.append("visual_top_k", String(options.visual_top_k));
    if (options.result_top_k != null) form.append("result_top_k", String(options.result_top_k));

    return request<ImageSearchResult>("/search/image", {
      method: "POST",
      body: form,
    });
  },

  searchAsr: (data: ASRSearchRequest): Promise<WorkflowResult> =>
    request<WorkflowResult>("/search/asr", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Query Management APIs
  createQuery: (data: QueryRequest): Promise<QueryStateRecord> =>
    request<QueryStateRecord>("/queries", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getQuery: (queryId: string): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}`),

  getQueryHistory: (limit: number = 50): Promise<QueryStateRecord[]> =>
    request<QueryStateRecord[]>(`/queries/history?limit=${limit}`),

  understandQuery: (queryId: string): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/understand`, { method: "POST" }),

  getQueryTrace: (queryId: string): Promise<QueryTraceResponse> =>
    request<QueryTraceResponse>(`/queries/${queryId}/trace`),

  getQueryResult: (queryId: string): Promise<WorkflowResult> =>
    request<WorkflowResult>(`/queries/${queryId}/result`),

  patchParsedQuery: (
    queryId: string,
    expectedVersion: number,
    parsedQuery: ParsedQuery
  ): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/parsed-query?expected_version=${expectedVersion}`, {
      method: "PATCH",
      body: JSON.stringify(parsedQuery),
    }),

  approveQuery: (queryId: string, version: number): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/approve-query`, {
      method: "POST",
      body: JSON.stringify({ version }),
    }),

  rerunQuery: (queryId: string, parsedQuery: ParsedQuery): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/rerun`, {
      method: "POST",
      body: JSON.stringify({ parsed_query: parsedQuery }),
    }),

  executeApprovedQuery: (queryId: string): Promise<WorkflowResult> =>
    request<WorkflowResult>(`/queries/${queryId}/execute`, {
      method: "POST",
    }),
  // Keyframes & Surrounding Frames APIs
  getKeyframeDetail: (videoId: string, frameId: number, keyframeIndex?: number | null): Promise<KeyframeDetail> =>
    request<KeyframeDetail>(`/keyframes/${videoId}/${frameId}${keyframeIndex != null ? `?keyframe_index=${keyframeIndex}` : ''}`),

  getInspectionFrameDetail: (videoId: string, frameId: number, keyframeIndex?: number | null): Promise<KeyframeDetail> => {
    const params = new URLSearchParams({ allow_video_fallback: 'true' });
    if (keyframeIndex != null) params.set('keyframe_index', String(keyframeIndex));
    return request<KeyframeDetail>(`/keyframes/${videoId}/${frameId}?${params}`);
  },

  getKeyframeNeighbors: (
    videoId: string,
    frameId: number,
    before: number = 10,
    after: number = 10,
    keyframeIndex?: number | null
  ): Promise<KeyframeNeighborsResponse> =>
    request<KeyframeNeighborsResponse>(
      `/keyframes/${videoId}/${frameId}/neighbors?before=${before}&after=${after}${keyframeIndex != null ? `&keyframe_index=${keyframeIndex}` : ''}`
    ),

  // Inspection APIs
  uploadAndMergeCSVs: async (files: File[]): Promise<InspectionMergeResponse> => {
    const formData = new FormData();
    files.forEach(file => formData.append("files", file));
    const response = await fetch(`${BASE_URL}/inspection/merge`, { method: "POST", body: formData });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: "Unknown error" }));
      throw new Error(errorData.detail || `Request failed with status ${response.status}`);
    }
    return response.json();
  },

  uploadDirectCSV: async (file: File): Promise<InspectionMergeResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${BASE_URL}/inspection/parse`, { method: "POST", body: formData });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: "Unknown error" }));
      throw new Error(errorData.detail || `Request failed with status ${response.status}`);
    }
    return response.json();
  },
  // Video-scoped deep retrieval
  retrieveVideoScoped: (
    queryId: string,
    videoId: string,
    data: VideoRetrievalRequest = {}
  ): Promise<VideoScopedResult> =>
    request<VideoScopedResult>(`/queries/${queryId}/videos/${encodeURIComponent(videoId)}/retrieve`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Fps map (full, ~200KB; fetch once and cache)
  getFpsMap: (): Promise<FpsMap> =>
    request<FpsMap>(`/fps-map`),

  getLibrary: (): Promise<LibraryResponse> =>
    request<LibraryResponse>(`/library`),

  getLibraryBatches: (): Promise<LibraryBatchSummary[]> =>
    request<LibraryBatchSummary[]>(`/library/batches`),

  getLibraryBatchVideos: (batchId: string): Promise<LibraryVideoSummary[]> =>
    request<LibraryVideoSummary[]>(`/library/batches/${encodeURIComponent(batchId)}/videos`),

  getLibraryVideo: (videoId: string, page: number = 1, pageSize: number = 24): Promise<LibraryVideoPage> =>
    request<LibraryVideoPage>(`/library/videos/${encodeURIComponent(videoId)}?page=${page}&page_size=${pageSize}`),
};
