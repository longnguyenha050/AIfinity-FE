import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import {
  QueryRequest,
  ParsedQuery,
  EnhancedQuery,
  QueryTraceResponse,
  KeyframeNeighborsResponse,
  KeyframeDetail,
} from '../api/types';

export function useSearchMutation() {
  return useMutation({
    mutationFn: (data: QueryRequest) => api.search(data),
  });
}

export function useCreateQueryMutation() {
  return useMutation({
    mutationFn: (data: QueryRequest) => api.createQuery(data),
  });
}

export function usePatchParsedQueryMutation() {
  return useMutation({
    mutationFn: ({
      queryId,
      expectedVersion,
      parsedQuery,
    }: {
      queryId: string;
      expectedVersion: number;
      parsedQuery: ParsedQuery;
    }) => api.patchParsedQuery(queryId, expectedVersion, parsedQuery),
  });
}

export function useApproveQueryMutation() {
  return useMutation({
    mutationFn: ({ queryId, version }: { queryId: string; version: number }) =>
      api.approveQuery(queryId, version),
  });
}

export function usePatchEnhancementMutation() {
  return useMutation({
    mutationFn: ({
      queryId,
      expectedVersion,
      enhancedQuery,
    }: {
      queryId: string;
      expectedVersion: number;
      enhancedQuery: EnhancedQuery;
    }) => api.patchEnhancement(queryId, expectedVersion, enhancedQuery),
  });
}

export function useApproveEnhancementMutation() {
  return useMutation({
    mutationFn: ({ queryId, version }: { queryId: string; version: number }) =>
      api.approveEnhancement(queryId, version),
  });
}

export function useQueryTrace(queryId: string | null, enabled: boolean = true) {
  return useQuery<QueryTraceResponse, Error>({
    queryKey: ['queryTrace', queryId],
    queryFn: () => api.getQueryTrace(queryId!),
    enabled: Boolean(queryId) && enabled,
    refetchInterval: 2000, // Poll active query trace every 2s
  });
}

export function useKeyframeNeighbors(
  videoId: string | null,
  frameId: number | null,
  before: number = 5,
  after: number = 5,
  enabled: boolean = true
) {
  return useQuery<KeyframeNeighborsResponse, Error>({
    queryKey: ['keyframeNeighbors', videoId, frameId, before, after],
    queryFn: () => api.getKeyframeNeighbors(videoId!, frameId!, before, after),
    enabled: Boolean(videoId) && frameId !== null && enabled,
  });
}

export function useKeyframeDetail(videoId: string | null, frameId: number | null, enabled: boolean = true) {
  return useQuery<KeyframeDetail, Error>({
    queryKey: ['keyframeDetail', videoId, frameId],
    queryFn: () => api.getKeyframeDetail(videoId!, frameId!),
    enabled: Boolean(videoId) && frameId !== null && enabled,
  });
}
