export type TaskType = "KIS" | "QA" | "TRAKE";

export type SearchEngineType = "visual" | "caption" | "ocr" | "asr" | "object";

export type QueryState =
  | "CREATED"
  | "QUERY_PARSED"
  | "PENDING_QUERY_REVIEW"
  | "QUERY_APPROVED"
  | "SEARCHING"
  | "FUSING"
  | "RERANKING"
  | "ANSWERING"
  | "COMPLETED"
  | "COMPLETED_WITH_ERRORS"
  | "FAILED";

export interface SearchStrategy {
  visual: boolean;
  caption: boolean;
  ocr: boolean;
  asr: boolean;
  object: boolean;
}

export interface ParsedQuery {
  raw_query: string;
  task_type: TaskType;
  retrieval_query: string;
  question?: string | null;
  caption_caption_queries: string[];
  caption_scene_queries?: string[];
  caption_actions?: string[];
  caption_relations?: string[];
  caption_unique_clues?: string[];
  events?: string[];
  ocr_queries?: string[];
  object_queries?: string[];
  search_strategy: SearchStrategy;
  need_external_image?: boolean;
  confidence?: number;
  understanding_source?: "llm" | "mock" | "raw_fallback" | "disabled" | "unknown";
  understanding_fallback_reason?: string | null;
}

export interface QueryRequest {
  query: string;
  mode?: "auto" | "review";
  task_type: TaskType;
  retrieval_top_k?: number;
  fusion_top_k?: number;
  rerank_top_k?: number;
  qa_top_k?: number;
  top_k?: number;
  visual_top_k?: number;
  caption_top_k?: number;
  ocr_top_k?: number;
  object_top_k?: number;
}

export interface ApproveQueryRequest {
  expected_version: number;
  action: "approve" | "modify";
  modified_query?: ParsedQuery;
}

export interface CaptionExtract {
  caption?: string | null;
  scene?: string | string[] | null;
  actions?: string | string[] | null;
  relations?: string | string[] | null;
  unique_clues?: string | string[] | null;
  objects_list?: string[] | null;
  [key: string]: unknown;
}

export interface ObjectExtract {
  objects_list?: string[] | null;
  detections?: Array<{ label: string; score?: number; box?: number[] }> | null;
  [key: string]: unknown;
}

export interface OCRExtract {
  ocr_concat?: string | null;
  texts?: string[] | null;
  detections?: Array<{ text: string; confidence?: number; box?: number[] }> | null;
  [key: string]: unknown;
}

export interface CandidateMetadata {
  caption?: CaptionExtract | string | null;
  object?: ObjectExtract | string | null;
  ocr?: OCRExtract | string | null;
  is_fallback?: boolean;
  retrieval_backend?: "qdrant_siglip2" | "qdrant_caption" | "es_caption" | "hybrid_caption" | "es_ocr" | "es_object" | string;
  embedding_model?: string;
  embedding_mode?: "remote" | "fake" | "clip" | string;
  point_id?: string;
  full_keyframe_id?: string;
  watch_url?: string | null;
  keyframe_index?: number | null;
  pts_time?: number | null;
  [key: string]: unknown;
}

export interface Candidate {
  candidate_id: string;
  keyframe_id: string;
  video_id: string;
  frame_id: number;
  timestamp: number;
  source: SearchEngineType | string;
  score: number;
  final_score?: number;
  fused_score?: number;
  rrf_normalized_score?: number;
  llm_score?: number;
  evidence?: string[];
  rank: number;
  source_ranks?: Partial<Record<SearchEngineType | string, number>>;
  image_path?: string;
  thumbnail_url?: string | null;
  metadata?: CandidateMetadata;
}

export interface KISCandidate {
  video_id: string;
  frame_id: number;
  score: number;
  fused_score?: number | null;
  rrf_normalized_score?: number | null;
  llm_score?: number | null;
  rerank_score?: number | null;
  evidence?: string[];
  timestamp?: number | null;
  watch_url?: string | null;
  keyframe_index?: number | null;
  image_path?: string | null;
  thumbnail_url?: string | null;
  source?: string | null;
  metadata?: CandidateMetadata;
}

