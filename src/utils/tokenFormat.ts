import { QueryStateRecord, QueryTraceResponse, TokenUsageSummary, WorkflowResult } from '../api/types';

/**
 * Format token count into a clean human-readable string (e.g. 1,420 or 25.4k).
 */
export function formatTokens(tokens?: number | null, compact = false): string {
  if (tokens == null || tokens <= 0) return '0';
  if (compact && tokens >= 10_000) {
    return `${(tokens / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US').format(tokens);
}

/**
 * Format estimated cost into a clean USD string (e.g. $0.0004 or < $0.001).
 */
export function formatCostUSD(cost?: number | null): string {
  if (cost == null || cost <= 0) return '$0.00';
  if (cost < 0.0001) return '< $0.0001';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(3)}`;
}

/**
 * Robust extractor for TokenUsageSummary from query state record, trace data, or workflow result.
 */
export function extractTokenUsage(
  record?: QueryStateRecord | null,
  traceData?: QueryTraceResponse | null,
  workflowResult?: WorkflowResult | null
): TokenUsageSummary | null {
  // 1. Direct server-provided token_usage
  if (workflowResult?.token_usage && workflowResult.token_usage.total_tokens > 0) {
    return workflowResult.token_usage;
  }
  if (record?.token_usage && record.token_usage.total_tokens > 0) {
    return record.token_usage;
  }
  if (traceData?.token_usage && traceData.token_usage.total_tokens > 0) {
    return traceData.token_usage;
  }

  // 2. Client-side fallback computation from understanding_branch_metrics & engine traces
  const parsed = record?.parsed_query || traceData?.parsed_query;
  const traces = record?.engine_traces || traceData?.engine_traces || [];

  let quIn = 0;
  let quOut = 0;
  let quReas = 0;
  let quModel: string | null = null;
  const breakdown: Record<string, { input_tokens: number; output_tokens: number; reasoning_tokens: number; total_tokens: number; model?: string | null; estimated_cost_usd: number }> = {};

  if (parsed?.understanding_branch_metrics && typeof parsed.understanding_branch_metrics === 'object') {
    const metrics = parsed.understanding_branch_metrics as Record<string, any>;
    for (const [branchKey, branchVal] of Object.entries(metrics)) {
      if (branchKey === 'events' && branchVal && typeof branchVal === 'object') {
        for (const [eventId, eventBranches] of Object.entries(branchVal as Record<string, any>)) {
          if (eventBranches && typeof eventBranches === 'object') {
            for (const [subKey, subVal] of Object.entries(eventBranches as Record<string, any>)) {
              if (subVal && typeof subVal === 'object') {
                const inTok = Number(subVal.input_tokens) || 0;
                const outTok = Number(subVal.output_tokens) || 0;
                const reasTok = Number(subVal.reasoning_tokens) || 0;
                const model = subVal.model || parsed.understanding_model;
                if (inTok || outTok || reasTok) {
                  quIn += inTok;
                  quOut += outTok;
                  quReas += reasTok;
                  if (!quModel && model) quModel = String(model);
                  const bKey = `${eventId}.${subKey}`;
                  breakdown[bKey] = {
                    input_tokens: inTok,
                    output_tokens: outTok,
                    reasoning_tokens: reasTok,
                    total_tokens: inTok + outTok,
                    model: model ? String(model) : null,
                    estimated_cost_usd: estimateClientCost(model, inTok, outTok),
                  };
                }
              }
            }
          }
        }
      } else if (branchVal && typeof branchVal === 'object' && branchKey !== 'total') {
        const inTok = Number(branchVal.input_tokens) || 0;
        const outTok = Number(branchVal.output_tokens) || 0;
        const reasTok = Number(branchVal.reasoning_tokens) || 0;
        const model = branchVal.model || parsed.understanding_model;
        if (inTok || outTok || reasTok) {
          quIn += inTok;
          quOut += outTok;
          quReas += reasTok;
          if (!quModel && model) quModel = String(model);
          breakdown[`qu.${branchKey}`] = {
            input_tokens: inTok,
            output_tokens: outTok,
            reasoning_tokens: reasTok,
            total_tokens: inTok + outTok,
            model: model ? String(model) : null,
            estimated_cost_usd: estimateClientCost(model, inTok, outTok),
          };
        }
      }
    }
  }

  let rerankIn = 0;
  let rerankOut = 0;
  let rerankReas = 0;
  let rerankModel: string | null = null;

  let qaIn = 0;
  let qaOut = 0;
  let qaReas = 0;
  let qaModel: string | null = null;

  for (const tr of traces) {
    const engine = tr.engine || '';
    const inTok = Number(tr.input_tokens) || 0;
    const outTok = Number(tr.output_tokens) || 0;
    const reasTok = Number(tr.reasoning_tokens) || 0;
    const model = tr.model;

    if (engine.includes('rerank') && (inTok || outTok || reasTok)) {
      rerankIn += inTok;
      rerankOut += outTok;
      rerankReas += reasTok;
      if (!rerankModel && model) rerankModel = String(model);
      breakdown[engine] = {
        input_tokens: inTok,
        output_tokens: outTok,
        reasoning_tokens: reasTok,
        total_tokens: inTok + outTok,
        model: model ? String(model) : null,
        estimated_cost_usd: estimateClientCost(model, inTok, outTok),
      };
    } else if (engine.includes('qa') && (inTok || outTok || reasTok)) {
      qaIn += inTok;
      qaOut += outTok;
      qaReas += reasTok;
      if (!qaModel && model) qaModel = String(model);
      breakdown[engine] = {
        input_tokens: inTok,
        output_tokens: outTok,
        reasoning_tokens: reasTok,
        total_tokens: inTok + outTok,
        model: model ? String(model) : null,
        estimated_cost_usd: estimateClientCost(model, inTok, outTok),
      };
    }
  }

  const totalIn = quIn + rerankIn + qaIn;
  const totalOut = quOut + rerankOut + qaOut;
  const totalReas = quReas + rerankReas + qaReas;
  const total = totalIn + totalOut;

  if (total <= 0) return null;

  const quCost = estimateClientCost(quModel, quIn, quOut);
  const rerankCost = estimateClientCost(rerankModel, rerankIn, rerankOut);
  const qaCost = estimateClientCost(qaModel, qaIn, qaOut);
  const totalCost = Number((quCost + rerankCost + qaCost).toFixed(6));

  return {
    total_tokens: total,
    input_tokens: totalIn,
    output_tokens: totalOut,
    reasoning_tokens: totalReas,
    estimated_cost_usd: totalCost,
    query_understanding: (quIn || quOut || quReas) ? {
      input_tokens: quIn,
      output_tokens: quOut,
      reasoning_tokens: quReas,
      total_tokens: quIn + quOut,
      model: quModel,
      estimated_cost_usd: quCost,
    } : null,
    reranker: (rerankIn || rerankOut || rerankReas) ? {
      input_tokens: rerankIn,
      output_tokens: rerankOut,
      reasoning_tokens: rerankReas,
      total_tokens: rerankIn + rerankOut,
      model: rerankModel,
      estimated_cost_usd: rerankCost,
    } : null,
    qa: (qaIn || qaOut || qaReas) ? {
      input_tokens: qaIn,
      output_tokens: qaOut,
      reasoning_tokens: qaReas,
      total_tokens: qaIn + qaOut,
      model: qaModel,
      estimated_cost_usd: qaCost,
    } : null,
    breakdown_by_branch: breakdown,
  };
}

function estimateClientCost(modelName?: string | null, inputTokens = 0, outputTokens = 0): number {
  const clean = (modelName || '').toLowerCase();
  let inRate = 0.00020;
  let outRate = 0.00080;

  if (clean.includes('gpt-5.6-luna')) {
    inRate = 0.00025;
    outRate = 0.00100;
  } else if (clean.includes('gpt-5.4-mini') || clean.includes('gpt-4o-mini')) {
    inRate = 0.00015;
    outRate = 0.00060;
  } else if (clean.includes('gpt-5-nano')) {
    inRate = 0.00010;
    outRate = 0.00040;
  } else if (clean.includes('gpt-4o')) {
    inRate = 0.00250;
    outRate = 0.01000;
  }

  const cost = (Math.max(0, inputTokens) / 1000) * inRate + (Math.max(0, outputTokens) / 1000) * outRate;
  return Number(cost.toFixed(6));
}
