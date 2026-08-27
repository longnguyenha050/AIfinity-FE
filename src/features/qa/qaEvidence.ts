import type { QAEvidenceMode } from '../../api/types';

export interface QAEvidencePresentation {
  badgeVariant: 'blue' | 'amber' | 'slate' | 'rose';
  candidateSource: 'visual' | 'caption' | 'qa';
  label: string;
  submittable: boolean;
}

export const getQAEvidencePresentation = (
  mode?: QAEvidenceMode | string | null,
): QAEvidencePresentation => {
  switch (mode) {
    case 'visual':
      return { badgeVariant: 'blue', candidateSource: 'visual', label: 'Visual QA', submittable: true };
    case 'text_only':
      return { badgeVariant: 'amber', candidateSource: 'caption', label: 'Text-only QA', submittable: true };
    case 'mock':
      return { badgeVariant: 'amber', candidateSource: 'qa', label: 'Mock QA', submittable: true };
    case 'mock_error_fallback':
      return { badgeVariant: 'amber', candidateSource: 'qa', label: 'Mock fallback', submittable: true };
    case 'unconfigured':
      return { badgeVariant: 'slate', candidateSource: 'qa', label: 'QA unavailable', submittable: false };
    case 'error':
      return { badgeVariant: 'rose', candidateSource: 'qa', label: 'QA error', submittable: false };
    case 'none':
    case null:
    case undefined:
      return { badgeVariant: 'slate', candidateSource: 'qa', label: 'No evidence', submittable: false };
    default:
      return { badgeVariant: 'slate', candidateSource: 'qa', label: `QA: ${mode}`, submittable: false };
  }
};
