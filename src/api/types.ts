export type TaskType = "KIS" | "QA" | "TRAKE";
export type RerankMode = "off" | "text" | "vlm" | "hybrid";
export type Language = "vi" | "en";

export type SearchEngineType = "visual" | "caption" | "ocr" | "asr" | "object";

export type QueryState =
  | "CREATED"
  | "QUERY_PARSED"
  | "PENDING_QUERY_REVIEW"
  | "QUERY_APPROVED"
  | "ENHANCED"
  | "PENDING_ENHANCEMENT_REVIEW"
  | "SEARCHING"
  | "FUSING"
  | "RERANKING"
  | "ANSWERING"
  | "COMPLETED"
  | "COMPLETED_WITH_ERRORS"
  | "FAILED";

export interface SearchStrategy {
  [engineId: string]: boolean;
  visual: boolean;
  caption: boolean;
  ocr: boolean;
  asr: boolean;
  object: boolean;
}

export interface RetrievalPlanEngine {
  id: SearchEngineType | string;
  enabled: boolean;
  available: boolean;
  channels: string[];
  unavailable_reason?: string | null;
}

export interface RetrievalPlanField {
  key: keyof ParsedQuery | string;
  label: string;
  value_type: "text" | "list";
  engine_id?: SearchEngineType | string | null;
  task_types?: TaskType[];
}

export interface RetrievalPlanDescriptor {
  engines: RetrievalPlanEngine[];
  fields: RetrievalPlanField[];
  available_fields: RetrievalPlanField[];
}

export interface ParsedQuery {
  raw_query: string;
  language?: Language;
  task_type: TaskType;
  retrieval_query: string;
  siglip_embedding_query?: string;
  qwen_embedding_query?: string;
  question?: string | null;
  caption_caption_queries: string[];
  caption_scene_queries?: string[];
  caption_actions?: string[];
  caption_relations?: string[];
  caption_unique_clues?: string[];
  events?: string[];
  event_queries?: EventQuery[];
  ocr_queries?: string[];
  object_queries?: string[];
  search_strategy: SearchStrategy;
  need_external_image?: boolean;
  confidence?: number;
  understanding_source?: "llm" | "mock" | "raw_fallback" | "disabled" | "unknown";
  understanding_model?: string | null;
  understanding_fallback_reason?: string | null;
  understanding_branch_metrics?: Record<string, unknown>;
}

export interface EventQuery {
  event_id: string;
  order: number;
  raw_event: string;
  siglip_query?: string;
  qwen_query?: string;
  caption_caption_queries?: string[];
  caption_scene_queries?: string[];
  caption_actions?: string[];
  caption_relations?: string[];
  caption_unique_clues?: string[];
  ocr_queries?: string[];
  object_queries?: string[];
  is_anchor?: boolean;
}

