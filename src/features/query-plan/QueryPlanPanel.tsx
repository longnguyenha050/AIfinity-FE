import React, { useEffect, useMemo, useState } from 'react';
import { BrainCircuit, Check, ChevronDown, ChevronUp, MessageSquareText, Plus, RotateCcw, Star, X } from 'lucide-react';
import { EventQuery, ParsedQuery, RetrievalPlanDescriptor, RetrievalPlanField, TaskType } from '../../api/types';
import { Button } from '../../components/Button';
import { Panel } from '../../components/Panel';

export interface QueryPlanPanelProps {
  parsedQuery: ParsedQuery;
  descriptor?: RetrievalPlanDescriptor | null;
  draftId: string;
  isReviewMode?: boolean;
  onRun: (updatedParsed: ParsedQuery) => void;
  isLoading: boolean;
}

export const DRAFT_STORAGE_VERSION = 'aic.query-plan.v4';
export const draftStorageKey = (queryId: string) => `${DRAFT_STORAGE_VERSION}:${queryId}`;
const normalizePlan = (parsed: ParsedQuery): ParsedQuery => ({
  ...parsed,
  search_strategy: { ...parsed.search_strategy },
});

export interface StoredDraftState {
  draft: ParsedQuery;
  disabledEvents?: Record<string, boolean>;
  disabledSubEngines?: Record<string, boolean>;
  disabledFilterFields?: Record<string, boolean>;
  mutedTags?: Record<string, boolean>;
  expandedFields?: Record<string, boolean>;
}

const loadStoredState = (parsed: ParsedQuery, draftId: string): { draft: ParsedQuery; meta: Partial<StoredDraftState> } => {
  const source = normalizePlan(parsed);
  try {
    const savedRaw = window.localStorage.getItem(draftStorageKey(draftId));
    if (savedRaw) {
      const parsedJson = JSON.parse(savedRaw);
      if (parsedJson && parsedJson.draft) {
        return {
          draft: normalizePlan({ ...source, ...parsedJson.draft }),
          meta: parsedJson,
        };
      }
      return { draft: normalizePlan({ ...source, ...parsedJson }), meta: {} };
    }
    return { draft: source, meta: {} };
  } catch {
    return { draft: source, meta: {} };
  }
};

const fieldAppliesToTask = (field: RetrievalPlanField, taskType: TaskType) =>
  !field.task_types?.length || field.task_types.includes(taskType);

const uniqueFields = (fields: RetrievalPlanField[]) => {
  const result = new Map<string, RetrievalPlanField>();
  for (const field of fields) result.set(field.key, field);
  return [...result.values()];
};

interface DynamicFieldStyle {
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  tagBg: string;
  tagText: string;
}

const getFieldStyle = (engineId?: string | null, key?: string): DynamicFieldStyle => {
  const engine =
    engineId?.toLowerCase() ||
    (key?.startsWith('caption_') ? 'caption' : key?.split('_')[0] || 'default');
  switch (engine) {
    case 'object':
      return {
        badgeBg: 'bg-emerald-100',
        badgeText: 'text-emerald-800',
        badgeBorder: 'border-emerald-200',
        tagBg: 'bg-emerald-50',
        tagText: 'text-emerald-700',
      };
    case 'caption':
      return {
        badgeBg: 'bg-blue-100',
        badgeText: 'text-blue-800',
        badgeBorder: 'border-blue-200',
        tagBg: 'bg-blue-50',
        tagText: 'text-blue-700',
      };
    case 'ocr':
      return {
        badgeBg: 'bg-purple-100',
        badgeText: 'text-purple-800',
        badgeBorder: 'border-purple-200',
        tagBg: 'bg-purple-50',
        tagText: 'text-purple-700',
      };
    case 'visual':
      return {
        badgeBg: 'bg-indigo-100',
        badgeText: 'text-indigo-800',
        badgeBorder: 'border-indigo-200',
        tagBg: 'bg-indigo-50',
        tagText: 'text-indigo-700',
      };
    case 'asr':
      return {
        badgeBg: 'bg-rose-100',
        badgeText: 'text-rose-800',
        badgeBorder: 'border-rose-200',
        tagBg: 'bg-rose-50',
        tagText: 'text-rose-700',
      };
    default:
      return {
        badgeBg: 'bg-slate-100',
        badgeText: 'text-slate-800',
        badgeBorder: 'border-slate-200',
        tagBg: 'bg-slate-50',
        tagText: 'text-slate-700',
      };
  }
};

