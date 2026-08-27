import { describe, it, expect } from 'vitest';
import { formatCostUSD, formatTokens, extractTokenUsage } from './tokenFormat';
import { ParsedQuery, QueryStateRecord, TokenUsageSummary } from '../api/types';

describe('tokenFormat utility', () => {
  describe('formatTokens', () => {
    it('formats numbers with thousand separators', () => {
      expect(formatTokens(1500)).toBe('1,500');
      expect(formatTokens(25000)).toBe('25,000');
      expect(formatTokens(0)).toBe('0');
      expect(formatTokens(null)).toBe('0');
      expect(formatTokens(undefined)).toBe('0');
    });

    it('formats compact representations for large numbers', () => {
      expect(formatTokens(12500, true)).toBe('12.5k');
      expect(formatTokens(1500, true)).toBe('1,500');
    });
  });

  describe('formatCostUSD', () => {
    it('formats USD currency cleanly', () => {
      expect(formatCostUSD(0.0015)).toBe('$0.0015');
      expect(formatCostUSD(0.125)).toBe('$0.125');
      expect(formatCostUSD(0.00004)).toBe('< $0.0001');
      expect(formatCostUSD(0)).toBe('$0.00');
      expect(formatCostUSD(null)).toBe('$0.00');
    });
  });

  describe('extractTokenUsage', () => {
    it('returns direct server-provided token_usage from workflow_result', () => {
      const tokenUsage: TokenUsageSummary = {
        total_tokens: 2000,
        input_tokens: 1800,
        output_tokens: 200,
        reasoning_tokens: 0,
        estimated_cost_usd: 0.00065,
      };

      const result = extractTokenUsage(null, null, {
        task_type: 'KIS',
        results: [],
        token_usage: tokenUsage,
      });

      expect(result).toEqual(tokenUsage);
    });

    it('extracts fallback token usage from understanding_branch_metrics and engine_traces', () => {
      const record: Partial<QueryStateRecord> = {
        parsed_query: {
          raw_query: 'Test',
          task_type: 'KIS',
          retrieval_query: 'Test',
          understanding_model: 'azure_foundry:gpt-5.6-luna',
          understanding_branch_metrics: {
            siglip: { input_tokens: 300, output_tokens: 20, reasoning_tokens: 0, model: 'gpt-5.6-luna' },
            qwen: { input_tokens: 350, output_tokens: 30, reasoning_tokens: 0, model: 'gpt-5.6-luna' },
          },
        } as unknown as ParsedQuery,
        engine_traces: [
          {
            engine: 'text_llm_reranker',
            retrieval_mode: 'live',
            engine_latency_ms: 500,
            result_count: 10,
            input_tokens: 1000,
            output_tokens: 150,
            reasoning_tokens: 0,
            model: 'gpt-5.6-luna',
          },
        ],
      };

      const result = extractTokenUsage(record as QueryStateRecord, null, null);
      expect(result).not.toBeNull();
      expect(result?.total_tokens).toBe(300 + 20 + 350 + 30 + 1000 + 150);
      expect(result?.query_understanding?.total_tokens).toBe(700);
      expect(result?.reranker?.total_tokens).toBe(1150);
    });

    it('does not double-count reasoning tokens in total (completion already includes reasoning)', () => {
      const record: Partial<QueryStateRecord> = {
        parsed_query: {
          raw_query: 'Test',
          task_type: 'KIS',
          retrieval_query: 'Test',
          understanding_model: 'azure_foundry:gpt-5.6-luna',
          understanding_branch_metrics: {
            single: {
              input_tokens: 200,
              output_tokens: 100,
              reasoning_tokens: 60,
              model: 'gpt-5.6-luna',
            },
          },
        } as unknown as ParsedQuery,
      };

      const result = extractTokenUsage(record as QueryStateRecord, null, null);
      // output_tokens (100) already includes reasoning (60); total must NOT be 200 + 100 + 60.
      expect(result?.query_understanding?.total_tokens).toBe(300);
      expect(result?.total_tokens).toBe(300);
      expect(result?.reasoning_tokens).toBe(60);
      expect(result?.output_tokens).toBe(100);
    });

    it('returns null when no token data exists', () => {
      const result = extractTokenUsage(null, null, null);
      expect(result).toBeNull();
    });
  });
});