export interface QueryRequest {
  query: string;
  language?: Language;
  mode?: "auto" | "review";
  task_type?: TaskType | "auto" | null;
  rerank_mode?: RerankMode;
  retrieval_top_k?: number;
  fusion_top_k?: number;
  rerank_top_k?: number;
  vlm_rerank_top_k?: number;
  qa_top_k?: number;
  top_k?: number;
  visual_top_k?: number;
  caption_top_k?: number;
  ocr_top_k?: number;
  object_top_k?: number;
  asr_top_k?: number;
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

export interface ASRExtract {
  point_id?: string | null;
  text?: string | null;
  chunk_index?: number | null;
  segment_indices?: number[] | null;
  start_ms?: number | null;
  end_ms?: number | null;
  [key: string]: unknown;
}

export interface CandidateMetadata {
  caption?: CaptionExtract | string | null;
  object?: ObjectExtract | string | null;
  ocr?: OCRExtract | string | null;
  asr?: ASRExtract | string | null;
  is_fallback?: boolean;
  retrieval_backend?: "qdrant_siglip2" | "qdrant_caption" | "es_caption" | "hybrid_caption" | "es_ocr" | "es_object" | string;
  embedding_model?: string;
  embedding_mode?: "remote" | "fake" | "clip" | string;
  point_id?: string;
  full_keyframe_id?: string;
  watch_url?: string | null;
  keyframe_index?: number | null;
  pts_time?: number | null;
  matched_events?: string[];
  event_scores?: Record<string, number>;
  event_labels?: Record<string, string>;
  event_coverage?: number;
  event_count?: number;
  video_score?: number;
  temporal_match?: boolean;
  is_anchor_event?: boolean;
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
  text_llm_score?: number | null;
  text_rerank_score?: number | null;
  vlm_score?: number | null;
  rerank_mode?: "off" | "text" | "vlm" | "hybrid" | null;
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
  text_llm_score?: number | null;
  text_rerank_score?: number | null;
  vlm_score?: number | null;
  rerank_mode?: "off" | "text" | "vlm" | "hybrid" | null;
  rerank_score?: number | null;
  evidence?: string[];
  timestamp?: number | null;
  watch_url?: string | null;
  keyframe_index?: number | null;
  image_path?: string | null;
  thumbnail_url?: string | null;
  source?: string | null;
  metadata?: CandidateMetadata;
  // Video-local rank in a video-scoped run (1..N); absent for global runs.
  rank?: number | null;
}

export interface KISResult {
  task_type: "KIS";
  query_id?: string | null;
  results: KISCandidate[];
  token_usage?: TokenUsageSummary | null;
}

export type QAEvidenceMode =
  | "visual"
  | "text_only"
  | "none"
  | "mock"
  | "mock_error_fallback"
  | "unconfigured"
  | "error";

export interface QAResult {
  task_type: "QA";
  query_id?: string | null;
  video_id: string;
  frame_id: number;
  answer: string;
  confidence: number;
  evidence_mode?: QAEvidenceMode | string | null;
  timestamp?: number | null;
  watch_url?: string | null;
  keyframe_index?: number | null;
  image_url?: string | null;
  metadata?: CandidateMetadata;
  token_usage?: TokenUsageSummary | null;
}

export interface TRAKESequence {
  video_id: string;
  frame_ids: number[];
  score: number;
  source: "dp" | "dp_alt" | "hedge" | "vote" | "lineup" | "refine" | "judge";
  event_coverage: number;
  validation_score?: number | null;
}

export interface TRAKEResult {
  task_type: "TRAKE";
  query_id?: string | null;
  video_id: string;
  frame_ids: number[];
  token_usage?: TokenUsageSummary | null;
  events?: string[];
  sequences?: TRAKESequence[];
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

export interface SubmissionBlock {
  id: string;
  task_type: TaskType;
  video_id: string;
  start_frame: number;
  k: number;
  before?: number;
  fps?: number;
  timestamp?: number;
  answer?: string;
  frame_ids?: number[];
}

export type RetrievalMode =
  | "live"
  | "fake"
  | "fallback"
  | "disabled"
  | "empty_result"
  | "error"
  | "skipped";
export interface StageTokenUsage {
  input_tokens: number;
  output_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
  model?: string | null;
  estimated_cost_usd: number;
}

export interface TokenUsageSummary {
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  reasoning_tokens: number;
  estimated_cost_usd: number;
  query_understanding?: StageTokenUsage | null;
  reranker?: StageTokenUsage | null;
  qa?: StageTokenUsage | null;
  breakdown_by_branch?: Record<string, StageTokenUsage>;
}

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
  event_id?: string | null;
  event_order?: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  reasoning_tokens?: number | null;
  model?: string | null;
  estimated_cost_usd?: number | null;
  // Video-scoped fields
  scope?: string | null;
  video_id?: string | null;
  db_filter?: Record<string, unknown> | null;
}

// --- Video-scoped retrieval types ---

export interface VideoRetrievalRequest {
  retrieval_top_k?: number;
  fusion_top_k?: number;
  rerank_top_k?: number;
  rerank_mode?: RerankMode;
  force_refresh?: boolean;
}

export interface FusionTrace {
  rrf_k: number;
  weights: Record<string, number>;
  source_counts: Record<string, number>;
  input_frames: number;
  output_frames: number;
}

export interface RerankTrace {
  mode: RerankMode;
  model?: string | null;
  latency_ms: number;
  input_frames: number;
  output_frames: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  estimated_cost_usd?: number | null;
}

export interface CandidateCounts {
  retrieved_by_engine: Record<string, number>;
  fused_unique_frames: number;
  reranked_frames: number;
}

export interface VideoScopedTrace {
  scope: "video";
  query_id: string;
  video_id: string;
  retrieval_config: Record<string, unknown>;
  cache_status: "hit" | "miss" | "bypass";
  started_at: string;
  completed_at?: string | null;
  duration_ms: number;
  engine_traces: EngineTraceInfo[];
  fusion: FusionTrace;
  rerank: RerankTrace;
  candidate_counts: CandidateCounts;
  error?: string | null;
  token_usage?: TokenUsageSummary | null;
}

export interface VideoScopedResult {
  query_id: string;
  video_id: string;
  scope: "video";
  cache_status: "hit" | "miss" | "bypass";
  results: KISCandidate[];
  trace: VideoScopedTrace;
  video_duration_seconds?: number;
}

export interface QueryStateRecord {
  query_id: string;
  raw_query: string;
  language?: Language;
  mode: "auto" | "review";
  task_type?: TaskType | "auto" | null;
  rerank_mode?: RerankMode | null;
  state: QueryState;
  input_type?: "text" | "image";
  input_image?: InputImageMetadata | null;
  visual_top_k?: number | null;
  caption_top_k?: number | null;
  ocr_top_k?: number | null;
  object_top_k?: number | null;
  retrieval_top_k?: number | null;
  fusion_top_k?: number | null;
  rerank_top_k?: number | null;
  vlm_rerank_top_k?: number | null;
  qa_top_k?: number | null;
  parsed_query?: ParsedQuery | null;
  retrieval_plan_descriptor?: RetrievalPlanDescriptor | null;
  search_started_at?: string | null;
  search_completed_at?: string | null;
  search_duration_ms?: number | null;
  engine_traces?: EngineTraceInfo[];
  token_usage?: TokenUsageSummary | null;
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

export interface InputImageMetadata {
  sha256: string;
  mime_type: string;
  width: number;
  height: number;
  byte_size: number;
}

export interface ImageSearchOptions {
  language?: Language;
  visual_top_k?: number;
  result_top_k?: number;
}

export interface ImageSearchResult {
  query_id: string;
  search_type: "image";
  results: Candidate[];
  engine_traces: EngineTraceInfo[];
  input_image: InputImageMetadata;
  duration_ms: number;
  token_usage?: TokenUsageSummary | null;
}

export interface ASRSearchRequest {
  query: string;
  language?: Language;
  top_k?: number;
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
  language?: Language;
  // Old persisted traces may predate the end-to-end timer field.
  created_at?: string;
  parsed_query?: ParsedQuery | null;
  retrieval_plan_descriptor?: RetrievalPlanDescriptor | null;
  query_understanding_latency_ms?: number | null;
  search_started_at?: string | null;
  search_completed_at?: string | null;
  search_duration_ms?: number | null;
  engine_traces?: EngineTraceInfo[];
  token_usage?: TokenUsageSummary | null;
  audit_log: Array<Record<string, unknown>>;
  version: number;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  databases?: Record<string, { status: string; detail?: string }>;
  datasets?: Record<string, Record<string, { status: string; detail?: string }>>;
}

export interface InspectionFrame {
  folder_id: string;
  video_id: string;
  frame_id: number;
  match_count: number;
  priority_score: number;
  sources: string[];
  rank: number;
  selection_order?: number | null;
}

export interface InspectionMergeResponse {
  results: InspectionFrame[];
  source_count: number;
  total_unique_frames: number;
}

export interface LibraryFrame {
  frame_id: number;
  keyframe_index?: number | null;
  timestamp?: number | null;
  image_url: string;
  watch_url?: string | null;
  metadata: Record<string, unknown>;
}

export interface LibraryBatchSummary {
  batch_id: string;
  video_count: number;
  frame_count: number;
}

export interface LibraryVideoSummary {
  video_id: string;
  frame_count: number;
}

export interface LibraryVideo {
  video_id: string;
  frame_count: number;
  frames: LibraryFrame[];
}

export interface LibraryVideoPage {
  video_id: string;
  page: number;
  page_size: number;
  total_frames: number;
  total_pages: number;
  frames: LibraryFrame[];
}

export interface LibraryBatch {
  batch_id: string;
  video_count: number;
  frame_count: number;
  videos: LibraryVideo[];
}

export interface LibraryResponse {
  total_batches: number;
  total_videos: number;
  total_frames: number;
  groups: LibraryBatch[];
}

// --- Fps map ---
export interface FpsInfo {
  fps: number;
  frame_min: number;
  frame_max: number;
  n_keyframes?: number;
  source?: string;
  [key: string]: unknown;
}
// keyed by video_id; the full map is ~200KB
export type FpsMap = Record<string, FpsInfo>;
