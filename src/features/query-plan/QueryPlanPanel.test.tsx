import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParsedQuery, RetrievalPlanDescriptor } from '../../api/types';
import { QueryPlanPanel } from './QueryPlanPanel';

const parsedQuery: ParsedQuery = {
  raw_query: 'Nguoi dan ong mac ao do dap xe',
  task_type: 'KIS',
  retrieval_query: 'nguoi dan ong ao do dap xe',
  siglip_embedding_query: 'Man in red shirt riding a bicycle',
  qwen_embedding_query: 'Nguoi dan ong ao do dang dap xe',
  caption_caption_queries: ['Nguoi dan ong mac ao do dang dap xe'],
  caption_actions: ['dap xe'],
  ocr_queries: [],
  object_queries: ['person', 'bicycle'],
  search_strategy: { visual: true, caption: true, ocr: false, asr: false, object: true },
  understanding_source: 'llm',
  understanding_model: 'azure_foundry:gpt-5.6-luna',
  confidence: 0.91,
  event_queries: [],
};

const eventParsedQuery: ParsedQuery = {
  ...parsedQuery,
  event_queries: [
    {
      event_id: 'event_1',
      order: 0,
      raw_event: 'Người đàn ông bước vào phòng',
      siglip_query: 'A man enters a room',
      qwen_query: 'Người đàn ông bước vào phòng',
      caption_actions: ['bước vào phòng'],
      object_queries: ['person', 'room'],
      is_anchor: true,
    },
  ],
};

const descriptor: RetrievalPlanDescriptor = {
  engines: [
    { id: 'visual', enabled: true, available: true, channels: ['siglip'] },
    { id: 'caption', enabled: true, available: true, channels: ['caption_qwen', 'caption_caption', 'caption_actions'] },
    { id: 'ocr', enabled: false, available: true, channels: ['ocr'] },
    { id: 'object', enabled: true, available: true, channels: ['object'] },
  ],
  fields: [
    { key: 'siglip_embedding_query', label: 'siglip_embedding_query', value_type: 'text', engine_id: 'visual' },
    { key: 'qwen_embedding_query', label: 'qwen_embedding_query', value_type: 'text', engine_id: 'caption' },
    { key: 'caption_caption_queries', label: 'caption.caption', value_type: 'list', engine_id: 'caption' },
    { key: 'caption_scene_queries', label: 'caption.scene', value_type: 'list', engine_id: 'caption' },
    { key: 'caption_actions', label: 'caption.actions', value_type: 'list', engine_id: 'caption' },
    { key: 'object_queries', label: 'object.objects_list', value_type: 'list', engine_id: 'object' },
    { key: 'ocr_queries', label: 'ocr.ocr_concat', value_type: 'list', engine_id: 'ocr' },
    { key: 'caption_relations', label: 'caption.relations', value_type: 'list', engine_id: 'caption' },
    { key: 'events', label: 'events', value_type: 'list', task_types: ['TRAKE'] },
  ],
  available_fields: [],
};