export const QueryPlanPanel: React.FC<QueryPlanPanelProps> = ({
  parsedQuery,
  descriptor,
  draftId,
  isReviewMode = true,
  onRun,
  isLoading,
}) => {
  const [sourcePlan] = useState(() => normalizePlan(parsedQuery));
  const initialStored = useMemo(() => loadStoredState(parsedQuery, draftId), [parsedQuery, draftId]);

  const [draft, setDraft] = useState<ParsedQuery>(initialStored.draft);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [newListValues, setNewListValues] = useState<Record<string, string>>({});
  const [newEventListValues, setNewEventListValues] = useState<Record<string, string>>({});
  const [activeInlineInput, setActiveInlineInput] = useState<string | null>(null);
  const [expandedFields, setExpandedFields] = useState<Record<string, boolean>>(initialStored.meta.expandedFields ?? {});
  const [disabledEvents, setDisabledEvents] = useState<Record<string, boolean>>(initialStored.meta.disabledEvents ?? {});
  const [disabledSubEngines, setDisabledSubEngines] = useState<Record<string, boolean>>(initialStored.meta.disabledSubEngines ?? {});
  const [disabledFilterFields, setDisabledFilterFields] = useState<Record<string, boolean>>(initialStored.meta.disabledFilterFields ?? {});
  const [mutedTags, setMutedTags] = useState<Record<string, boolean>>(initialStored.meta.mutedTags ?? {});

  const hasDisabledState =
    Object.values(disabledEvents).some(Boolean) ||
    Object.values(disabledSubEngines).some(Boolean) ||
    Object.values(disabledFilterFields).some(Boolean) ||
    Object.values(mutedTags).some(Boolean);
  const isModified =
    JSON.stringify(draft) !== JSON.stringify(sourcePlan) || hasDisabledState;

  const engines = descriptor?.engines ?? [];
  const runnableEngines = engines.filter((engine) => engine.available);
  const understandingModel = parsedQuery.understanding_model ?? parsedQuery.understanding_source ?? 'unknown';
  const compactModel = understandingModel.split(':').at(-1) ?? understandingModel;

  const fieldCatalog = useMemo(
    () => uniqueFields([...(descriptor?.fields ?? []), ...(descriptor?.available_fields ?? [])]),
    [descriptor],
  );
  const sourceFieldKeys = useMemo(() => new Set((descriptor?.fields ?? []).map((field) => field.key)), [descriptor]);
  const visibleFields = fieldCatalog.filter((field) => {
    if (!fieldAppliesToTask(field, draft.task_type)) return false;
    const taskField = Boolean(field.task_types?.includes(draft.task_type));
    return sourceFieldKeys.has(field.key) || taskField;
  });

  const eventListFields = useMemo(() => {
    const fieldMap = new Map<
      string,
      {
        key: keyof EventQuery;
        label: string;
        shortLabel: string;
        engine_id?: string | null;
        badgeBg: string;
        badgeText: string;
        badgeBorder: string;
        tagBg: string;
        tagText: string;
      }
    >();

    // 1. Discover list fields from backend descriptor (excluding full-text caption_caption_queries)
    const allDescriptorFields = [
      ...(descriptor?.fields ?? []),
      ...(descriptor?.available_fields ?? []),
    ];

    for (const field of allDescriptorFields) {
      if (
        field.value_type === 'list' &&
        field.key !== 'caption_caption_queries' &&
        fieldAppliesToTask(field, draft.task_type)
      ) {
        const shortLabel = field.label.includes('.')
          ? field.label.split('.').at(-1) || field.key
          : field.key.replace(/_queries|_list$/, '').replace(/^caption_/, '');
        const style = getFieldStyle(field.engine_id, field.key);
        fieldMap.set(field.key, {
          key: field.key as keyof EventQuery,
          label: field.label,
          shortLabel,
          engine_id: field.engine_id,
          ...style,
        });
      }
    }

    // 2. Discover any additional runtime list fields on draft.event_queries (100% dynamic)
    for (const event of draft.event_queries ?? []) {
      for (const [key, value] of Object.entries(event)) {
        if (
          Array.isArray(value) &&
          !fieldMap.has(key) &&
          key !== 'events' &&
          key !== 'event_queries' &&
          key !== 'caption_caption_queries'
        ) {
          const label = key.startsWith('caption_')
            ? `caption.${key.slice(8).replace(/_queries$/, '')}`
            : key.replace(/_queries$/, '');
          const shortLabel = label.includes('.') ? label.split('.').at(-1) || key : key;
          const style = getFieldStyle(null, key);
          fieldMap.set(key, {
            key: key as keyof EventQuery,
            label,
            shortLabel,
            engine_id: null,
            ...style,
          });
        }
      }
    }

    return [...fieldMap.values()];
  }, [descriptor, draft.task_type, draft.event_queries]);

  // Persist draft and all toggle states across reruns and review cycles
  useEffect(() => {
    try {
      const payloadToPersist: StoredDraftState = {
        draft,
        disabledEvents,
        disabledSubEngines,
        disabledFilterFields,
        mutedTags,
        expandedFields,
      };
      window.localStorage.setItem(draftStorageKey(draftId), JSON.stringify(payloadToPersist));
    } catch {
      // Local persistence is an enhancement; review and execution remain available without it.
    }
  }, [draft, draftId, disabledEvents, disabledSubEngines, disabledFilterFields, mutedTags, expandedFields]);

  const updatePlan = (update: Partial<ParsedQuery>) => setDraft((current) => ({ ...current, ...update }));
  const setFieldValue = (key: string, value: string | string[]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const getFieldValue = (key: string) => (draft as unknown as Record<string, unknown>)[key];

  const addListValue = (field: RetrievalPlanField) => {
    const value = newListValues[field.key]?.trim();
    if (!value) return;
    const current = getFieldValue(field.key);
    const values = Array.isArray(current) ? current.filter((item): item is string => typeof item === 'string') : [];
    setFieldValue(field.key, field.key === 'caption_caption_queries' ? [value] : [...values, value]);
    setNewListValues((items) => ({ ...items, [field.key]: '' }));
  };

  const removeListValue = (field: RetrievalPlanField, index: number) => {
    const current = getFieldValue(field.key);
    if (!Array.isArray(current)) return;
    setFieldValue(field.key, current.filter((_, itemIndex) => itemIndex !== index) as string[]);
  };

  const resetToUnderstanding = () => {
    window.localStorage.removeItem(draftStorageKey(draftId));
    setDraft(sourcePlan);
    setNewListValues({});
    setNewEventListValues({});
    setDisabledEvents({});
    setDisabledSubEngines({});
    setDisabledFilterFields({});
    setMutedTags({});
    setExpandedFields({});
  };

  const updateEventQuery = (eventIndex: number, update: Partial<EventQuery>) => {
    setDraft((current) => {
      const updatedEvents = (current.event_queries ?? []).map((event, index) => (
        index === eventIndex ? { ...event, ...update } : event
      ));
      const targetEvent = updatedEvents[eventIndex];
      const isPrimary = targetEvent?.is_anchor || eventIndex === 0;
      const topLevelSync: Partial<ParsedQuery> = {};
      if (isPrimary && targetEvent) {
        if (update.siglip_query !== undefined) {
          topLevelSync.siglip_embedding_query = update.siglip_query;
        }
        if (update.qwen_query !== undefined) {
          topLevelSync.qwen_embedding_query = update.qwen_query;
          topLevelSync.retrieval_query = update.qwen_query;
        }
        if (update.raw_event !== undefined && !topLevelSync.retrieval_query) {
          topLevelSync.retrieval_query = update.raw_event;
        }
      }
      return {
        ...current,
        ...topLevelSync,
        event_queries: updatedEvents,
      };
    });
  };

  const setAnchorEvent = (targetIndex: number) => {
    setDraft((current) => {
      const updatedEvents = (current.event_queries ?? []).map((event, index) => ({
        ...event,
        is_anchor: index === targetIndex,
      }));
      const target = updatedEvents[targetIndex];
      return {
        ...current,
        siglip_embedding_query: target?.siglip_query || current.siglip_embedding_query,
        qwen_embedding_query: target?.qwen_query || current.qwen_embedding_query,
        retrieval_query: target?.qwen_query || target?.raw_event || current.retrieval_query,
        event_queries: updatedEvents,
      };
    });
  };

  const toggleEventActivation = (eventId: string) => {
    setDisabledEvents((current) => {
      const isCurrentlyDisabled = Boolean(current[eventId]);
      const next = { ...current, [eventId]: !isCurrentlyDisabled };
      const nextDisabled = !isCurrentlyDisabled;

      if (nextDisabled) {
        setDraft((draftCurrent) => {
          const activeEvents = (draftCurrent.event_queries ?? []).filter(
            (e) => e.event_id !== eventId && !next[e.event_id],
          );
          const wasAnchor = draftCurrent.event_queries?.find((e) => e.event_id === eventId)?.is_anchor;
          if (wasAnchor && activeEvents.length > 0) {
            const newAnchorId = activeEvents[0].event_id;
            return {
              ...draftCurrent,
              event_queries: (draftCurrent.event_queries ?? []).map((e) => ({
                ...e,
                is_anchor: e.event_id === newAnchorId,
              })),
            };
          }
          return draftCurrent;
        });
      }
      return next;
    });
  };

  const toggleSubEngine = (eventId: string, engineKey: 'siglip' | 'qwen' | 'caption') => {
    const key = `${eventId}:${engineKey}`;
    setDisabledSubEngines((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleFilterField = (eventId: string, fieldKey: string) => {
    const key = `${eventId}:${fieldKey}`;
    setDisabledFilterFields((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleTagMuting = (eventId: string, fieldKey: string, value: string) => {
    const tagKey = `${eventId}:${fieldKey}:${value}`;
    setMutedTags((current) => ({
      ...current,
      [tagKey]: !current[tagKey],
    }));
  };

  const resetEvent = (eventIndex: number, eventId: string) => {
    const sourceEvent = sourcePlan.event_queries?.[eventIndex];
    if (!sourceEvent) return;

    setDraft((current) => ({
      ...current,
      event_queries: (current.event_queries ?? []).map((event, index) =>
        index === eventIndex ? { ...sourceEvent } : event,
      ),
    }));

    setDisabledEvents((current) => ({ ...current, [eventId]: false }));
    setDisabledSubEngines((current) => {
      const next = { ...current };
      delete next[`${eventId}:siglip`];
      delete next[`${eventId}:qwen`];
      delete next[`${eventId}:caption`];
      return next;
    });

    setDisabledFilterFields((current) => {
      const next = { ...current };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${eventId}:`)) delete next[k];
      }
      return next;
    });

    setMutedTags((current) => {
      const next = { ...current };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${eventId}:`)) delete next[k];
      }
      return next;
    });

    setNewEventListValues((current) => {
      const next = { ...current };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${eventId}:`)) delete next[k];
      }
      return next;
    });
  };

  const addEvent = () => {
    setDraft((current) => {
      const currentEvents = current.event_queries ?? [];
      if (currentEvents.length >= 3) return current;
      const newOrder = currentEvents.length;
      const newEventId = `event_${newOrder + 1}`;
      const newEvent: EventQuery = {
        event_id: newEventId,
        order: newOrder,
        raw_event: '',
        siglip_query: '',
        qwen_query: '',
        is_anchor: currentEvents.length === 0,
      };
      return {
        ...current,
        event_queries: [...currentEvents, newEvent],
      };
    });
  };

  const removeEvent = (eventIndex: number) => {
    setDraft((current) => {
      const currentEvents = current.event_queries ?? [];
      if (currentEvents.length <= 1) return current;
      const targetEventId = currentEvents[eventIndex]?.event_id;
      const remaining = currentEvents
        .filter((_, idx) => idx !== eventIndex)
        .map((e, idx) => ({
          ...e,
          order: idx,
        }));
      const hasAnchor = remaining.some((e) => e.is_anchor);
      if (!hasAnchor && remaining.length > 0) {
        remaining[0].is_anchor = true;
      }

      if (targetEventId) {
        setDisabledEvents((prev) => {
          const next = { ...prev };
          delete next[targetEventId];
          return next;
        });
        setDisabledSubEngines((prev) => {
          const next = { ...prev };
          delete next[`${targetEventId}:siglip`];
          delete next[`${targetEventId}:qwen`];
          delete next[`${targetEventId}:caption`];
          return next;
        });
        setDisabledFilterFields((prev) => {
          const next = { ...prev };
          for (const k of Object.keys(next)) {
            if (k.startsWith(`${targetEventId}:`)) delete next[k];
          }
          return next;
        });
        setMutedTags((prev) => {
          const next = { ...prev };
          for (const k of Object.keys(next)) {
            if (k.startsWith(`${targetEventId}:`)) delete next[k];
          }
          return next;
        });
      }

      return {
        ...current,
        event_queries: remaining,
      };
    });
  };

  const handleRunPlan = () => {
    const allEvents = draft.event_queries ?? [];
    const activeEvents = allEvents.filter((e) => !disabledEvents[e.event_id]);
    const effectiveEvents = activeEvents.length > 0 ? activeEvents : allEvents;

    let hasActiveVisual = false;
    let hasActiveCaption = false;
    let hasActiveOcr = false;
    let hasActiveObject = false;

    const submittedEvents: EventQuery[] = effectiveEvents.map((e, idx) => {
      const siglipDisabled = Boolean(disabledSubEngines[`${e.event_id}:siglip`]);
      const qwenDisabled = Boolean(disabledSubEngines[`${e.event_id}:qwen`]);
      const captionDisabled = Boolean(disabledSubEngines[`${e.event_id}:caption`]);

      const siglipQuery = siglipDisabled ? '' : e.siglip_query || '';
      const qwenQuery = qwenDisabled ? '' : e.qwen_query || '';
      const captionQueries = captionDisabled ? [] : e.caption_caption_queries ?? [];

      if (siglipQuery.trim()) hasActiveVisual = true;
      if (qwenQuery.trim() || captionQueries.some((s) => s.trim())) hasActiveCaption = true;

      const eventRecord = e as unknown as Record<string, unknown>;
      const sanitizedEvent: Record<string, unknown> = {
        ...e,
        order: idx,
        siglip_query: siglipQuery,
        qwen_query: qwenQuery,
        caption_caption_queries: captionQueries,
      };

      // Filter list fields: exclude if field is disabled, and exclude any muted tags
      for (const fieldConfig of eventListFields) {
        const fieldKey = fieldConfig.key;
        const isFieldDisabled = Boolean(disabledFilterFields[`${e.event_id}:${fieldKey}`]);
        if (isFieldDisabled) {
          sanitizedEvent[fieldKey] = [];
        } else {
          const currentList = Array.isArray(eventRecord[fieldKey])
            ? (eventRecord[fieldKey] as string[])
            : [];
          const activeList = currentList.filter(
            (val) => !mutedTags[`${e.event_id}:${fieldKey}:${val}`],
          );
          sanitizedEvent[fieldKey] = activeList;

          if (activeList.length > 0) {
            if (fieldConfig.engine_id === 'ocr' || fieldKey === 'ocr_queries') {
              hasActiveOcr = true;
            } else if (fieldConfig.engine_id === 'object' || fieldKey === 'object_queries') {
              hasActiveObject = true;
            } else {
              hasActiveCaption = true;
            }
          }
        }
      }

      return sanitizedEvent as unknown as EventQuery;
    });

    const hasAnchor = submittedEvents.some((e) => e.is_anchor);
    if (!hasAnchor && submittedEvents.length > 0) {
      submittedEvents[0].is_anchor = true;
    }

    const primaryEvent = submittedEvents.find((e) => e.is_anchor) ?? submittedEvents[0];

    // Auto-sync search_strategy to guarantee backend runner executes all engines with active data
    const autoSynchronizedStrategy = {
      ...draft.search_strategy,
      visual: draft.search_strategy.visual !== undefined ? (hasActiveVisual || draft.search_strategy.visual) : hasActiveVisual,
      caption: draft.search_strategy.caption !== undefined ? (hasActiveCaption || draft.search_strategy.caption) : hasActiveCaption,
      ocr: hasActiveOcr || Boolean(draft.search_strategy.ocr),
      object: hasActiveObject || Boolean(draft.search_strategy.object),
    };

    const finalPayload: ParsedQuery = {
      ...draft,
      search_strategy: autoSynchronizedStrategy,
      siglip_embedding_query: primaryEvent?.siglip_query || draft.siglip_embedding_query,
      qwen_embedding_query: primaryEvent?.qwen_query || draft.qwen_embedding_query,
      retrieval_query: primaryEvent?.qwen_query || primaryEvent?.raw_event || draft.retrieval_query,
      event_queries: submittedEvents,
    };

    onRun(finalPayload);
  };

  const updateEventList = (eventIndex: number, key: keyof EventQuery, values: string[]) => {
    updateEventQuery(eventIndex, { [key]: values });
  };

  const addEventListValue = (eventIndex: number, eventId: string, key: keyof EventQuery) => {
    const draftKey = `${eventId}:${key}`;
    const value = newEventListValues[draftKey]?.trim();
    if (!value) return;
    const event = draft.event_queries?.[eventIndex];
    const current = event?.[key];
    const values = Array.isArray(current) ? current.filter((item): item is string => typeof item === 'string') : [];
    const newItems =
      key === 'caption_caption_queries'
        ? [value]
        : value
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean);
    if (!newItems.length) return;
    updateEventList(eventIndex, key, key === 'caption_caption_queries' ? newItems : [...values, ...newItems]);
    setNewEventListValues((items) => ({ ...items, [draftKey]: '' }));
  };

  const renderField = (field: RetrievalPlanField) => {
    const current = getFieldValue(field.key);
    return (
      <div key={field.key} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
        <div className="mb-2 flex items-center gap-2">
          <label htmlFor={`plan-${field.key}`} className="min-w-0 flex-1 break-words font-mono text-[11px] font-semibold text-slate-700">{field.label}</label>
          {field.engine_id ? <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{field.engine_id}</span> : null}
        </div>
        {field.value_type === 'text' ? (
          <textarea id={`plan-${field.key}`} name={`plan-${field.key}`} rows={2} value={typeof current === 'string' ? current : ''} onChange={(event) => setFieldValue(field.key, event.target.value)} className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-5 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30" />
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {(Array.isArray(current) ? current : []).map((value, index) => (
                <span key={`${String(value)}-${index}`} className="flex max-w-full items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-700">
                  <span className="break-words">{String(value)}</span>
                  <button type="button" onClick={() => removeListValue(field, index)} aria-label={`Remove ${String(value)}`} className="shrink-0 rounded text-slate-400 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"><X className="h-3 w-3" aria-hidden="true" /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input id={`plan-${field.key}`} name={`plan-${field.key}`} type="text" value={newListValues[field.key] ?? ''} onChange={(event) => setNewListValues((items) => ({ ...items, [field.key]: event.target.value }))} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addListValue(field); } }} placeholder={`Add ${field.label}`} autoComplete="off" className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30" />
              <Button size="xs" variant="secondary" onClick={() => addListValue(field)} aria-label={`Add value to ${field.label}`}><Plus className="h-3.5 w-3.5" aria-hidden="true" /></Button>
            </div>
          </>
        )}
      </div>
    );
  };

  const header = (
    <button type="button" onClick={() => setIsCollapsed((current) => !current)} aria-expanded={!isCollapsed} aria-controls="query-plan-content" className="flex min-w-0 items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><BrainCircuit className="h-4 w-4" aria-hidden="true" /></span>
      <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">Query Understanding &amp; Plan</span><span className="block truncate text-[11px] font-normal text-slate-500">Review and edit the retrieval query plan</span></span>
      {isCollapsed ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> : <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
    </button>
  );

  return (
    <Panel
      title={header}
      action={<div className="flex items-center gap-2"><Button onClick={resetToUnderstanding} variant="ghost" size="sm" disabled={isLoading || !isModified} title="Restore Query Understanding output"><RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset</Button><Button onClick={handleRunPlan} disabled={runnableEngines.length === 0} isLoading={isLoading} variant="primary" size="sm"><Check className="mr-1 h-4 w-4" /> {isReviewMode ? 'Approve & Run' : 'Run plan'}</Button></div>}
    >
      {isCollapsed ? null : (
        <div id="query-plan-content" className="space-y-4 text-xs text-slate-700">
          <div aria-label="Input query" className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
                <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <p className="min-w-0 flex-1 break-words text-sm leading-5 text-slate-800">{draft.raw_query}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                {draft.task_type}
              </span>
              <span title={understandingModel} className="max-w-36 truncate font-mono text-[10px] text-slate-400">
                {compactModel}
              </span>
            </div>
          </div>

          {!draft.event_queries?.length && visibleFields.length ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{visibleFields.map(renderField)}</div>
          ) : null}

          {!draft.event_queries?.length ? (
            <section aria-labelledby="full-query-heading" className="space-y-2 border-t border-slate-100 pt-4">
              <div>
                <h3 id="full-query-heading" className="text-xs font-semibold text-slate-800">Full-query QE</h3>
                <p className="mt-0.5 text-[10px] text-slate-500">Query tổng trước khi phân đoạn event</p>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {([
                  ['retrieval_query', 'retrieval_query'],
                  ['siglip_embedding_query', 'SigLIP · full query'],
                  ['qwen_embedding_query', 'Qwen · full query'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="block text-[10px] font-semibold text-slate-600">
                    {label}
                    <textarea rows={3} value={draft[key] ?? ''} onChange={(event) => updatePlan({ [key]: event.target.value })} className="mt-1 w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-normal leading-4 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30" />
                  </label>
                ))}
              </div>
            </section>
          ) : null}

          {draft.event_queries?.length ? (
            <section aria-labelledby="event-query-heading" className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 id="event-query-heading" className="text-xs font-semibold text-slate-800">
                    <span>Event queries</span>
                    <span className="ml-1 text-[11px] font-normal text-slate-400">· Timeline Matrix</span>
                  </h3>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    Full Query Understanding output · KIS sequential review &amp; anchor selection
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {draft.event_queries.length < 3 && (
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={addEvent}
                      className="h-6 gap-1 text-[10px]"
                      aria-label="Add event"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add event</span>
                    </Button>
                  )}
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                    {draft.event_queries.length}/3 events
                  </span>
                </div>
              </div>

              <div
                className={`grid gap-3.5 ${
                  draft.event_queries.length === 1
                    ? 'grid-cols-1 max-w-4xl'
                    : draft.event_queries.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 lg:grid-cols-3'
                }`}
              >
                {draft.event_queries.map((event, eventIndex) => {
                  const isEventDisabled = Boolean(disabledEvents[event.event_id]);
                  const isSiglipDisabled = Boolean(disabledSubEngines[`${event.event_id}:siglip`]);
                  const isQwenDisabled = Boolean(disabledSubEngines[`${event.event_id}:qwen`]);
                  const isCaptionDisabled = Boolean(disabledSubEngines[`${event.event_id}:caption`]);

                  const captionText = event.caption_caption_queries?.[0] ?? '';
                  const isCaptionExpanded = Boolean(expandedFields[`${event.event_id}:caption_caption_queries`]);
                  const isCaptionVisible = captionText.trim().length > 0 || isCaptionExpanded;

                  const sourceEvent = sourcePlan.event_queries?.[eventIndex];
                  const isEventModified =
                    !sourceEvent ||
                    isEventDisabled ||
                    isSiglipDisabled ||
                    isQwenDisabled ||
                    isCaptionDisabled ||
                    Boolean(disabledFilterFields[`${event.event_id}:object_queries`]) ||
                    JSON.stringify(event) !== JSON.stringify(sourceEvent);

                  return (
                    <article
                      key={event.event_id}
                      className={`flex flex-col justify-between rounded-xl border p-3 transition-all ${
                        isEventDisabled
                          ? 'border-dashed border-slate-300 bg-slate-100/60 opacity-60'
                          : event.is_anchor
                          ? 'border-amber-300 bg-amber-50/20 shadow-xs ring-1 ring-amber-300/40'
                          : 'border-slate-200 bg-slate-50/30 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Step Header */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {/* Event Activation Toggle */}
                            <label
                              title={
                                isEventDisabled
                                  ? 'Click to activate this event'
                                  : 'Click to deactivate/pause this event'
                              }
                              className="mr-0.5 flex cursor-pointer items-center"
                            >
                              <input
                                type="checkbox"
                                aria-label={`Toggle event ${event.order + 1} active state`}
                                checked={!isEventDisabled}
                                onChange={() => toggleEventActivation(event.event_id)}
                                className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500"
                              />
                            </label>

                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                                isEventDisabled
                                  ? 'bg-slate-200 text-slate-400'
                                  : event.is_anchor
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {event.order + 1}
                            </span>
                            <span
                              className={`truncate font-mono text-[11px] font-semibold ${
                                isEventDisabled ? 'text-slate-400 line-through' : 'text-slate-800'
                              }`}
                            >
                              {event.event_id}
                            </span>

                            {isEventDisabled && (
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase text-slate-500">
                                PAUSED
                              </span>
                            )}

                            {!isEventDisabled && (
                              <button
                                type="button"
                                onClick={() => setAnchorEvent(eventIndex)}
                                title={
                                  event.is_anchor
                                    ? 'Primary anchor event for sequential retrieval'
                                    : 'Set as primary anchor event'
                                }
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold transition-colors ${
                                  event.is_anchor
                                    ? 'border border-amber-300 bg-amber-100 text-amber-900'
                                    : 'border border-dashed border-slate-300 text-slate-400 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700'
                                }`}
                              >
                                <Star
                                  className={`h-2.5 w-2.5 ${
                                    event.is_anchor ? 'fill-amber-500 text-amber-600' : 'text-slate-400'
                                  }`}
                                />
                                <span>{event.is_anchor ? 'ANCHOR' : 'Set anchor'}</span>
                              </button>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {/* Per-Event Reset */}
                            {isEventModified && (
                              <button
                                type="button"
                                onClick={() => resetEvent(eventIndex, event.event_id)}
                                title={`Reset event ${event.order + 1} to original output`}
                                aria-label={`Reset event ${event.order + 1}`}
                                className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-medium text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
                              >
                                <RotateCcw className="h-2.5 w-2.5" />
                                <span>Reset</span>
                              </button>
                            )}

                            {/* Remove Event Button if multiple events */}
                            {(draft.event_queries?.length ?? 0) > 1 && (
                              <button
                                type="button"
                                onClick={() => removeEvent(eventIndex)}
                                title={`Remove event ${event.order + 1}`}
                                aria-label={`Remove event ${event.order + 1}`}
                                className="rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}

                            {/* QE Metrics Pill */}
                            {(() => {
                              const eventMetrics = (
                                parsedQuery.understanding_branch_metrics?.events as
                                  | Record<string, Record<string, { status?: string }>>
                                  | undefined
                              )?.[event.event_id];
                              const successCount = eventMetrics
                                ? Object.values(eventMetrics).filter((metric) => metric.status === 'success').length
                                : null;
                              if (successCount == null) return null;
                              return (
                                <span
                                  className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                                    successCount === 3
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-amber-200 bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  QE {successCount}/3
                                </span>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Raw Query (Context Display) */}
                        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2 text-xs">
                          <div className="mb-1 flex items-center justify-between font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                            <span>raw_event</span>
                            <span className="font-normal lowercase">context</span>
                          </div>
                          <p
                            aria-label={`Event ${event.order + 1} raw_event`}
                            className="break-words text-[11px] font-normal leading-relaxed text-slate-800"
                          >
                            {event.raw_event || <span className="italic text-slate-400">No raw event context</span>}
                          </p>
                        </div>

                        {/* Text Query Streams: SigLIP (Visual), Qwen (Semantic), Caption (BM25 - Dynamic) */}
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-blue-700">
                                <input
                                  type="checkbox"
                                  aria-label={`Toggle event ${event.order + 1} SigLIP`}
                                  checked={!isSiglipDisabled}
                                  disabled={isEventDisabled}
                                  onChange={() => toggleSubEngine(event.event_id, 'siglip')}
                                  className="h-3 w-3 rounded text-blue-600 focus:ring-blue-500"
                                />
                                <span>SigLIP</span>
                              </label>
                              {isSiglipDisabled && (
                                <span className="font-mono text-[9px] text-slate-400">deactivated</span>
                              )}
                            </div>
                            <textarea
                              aria-label={`Event ${event.order + 1} SigLIP · English`}
                              rows={2}
                              disabled={isEventDisabled || isSiglipDisabled}
                              value={event.siglip_query ?? ''}
                              onChange={(changeEvent) =>
                                updateEventQuery(eventIndex, { siglip_query: changeEvent.target.value })
                              }
                              className={`w-full resize-y rounded-md border px-2.5 py-1.5 font-mono text-[11px] leading-relaxed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 ${
                                isEventDisabled || isSiglipDisabled
                                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                                  : 'border-blue-200/70 bg-blue-50/40 text-blue-950'
                              }`}
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-slate-600">
                                <input
                                  type="checkbox"
                                  aria-label={`Toggle event ${event.order + 1} Qwen`}
                                  checked={!isQwenDisabled}
                                  disabled={isEventDisabled}
                                  onChange={() => toggleSubEngine(event.event_id, 'qwen')}
                                  className="h-3 w-3 rounded text-blue-600 focus:ring-blue-500"
                                />
                                <span>Qwen</span>
                              </label>
                              {isQwenDisabled && (
                                <span className="font-mono text-[9px] text-slate-400">deactivated</span>
                              )}
                            </div>
                            <textarea
                              aria-label={`Event ${event.order + 1} Qwen · dataset language`}
                              rows={2}
                              disabled={isEventDisabled || isQwenDisabled}
                              value={event.qwen_query ?? ''}
                              onChange={(changeEvent) =>
                                updateEventQuery(eventIndex, { qwen_query: changeEvent.target.value })
                              }
                              className={`w-full resize-y rounded-md border px-2.5 py-1.5 text-xs font-normal leading-relaxed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 ${
                                isEventDisabled || isQwenDisabled
                                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                                  : 'border-slate-200 bg-white text-slate-800'
                              }`}
                            />
                          </div>

                          {/* Full description BM25 stream: caption.caption (Smart Dynamic Visibility) */}
                          {isCaptionVisible && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-slate-700">
                                  <input
                                    type="checkbox"
                                    aria-label={`Toggle event ${event.order + 1} caption.caption`}
                                    checked={!isCaptionDisabled}
                                    disabled={isEventDisabled}
                                    onChange={() => toggleSubEngine(event.event_id, 'caption')}
                                    className="h-3 w-3 rounded text-blue-600 focus:ring-blue-500"
                                  />
                                  <span>caption.caption</span>
                                </label>
                                {isCaptionDisabled && (
                                  <span className="font-mono text-[9px] text-slate-400">deactivated</span>
                                )}
                              </div>
                              <textarea
                                aria-label={`Event ${event.order + 1} caption.caption`}
                                rows={2}
                                disabled={isEventDisabled || isCaptionDisabled}
                                value={captionText}
                                onChange={(changeEvent) =>
                                  updateEventQuery(eventIndex, {
                                    caption_caption_queries: changeEvent.target.value ? [changeEvent.target.value] : [],
                                  })
                                }
                                className={`w-full resize-y rounded-md border px-2.5 py-1.5 text-xs font-normal leading-relaxed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 ${
                                  isEventDisabled || isCaptionDisabled
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                                    : 'border-slate-200 bg-white text-slate-800'
                                }`}
                              />
                            </div>
                          )}
                        </div>

                        {/* Extracted Filters & Entities (Grouped by Field with Muting & Toggle) */}
                        <div className="space-y-2 border-t border-slate-100 pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold text-slate-600">
                              Extracted Filters &amp; Clues
                            </span>
                            <span className="font-mono text-[9px] text-slate-400">
                              {eventListFields.reduce(
                                (acc, f) =>
                                  acc +
                                  (((event as unknown as Record<string, unknown>)[f.key] as
                                    | string[]
                                    | undefined)?.length ?? 0),
                                0,
                              )}{' '}
                              tags
                            </span>
                          </div>

                          {/* Per-field Tag Cards with Inline Input */}
                          <div className="space-y-1.5">
                            {eventListFields.map((fieldConfig) => {
                              const values = (event as unknown as Record<string, unknown>)[fieldConfig.key];
                              const listValues = Array.isArray(values) ? values : [];
                              const draftKey = `${event.event_id}:${fieldConfig.key}`;
                              const isFieldDisabled = Boolean(disabledFilterFields[draftKey]);
                              const isVisible =
                                listValues.length > 0 ||
                                expandedFields[draftKey] ||
                                activeInlineInput === draftKey ||
                                Boolean(newEventListValues[draftKey]);

                              if (!isVisible) return null;

                              const activeTagCount = listValues.filter(
                                (val) => !mutedTags[`${event.event_id}:${fieldConfig.key}:${val}`],
                              ).length;

                              return (
                                <div
                                  key={fieldConfig.key}
                                  className={`rounded-lg border p-2 text-[10px] transition-all ${
                                    isFieldDisabled
                                      ? 'border-slate-200 bg-slate-100/70 opacity-60'
                                      : 'border-slate-200/80 bg-white'
                                  }`}
                                >
                                  <div className="mb-1.5 flex items-center justify-between">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[9px] font-semibold text-slate-700">
                                      <input
                                        type="checkbox"
                                        aria-label={`Toggle event ${event.order + 1} ${fieldConfig.label}`}
                                        checked={!isFieldDisabled}
                                        disabled={isEventDisabled}
                                        onChange={() => toggleFilterField(event.event_id, fieldConfig.key)}
                                        className="h-3 w-3 rounded text-blue-600 focus:ring-blue-500"
                                      />
                                      <span className={`h-2 w-2 rounded-full ${fieldConfig.badgeBg}`} />
                                      <span>{fieldConfig.label}</span>
                                    </label>
                                    <span className="font-mono text-[9px] text-slate-400">
                                      {activeTagCount}/{listValues.length} active
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {listValues.map((value, valueIndex) => {
                                      const isMuted = Boolean(
                                        mutedTags[`${event.event_id}:${fieldConfig.key}:${value}`],
                                      );

                                      return (
                                        <span
                                          key={`${fieldConfig.key}-${value}-${valueIndex}`}
                                          title={
                                            isMuted
                                              ? 'Click to re-activate this tag'
                                              : 'Click to mute/deactivate this tag'
                                          }
                                          className={`inline-flex max-w-[320px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] transition-all ${
                                            isFieldDisabled || isMuted
                                              ? 'cursor-pointer border-dashed border-slate-300 bg-slate-100 text-slate-400 opacity-70 line-through'
                                              : `${fieldConfig.tagBg} ${fieldConfig.tagText} ${fieldConfig.badgeBorder} cursor-pointer hover:shadow-2xs`
                                          }`}
                                          onClick={() => {
                                            if (!isEventDisabled && !isFieldDisabled) {
                                              toggleTagMuting(event.event_id, fieldConfig.key, value);
                                            }
                                          }}
                                        >
                                          <span className="break-words font-medium">{value}</span>
                                          <button
                                            type="button"
                                            aria-label={`Remove event ${event.order + 1} ${fieldConfig.label} ${value}`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              updateEventList(
                                                eventIndex,
                                                fieldConfig.key,
                                                listValues.filter((_, idx) => idx !== valueIndex),
                                              );
                                            }}
                                            className="ml-0.5 text-slate-400 hover:text-rose-600 focus:outline-none"
                                          >
                                            <X className="h-2.5 w-2.5" />
                                          </button>
                                        </span>
                                      );
                                    })}

                                    {/* Inline Tag Pill Input */}
                                    {!isFieldDisabled && !isEventDisabled && (
                                      <div className="inline-flex items-center gap-1">
                                        <input
                                          aria-label={`Event ${event.order + 1} add ${fieldConfig.label}`}
                                          value={newEventListValues[draftKey] ?? ''}
                                          onChange={(changeEvent) =>
                                            setNewEventListValues((items) => ({
                                              ...items,
                                              [draftKey]: changeEvent.target.value,
                                            }))
                                          }
                                          onKeyDown={(keyEvent) => {
                                            if (keyEvent.key === 'Enter') {
                                              keyEvent.preventDefault();
                                              addEventListValue(eventIndex, event.event_id, fieldConfig.key);
                                            }
                                          }}
                                          placeholder={`+ ${fieldConfig.shortLabel}...`}
                                          className="w-24 rounded border border-dashed border-slate-300 bg-slate-50/60 px-1.5 py-0.5 text-[10px] text-slate-700 placeholder:text-slate-400 transition-all focus:w-44 focus:border-solid focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        />
                                        <Button
                                          size="xs"
                                          variant="secondary"
                                          onClick={() => addEventListValue(eventIndex, event.event_id, fieldConfig.key)}
                                          aria-label={`Add event ${event.order + 1} ${fieldConfig.label}`}
                                          className="h-5 px-1 py-0"
                                        >
                                          <Plus className="h-2.5 w-2.5" />
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Add Empty Field Selector (Includes empty caption.caption and empty filter fields) */}
                            {(() => {
                              const availableEmptyFilterFields = eventListFields.filter((f) => {
                                const listValues =
                                  ((event as unknown as Record<string, unknown>)[f.key] as
                                    | string[]
                                    | undefined) ?? [];
                                const draftKey = `${event.event_id}:${f.key}`;
                                return (
                                  !listValues.length &&
                                  !expandedFields[draftKey] &&
                                  activeInlineInput !== draftKey &&
                                  !newEventListValues[draftKey]
                                );
                              });

                              const emptyFieldsOptions = [
                                ...(!isCaptionVisible
                                  ? [{ key: 'caption_caption_queries', label: 'caption.caption' }]
                                  : []),
                                ...availableEmptyFilterFields.map((f) => ({ key: f.key, label: f.label })),
                              ];

                              if (!emptyFieldsOptions.length) return null;

                              return (
                                <div className="flex items-center gap-1.5 pt-1">
                                  <label
                                    htmlFor={`add-field-${event.event_id}`}
                                    className="text-[9px] font-medium text-slate-400 shrink-0"
                                  >
                                    + Add field:
                                  </label>
                                  <select
                                    id={`add-field-${event.event_id}`}
                                    value=""
                                    onChange={(e) => {
                                      const chosenKey = e.target.value as keyof EventQuery;
                                      if (chosenKey) {
                                        const targetDraftKey = `${event.event_id}:${chosenKey}`;
                                        setExpandedFields((prev) => ({ ...prev, [targetDraftKey]: true }));
                                        setActiveInlineInput(targetDraftKey);
                                      }
                                    }}
                                    className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  >
                                    <option value="">Select field...</option>
                                    {emptyFieldsOptions.map((f) => (
                                      <option key={f.key} value={f.key}>
                                        {f.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </Panel>
  );
};
