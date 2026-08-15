import {
  KeyframeDetail,
  KeyframeNeighborsResponse,
  ParsedQuery,
  EnhancedQuery,
  QueryRequest,
  QueryStateRecord,
  QueryTraceResponse,
  WorkflowResult,
} from "./types";

const BASE_URL = "/api/v1";

export const getKeyframeImageUrl = (videoId: string, frameId: number) =>
  `${BASE_URL}/keyframes/${encodeURIComponent(videoId)}/${frameId}/image`;

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(errorData.detail || `Request failed with status ${response.status}`);
  }
  return response.json();
}

export const api = {
  // Main Search API
  search: (data: QueryRequest): Promise<WorkflowResult> =>
    request<WorkflowResult>("/search", {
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

  getQueryTrace: (queryId: string): Promise<QueryTraceResponse> =>
    request<QueryTraceResponse>(`/queries/${queryId}/trace`),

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

  patchEnhancement: (
    queryId: string,
    expectedVersion: number,
    enhancedQuery: EnhancedQuery
  ): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/enhancement?expected_version=${expectedVersion}`, {
      method: "PATCH",
      body: JSON.stringify(enhancedQuery),
    }),

  approveEnhancement: (queryId: string, version: number): Promise<QueryStateRecord> =>
    request<QueryStateRecord>(`/queries/${queryId}/approve-enhancement`, {
      method: "POST",
      body: JSON.stringify({ version }),
    }),

  // Keyframes & Surrounding Frames APIs
  getKeyframeDetail: (videoId: string, frameId: number): Promise<KeyframeDetail> =>
    request<KeyframeDetail>(`/keyframes/${videoId}/${frameId}`),

  getKeyframeNeighbors: (
    videoId: string,
    frameId: number,
    before: number = 5,
    after: number = 5
  ): Promise<KeyframeNeighborsResponse> =>
    request<KeyframeNeighborsResponse>(
      `/keyframes/${videoId}/${frameId}/neighbors?before=${before}&after=${after}`
    ),
};
