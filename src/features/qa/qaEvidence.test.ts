import { describe, expect, it } from 'vitest';
import { getQAEvidencePresentation } from './qaEvidence';

describe('getQAEvidencePresentation', () => {
  it.each([
    ['visual', 'Visual QA', 'visual', true],
    ['text_only', 'Text-only QA', 'caption', true],
    ['mock', 'Mock QA', 'qa', true],
    ['mock_error_fallback', 'Mock fallback', 'qa', true],
    ['unconfigured', 'QA unavailable', 'qa', false],
    ['error', 'QA error', 'qa', false],
    ['none', 'No evidence', 'qa', false],
  ] as const)('maps %s without conflating evidence sources', (mode, label, source, submittable) => {
    expect(getQAEvidencePresentation(mode)).toMatchObject({
      label,
      candidateSource: source,
      submittable,
    });
  });

  it('fails closed for a future evidence mode', () => {
    expect(getQAEvidencePresentation('future_mode')).toMatchObject({
      label: 'QA: future_mode',
      candidateSource: 'qa',
      submittable: false,
    });
  });
});