export interface KISResult {
  task_type: "KIS";
  query_id: string;
  results: KISCandidate[];
}

export interface QAResult {
  task_type: "QA";
  query_id: string;
  video_id: string;
  frame_id: number;
  answer: string;
  confidence: number;
  evidence_mode?: string | null;
  timestamp?: number | null;
  watch_url?: string | null;
  keyframe_index?: number | null;
  image_url?: string | null;
  metadata?: CandidateMetadata;
}

export interface TRAKEResult {
  task_type: "TRAKE";
  query_id: string;
  video_id: string;
  frame_ids: number[];
}

export type WorkflowResult = KISResult | QAResult | TRAKEResult;

export type SubmissionEntry =
  | {
      submission_id: string;
      task_type: "KIS";
      video_id: string;
      frame_id: number;
    }
  | {
      submission_id: string;
      task_type: "QA";
      video_id: string;
      frame_id: number;
      answer: string;
    }
  | {
      submission_id: string;
      task_type: "TRAKE";
      video_id: string;
      frame_ids: number[];
    };

export type RetrievalMode =
  | "live"
  | "fake"
  | "fallback"
  | "disabled"
  | "empty_result"
  | "error";

export interface EngineTraceInfo {
  engine: string;
  retrieval_mode: RetrievalMode;
  fallback_reason?: string | null;
  engine_latency_ms: number;
  result_count: number;
  database?: string | null;
  query_used?: string | null;
  query_mode?: "raw" | "understood" | null;
  query_understanding_fallback?: boolean;
  query_understanding_fallback_reason?: string | null;
  embedding_mode?: string | null;
  images_sent?: number | null;
}

export interface QueryStateRecord {
  query_id: string;
  raw_query: string;
  mode: "auto" | "review";
  task_type?: TaskType | null;
  state: QueryState;
  visual_top_k?: number | null;
  caption_top_k?: number | null;
  ocr_top_k?: number | null;
  object_top_k?: number | null;
  parsed_query?: ParsedQuery | null;
  search_started_at?: string | null;
  search_completed_at?: string | null;
  search_duration_ms?: number | null;
  engine_traces?: EngineTraceInfo[];
  workflow_result?: WorkflowResult | null;
  has_workflow_result?: boolean;
  execution_claimed?: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  audit_log: Array<{
    state: string;
    timestamp: string;
    action: string;
    version?: number;
  }>;
}

export interface KeyframeDetail {
  keyframe_id: string;
  video_id: string;
  frame_id: number;
  timestamp: number;
  image_url: string;
  watch_url?: string | null;
  keyframe_index?: number | null;
  metadata: Record<string, unknown>;
}

export interface KeyframeNeighborsResponse {
  current: KeyframeDetail;
  before: KeyframeDetail[];
  after: KeyframeDetail[];
}

export interface QueryTraceResponse {
  query_id: string;
  state: QueryState;
  mode: "auto" | "review";
  // Old persisted traces may predate the end-to-end timer field.
  created_at?: string;
  parsed_query?: ParsedQuery | null;
  query_understanding_latency_ms?: number | null;
  search_started_at?: string | null;
  search_completed_at?: string | null;
  search_duration_ms?: number | null;
  engine_traces?: EngineTraceInfo[];
  audit_log: Array<Record<string, unknown>>;
  version: number;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  databases?: Record<string, { status: string; detail?: string }>;
}

export interface InspectionFrame {
  folder_id: string;
  video_id: string;
  frame_id: number;
  match_count: number;
  priority_score: number;
  sources: string[];
  rank: number;
  selection_order: number | null;
}

export interface InspectionMergeResponse {
  results: InspectionFrame[];
  source_count: number;
  total_unique_frames: number;
}
