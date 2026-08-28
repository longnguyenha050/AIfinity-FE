import type { Page } from '@playwright/test';

const now = '2026-08-20T03:00:00Z';

export async function mockWorkflowApi(page: Page, task: 'KIS' | 'QA') {
  const baseRecord = {
    query_id: 'query-e2e',
    raw_query: 'test query',
    mode: 'auto',
    task_type: task,
    version: 1,
    created_at: now,
    updated_at: now,
    audit_log: [],
  };
  const workflowResult =
    task === 'KIS'
      ? {
          task_type: 'KIS',
          query_id: 'query-e2e',
          results: [{
            video_id: 'L01_V001',
            frame_id: 505,
            score: 0.98,
            source: 'visual',
            timestamp: 20.2,
            keyframe_index: 42,
            thumbnail_url: '/api/v1/keyframes/L01_V001/505/image?keyframe_index=42',
            metadata: { keyframe_index: 42 },
          }],
        }
      : {
          task_type: 'QA',
          query_id: 'query-e2e',
          answer: 'màu xanh',
          confidence: 0.91,
          video_id: 'L05_V005',
          frame_id: 888,
          evidence_mode: 'visual',
        };

  await page.route('**/health', (route) => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/api/v1/health/db', (route) => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/api/v1/keyframes/*/*/image*', (route) =>
    route.fulfill({ status: 204 })
  );
  await page.route('**/api/v1/queries/history?*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/queries', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ json: { ...baseRecord, state: 'CREATED' } });
    } else {
      await route.continue();
    }
  });
  await page.route('**/api/v1/queries/query-e2e/understand', (route) =>
    route.fulfill({ json: { ...baseRecord, state: 'SEARCHING', version: 2 } })
  );
  await page.route('**/api/v1/queries/query-e2e/execute', (route) =>
    route.fulfill({ json: workflowResult })
  );
  await page.route('**/api/v1/queries/query-e2e/result', (route) =>
    route.fulfill({ json: workflowResult })
  );
  await page.route('**/api/v1/queries/query-e2e', (route) =>
    route.fulfill({ json: { ...baseRecord, state: 'COMPLETED', version: 3 } })
  );
  await page.route('**/api/v1/queries/query-e2e/trace', (route) =>
    route.fulfill({ json: { ...baseRecord, state: 'COMPLETED', version: 3 } })
  );
}
