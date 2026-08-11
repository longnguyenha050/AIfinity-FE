export type TaskType = "KIS" | "QA" | "TRAKE";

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
  sub_queries: string[];
  entities: string[];
  attributes: string[];
  actions: string[];
  spatial_relations: string[];
  temporal_relations: string[];
  events: string[];
  search_strategy: SearchStrategy;
  need_vlm_rerank: boolean;
  need_external_image: boolean;
  confidence: number;
}

export interface EnhancedQuery {
  semantic_queries: string[];
  visual_queries: string[];
  keyword_queries: string[];
  ocr_keywords: string[];
  asr_keywords: string[];
  object_keywords: string[];
  external_images: string[];
}

export interface Candidate {
  candidate_id: string;
  keyframe_id: string;
  video_id: string;
  frame_id: number;
  timestamp?: number | null;
  image_path?: string | null;
  source: SearchEngineType;
  score: number;
  rank: number;
  metadata?: Record<string, unknown>;
  
  // Optional fused/reranked fields
  source_ranks?: Record<string, number>;
  source_scores?: Record<string, number>;
  fused_score?: number;
  vlm_score?: number;
  final_score?: number;
}

export interface FusedCandidate {
  candidate: Candidate;
  fused_score: number;
  source_ranks: Record<string, number>;
  source_scores: Record<string, number>;
}

export interface RerankedCandidate {
  fused_candidate: FusedCandidate;
  vlm_score: number;
  final_score: number;
  evidence: string[];
}

export interface QueryRequest {
  query: string;
  mode?: "auto" | "review";
}

export interface KISCandidate {
  video_id: string;
  frame_id: number;
  score: number;
  timestamp?: number | null;
  watch_url?: string | null;
  keyframe_index?: number | null;
}

export interface KISResult {
  task_type: "KIS";
  results: KISCandidate[];
}

export interface QAResult {
  task_type: "QA";
  video_id: string;
  frame_id: number;
  answer: string;
  confidence: number;
}

export interface TRAKEResult {
  task_type: "TRAKE";
  video_id: string;
  frame_ids: number[];
}

export type WorkflowResult = KISResult | QAResult | TRAKEResult;

export interface QueryStateRecord {
  query_id: string;
  raw_query: string;
  mode: "auto" | "review";
  state: QueryState;
  parsed_query?: ParsedQuery | null;
  enhanced_query?: EnhancedQuery | null;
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
  parsed_query?: ParsedQuery | null;
  enhanced_query?: EnhancedQuery | null;
  audit_log: Array<Record<string, unknown>>;
  version: number;
}