describe('QueryPlanPanel', () => {
  it('renders flat query fallback when no event queries and submits the plan', () => {
    const onRun = vi.fn();
    render(<QueryPlanPanel parsedQuery={parsedQuery} descriptor={descriptor} draftId="query-1" onRun={onRun} isLoading={false} />);

    expect(screen.getByText('Nguoi dan ong mac ao do dap xe')).toBeInTheDocument();
    expect(screen.getByText('Full-query QE')).toBeInTheDocument();
    expect(screen.getAllByDisplayValue('Man in red shirt riding a bicycle').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalled();
  });

  it('shows metadata model and compact model label', () => {
    render(<QueryPlanPanel parsedQuery={parsedQuery} descriptor={descriptor} draftId="query-2" onRun={vi.fn()} isLoading={false} />);

    expect(screen.getByText('gpt-5.6-luna')).toBeInTheDocument();
    expect(screen.getByText('KIS')).toBeInTheDocument();
    expect(screen.queryByText('Confidence')).not.toBeInTheDocument();
  });

  it('blocks execution when QU selected only an unavailable engine', () => {
    const asrDescriptor: RetrievalPlanDescriptor = {
      engines: [{ id: 'asr', enabled: true, available: false, channels: ['asr'], unavailable_reason: 'No live ASR field' }],
      fields: [],
      available_fields: [],
    };
    render(<QueryPlanPanel parsedQuery={{ ...parsedQuery, search_strategy: { visual: false, caption: false, ocr: false, asr: true, object: false } }} descriptor={asrDescriptor} draftId="query-3" onRun={vi.fn()} isLoading={false} />);

    expect(screen.getByRole('button', { name: /Approve & Run/i })).toBeDisabled();
  });

  it('collapses exactly like Debug and Runtime without rendering a body', () => {
    render(<QueryPlanPanel parsedQuery={parsedQuery} descriptor={descriptor} draftId="query-4" onRun={vi.fn()} isLoading={false} />);

    fireEvent.click(screen.getByRole('button', { name: /Query Understanding & Plan/i }));
    expect(screen.queryByLabelText('Input query')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Query Understanding & Plan/i }));
    expect(screen.getByLabelText('Input query')).toBeInTheDocument();
  });

  it('shows and submits the full per-event query understanding output', () => {
    const onRun = vi.fn();
    render(<QueryPlanPanel parsedQuery={eventParsedQuery} descriptor={descriptor} draftId="query-events" onRun={onRun} isLoading={false} />);

    expect(screen.getByText('Event queries')).toBeInTheDocument();
    expect(screen.getByDisplayValue('A man enters a room')).toBeInTheDocument();
    expect(screen.getByText('bước vào phòng')).toBeInTheDocument();
    expect(screen.getAllByText('person').length).toBeGreaterThan(0);
    expect(screen.getByText('room')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Event 1 SigLIP · English'), { target: { value: 'A person enters an indoor room' } });
    fireEvent.change(screen.getByLabelText('+ Add field:'), { target: { value: 'caption_scene_queries' } });
    fireEvent.change(screen.getByLabelText('Event 1 add caption.scene'), { target: { value: 'phòng trong nhà' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add event 1 caption.scene' }));
    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      event_queries: [expect.objectContaining({
        siglip_query: 'A person enters an indoor room',
        caption_scene_queries: ['phòng trong nhà'],
      })],
    }));
  });

  it('renders multi-event timeline sequence and allows switching the anchor event and removing tags', () => {
    const onRun = vi.fn();
    const multiEventParsedQuery: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Người đàn ông mặc áo đỏ vào phòng',
          siglip_query: 'A man in red shirt enters room',
          qwen_query: 'Người đàn ông mặc áo đỏ vào phòng',
          object_queries: ['person', 'shirt'],
          is_anchor: true,
        },
        {
          event_id: 'event_2',
          order: 1,
          raw_event: 'Mở vali màu đen lấy khẩu súng',
          siglip_query: 'Opens black suitcase and takes out pistol',
          qwen_query: 'Mở vali đen lấy súng',
          object_queries: ['suitcase', 'pistol'],
          ocr_queries: ['GLOCK'],
          is_anchor: false,
        },
        {
          event_id: 'event_3',
          order: 2,
          raw_event: 'Cầm súng bắn qua cửa sổ',
          siglip_query: 'Shoots through window',
          qwen_query: 'Bắn qua cửa sổ',
          caption_actions: ['bắn qua cửa sổ'],
          is_anchor: false,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={multiEventParsedQuery} descriptor={descriptor} draftId="query-multi-events" onRun={onRun} isLoading={false} />);

    // All 3 events rendered
    expect(screen.getByText('3/3 events')).toBeInTheDocument();
    expect(screen.getByLabelText('Event 1 raw_event')).toHaveTextContent('Người đàn ông mặc áo đỏ vào phòng');
    expect(screen.getByLabelText('Event 2 raw_event')).toHaveTextContent('Mở vali màu đen lấy khẩu súng');
    expect(screen.getByLabelText('Event 3 raw_event')).toHaveTextContent('Cầm súng bắn qua cửa sổ');

    // Tags and category badges
    expect(screen.getByText('GLOCK')).toBeInTheDocument();
    expect(screen.getByText('suitcase')).toBeInTheDocument();

    // Switch anchor to Event 2
    const setAnchorButtons = screen.getAllByRole('button', { name: /Set anchor/i });
    fireEvent.click(setAnchorButtons[0]);
    const removeShirtButton = screen.getByRole('button', { name: 'Remove event 1 object.objects_list shirt' });
    fireEvent.click(removeShirtButton);
    expect(screen.queryByRole('button', { name: 'Remove event 1 object.objects_list shirt' })).not.toBeInTheDocument();

    // Batch add tags with comma separation
    fireEvent.change(screen.getByLabelText('Event 1 add object.objects_list'), { target: { value: 'jacket, shoes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add event 1 object.objects_list' }));
    expect(screen.getByText('jacket')).toBeInTheDocument();
    expect(screen.getByText('shoes')).toBeInTheDocument();

    // Submit plan
    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      event_queries: [
        expect.objectContaining({
          event_id: 'event_1',
          is_anchor: false,
          object_queries: ['person', 'jacket', 'shoes'],
        }),
        expect.objectContaining({
          event_id: 'event_2',
          is_anchor: true,
          object_queries: ['suitcase', 'pistol'],
        }),
        expect.objectContaining({
          event_id: 'event_3',
          is_anchor: false,
        }),
      ],
    }));
  });

  it('supports deactivating individual events and sub-engines without losing draft text', () => {
    const onRun = vi.fn();
    const multiEventParsedQuery: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Event 1 raw',
          siglip_query: 'Event 1 visual',
          qwen_query: 'Event 1 semantic',
          is_anchor: true,
        },
        {
          event_id: 'event_2',
          order: 1,
          raw_event: 'Event 2 raw',
          siglip_query: 'Event 2 visual',
          qwen_query: 'Event 2 semantic',
          is_anchor: false,
        },
        {
          event_id: 'event_3',
          order: 2,
          raw_event: 'Event 3 raw',
          siglip_query: 'Event 3 visual',
          qwen_query: 'Event 3 semantic',
          is_anchor: false,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={multiEventParsedQuery} descriptor={descriptor} draftId="query-deactivate-test" onRun={onRun} isLoading={false} />);

    // Deactivate Event 2
    const event2Toggle = screen.getByLabelText('Toggle event 2 active state');
    expect(event2Toggle).toBeChecked();
    fireEvent.click(event2Toggle);
    expect(event2Toggle).not.toBeChecked();
    expect(screen.getByText('PAUSED')).toBeInTheDocument();

    // Deactivate SigLIP on Event 1
    const event1SiglipToggle = screen.getByLabelText('Toggle event 1 SigLIP');
    expect(event1SiglipToggle).toBeChecked();
    fireEvent.click(event1SiglipToggle);
    expect(event1SiglipToggle).not.toBeChecked();
    expect(screen.getByLabelText('Event 1 SigLIP · English')).toBeDisabled();
    expect(screen.getByLabelText('Event 1 SigLIP · English')).toHaveValue('Event 1 visual');

    // Submit
    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    // Active events are Event 1 and Event 3. Event 1 has empty siglip_query because it was deactivated.
    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      event_queries: [
        expect.objectContaining({
          event_id: 'event_1',
          siglip_query: '',
          qwen_query: 'Event 1 semantic',
          is_anchor: true,
        }),
        expect.objectContaining({
          event_id: 'event_3',
          siglip_query: 'Event 3 visual',
          qwen_query: 'Event 3 semantic',
        }),
      ],
    }));
  });

  it('supports resetting a single modified event and dynamically adding a new event', () => {
    const onRun = vi.fn();
    const twoEventParsedQuery: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Original Event 1',
          siglip_query: 'Original visual 1',
          qwen_query: 'Original semantic 1',
          is_anchor: true,
        },
        {
          event_id: 'event_2',
          order: 1,
          raw_event: 'Original Event 2',
          siglip_query: 'Original visual 2',
          qwen_query: 'Original semantic 2',
          is_anchor: false,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={twoEventParsedQuery} descriptor={descriptor} draftId="query-reset-single-test" onRun={onRun} isLoading={false} />);

    // Modify Event 1 and Event 2
    fireEvent.change(screen.getByLabelText('Event 1 SigLIP · English'), { target: { value: 'Modified visual 1' } });
    fireEvent.change(screen.getByLabelText('Event 2 SigLIP · English'), { target: { value: 'Modified visual 2' } });

    // Reset only Event 1
    const resetEvent1Button = screen.getByRole('button', { name: 'Reset event 1' });
    fireEvent.click(resetEvent1Button);

    // Event 1 reverted, Event 2 keeps its modification
    expect(screen.getByLabelText('Event 1 SigLIP · English')).toHaveValue('Original visual 1');
    expect(screen.getByLabelText('Event 2 SigLIP · English')).toHaveValue('Modified visual 2');

    // Add event 3
    const addEventButton = screen.getByRole('button', { name: 'Add event' });
    fireEvent.click(addEventButton);
    expect(screen.getByText('3/3 events')).toBeInTheDocument();
    expect(screen.getByLabelText('Event 3 raw_event')).toBeInTheDocument();
  });

  it('supports tag-level muting, field category toggles, and caption.caption BM25 stream', () => {
    const onRun = vi.fn();
    const testParsedQuery: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'A man in red shirt',
          siglip_query: 'man in red shirt',
          qwen_query: 'người đàn ông áo đỏ',
          caption_caption_queries: ['A full descriptive sentence about a man in red shirt.'],
          object_queries: ['person', 'shirt', 'hat'],
          caption_actions: ['walking', 'smiling'],
          is_anchor: true,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={testParsedQuery} descriptor={descriptor} draftId="query-tag-muting-test" onRun={onRun} isLoading={false} />);

    // 1. Check caption.caption is rendered in a dedicated textarea
    const captionTextarea = screen.getByLabelText('Event 1 caption.caption');
    expect(captionTextarea).toHaveValue('A full descriptive sentence about a man in red shirt.');
    fireEvent.change(captionTextarea, { target: { value: 'Updated caption sentence.' } });

    // 2. Tag-level muting: Click on tag 'shirt' to mute it
    const shirtTag = screen.getByText('shirt').parentElement;
    expect(shirtTag).toBeInTheDocument();
    fireEvent.click(shirtTag!);
    expect(shirtTag).toHaveClass('line-through');
    // 3. Field-level deactivation: Uncheck caption.actions category
    const actionsCategoryToggle = screen.getByLabelText('Toggle event 1 caption.actions');
    expect(actionsCategoryToggle).toBeChecked();
    fireEvent.click(actionsCategoryToggle);
    expect(actionsCategoryToggle).not.toBeChecked();

    // 4. Submit plan and assert sanitized payload
    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      event_queries: [
        expect.objectContaining({
          caption_caption_queries: ['Updated caption sentence.'],
          object_queries: ['person', 'hat'], // 'shirt' excluded because muted
          caption_actions: [], // actions excluded because category deactivated
        }),
      ],
    }));
  });

  it('automatically synchronizes search_strategy for OCR and Object when user has active tags', () => {
    const onRun = vi.fn();
    const quWithoutOcrStrategy: ParsedQuery = {
      ...parsedQuery,
      search_strategy: { visual: true, caption: true, ocr: false, asr: false, object: false },
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Sign with Vinamilk text',
          siglip_query: 'a billboard',
          qwen_query: 'biển quảng cáo',
          ocr_queries: ['Vinamilk'],
          object_queries: ['sign'],
          is_anchor: true,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={quWithoutOcrStrategy} descriptor={descriptor} draftId="query-auto-sync-test" onRun={onRun} isLoading={false} />);

    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      search_strategy: expect.objectContaining({
        visual: true,
        caption: true,
        ocr: true, // auto-enabled because of active ocr_queries
        object: true, // auto-enabled because of active object_queries
      }),
    }));
  });

  it('hides empty caption.caption and allows adding it via the + Add field dropdown', () => {
    const onRun = vi.fn();
    const eventWithoutCaption: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Aerial view of a dam',
          siglip_query: 'aerial view of a dam',
          qwen_query: 'đập thủy điện nhìn từ trên cao',
          caption_caption_queries: [], // Empty
          object_queries: ['dam'],
          is_anchor: true,
        },
      ],
    };

    render(<QueryPlanPanel parsedQuery={eventWithoutCaption} descriptor={descriptor} draftId="query-empty-caption-test" onRun={onRun} isLoading={false} />);

    // Initially empty caption.caption is not in document
    expect(screen.queryByLabelText('Event 1 caption.caption')).not.toBeInTheDocument();

    // Select caption.caption from + Add field dropdown
    const addFieldSelect = screen.getByLabelText('+ Add field:');
    fireEvent.change(addFieldSelect, { target: { value: 'caption_caption_queries' } });

    // Now caption.caption textarea is rendered
    const captionTextarea = screen.getByLabelText('Event 1 caption.caption');
    expect(captionTextarea).toBeInTheDocument();
    fireEvent.change(captionTextarea, { target: { value: 'A detailed overview of the dam structure.' } });

    // Submit
    fireEvent.click(screen.getByRole('button', { name: /Approve & Run/i }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({
      event_queries: [
        expect.objectContaining({
          caption_caption_queries: ['A detailed overview of the dam structure.'],
        }),
      ],
    }));
  });

  it('persists deactivated and muted state in localStorage across reruns without losing text', () => {
    const onRun = vi.fn();
    const persistenceQuery: ParsedQuery = {
      ...parsedQuery,
      event_queries: [
        {
          event_id: 'event_1',
          order: 0,
          raw_event: 'Event 1 raw',
          siglip_query: 'Event 1 visual',
          qwen_query: 'Event 1 semantic',
          object_queries: ['cat', 'dog'],
          is_anchor: true,
        },
      ],
    };

    const { unmount } = render(<QueryPlanPanel parsedQuery={persistenceQuery} descriptor={descriptor} draftId="query-persist-test" onRun={onRun} isLoading={false} />);

    // Deactivate Qwen
    const qwenToggle = screen.getByLabelText('Toggle event 1 Qwen');
    fireEvent.click(qwenToggle);
    expect(qwenToggle).not.toBeChecked();

    // Mute 'cat' tag
    const catTag = screen.getByText('cat').parentElement;
    fireEvent.click(catTag!);
    expect(catTag).toHaveClass('line-through');

    // Unmount and re-mount (simulating rerun / refresh with same draftId)
    unmount();

    render(<QueryPlanPanel parsedQuery={persistenceQuery} descriptor={descriptor} draftId="query-persist-test" onRun={onRun} isLoading={false} />);

    // Re-verify Qwen remains deactivated but its text is preserved!
    const reloadedQwenToggle = screen.getByLabelText('Toggle event 1 Qwen');
    expect(reloadedQwenToggle).not.toBeChecked();
    const reloadedQwenTextarea = screen.getByLabelText('Event 1 Qwen · dataset language');
    expect(reloadedQwenTextarea).toBeDisabled();
    expect(reloadedQwenTextarea).toHaveValue('Event 1 semantic');

    // Re-verify 'cat' tag remains muted
    const reloadedCatTag = screen.getByText('cat').parentElement;
    expect(reloadedCatTag).toHaveClass('line-through');
  });
});
