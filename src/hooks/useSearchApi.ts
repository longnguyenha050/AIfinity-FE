import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import {
  QueryRequest,
  ParsedQuery,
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

export function useQueryTrace(queryId: string | null, enabled: boolean = true) {
  return useQuery<QueryTraceResponse, Error>({
    queryKey: ['queryTrace', queryId],
    queryFn: () => api.getQueryTrace(queryId!),
    enabled: Boolean(queryId) && enabled,
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      if (state === 'COMPLETED' || state === 'COMPLETED_WITH_ERRORS' || state === 'FAILED') {
        return false;
      }
      return 500;
    },
  });
}

export function useBackendHealth() {
  return useQuery({
    queryKey: ['backendHealth'],
    queryFn: api.getHealth,
    retry: 1,
    refetchInterval: 15_000,
  });
}

export function useQueryHistory(enabled: boolean = true) {
  return useQuery({
    queryKey: ['queryHistory'],
    queryFn: () => api.getQueryHistory(50),
    enabled,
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
