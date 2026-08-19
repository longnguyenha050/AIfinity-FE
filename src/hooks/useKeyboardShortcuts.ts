import { useEffect } from 'react';

export interface KeyboardShortcutsHandlers {
  onFocusSearch?: () => void;
  onSelectCandidateByIndex?: (index: number) => void;
  onNavigateSurroundingPrev?: () => void;
  onNavigateSurroundingNext?: () => void;
  onAcceptCandidate?: () => void;
  onRejectCandidate?: () => void;
  onToggleDebugDrawer?: () => void;
  onClosePanels?: () => void;
  onApprovePlan?: () => void;
}

export function useKeyboardShortcuts({
  onFocusSearch,
  onSelectCandidateByIndex,
  onNavigateSurroundingPrev,
  onNavigateSurroundingNext,
  onAcceptCandidate,
  onRejectCandidate,
  onToggleDebugDrawer,
  onClosePanels,
  onApprovePlan,
}: KeyboardShortcutsHandlers) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept shortcuts when user is typing in input or textarea
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;

      // Ctrl + Enter (or Cmd + Enter): Approve active plan
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (onApprovePlan) {
          e.preventDefault();
          onApprovePlan();
          return;
        }
      }

      // If user is currently typing in an input box, only allow Esc
      if (isInput) {
        if (e.key === 'Escape' && onClosePanels) {
          onClosePanels();
        }
        return;
      }

      // '/' key: Focus search bar input
      if (e.key === '/' && onFocusSearch) {
        e.preventDefault();
        onFocusSearch();
        return;
      }

      // Numbers '1' through '9': Select corresponding Top-K result
      if (e.key >= '1' && e.key <= '9' && onSelectCandidateByIndex) {
        const index = parseInt(e.key, 10) - 1;
        e.preventDefault();
        onSelectCandidateByIndex(index);
        return;
      }

      // Left Arrow: Previous surrounding keyframe
      if (e.key === 'ArrowLeft' && onNavigateSurroundingPrev) {
        e.preventDefault();
        onNavigateSurroundingPrev();
        return;
      }

      // Right Arrow: Next surrounding keyframe
      if (e.key === 'ArrowRight' && onNavigateSurroundingNext) {
        e.preventDefault();
        onNavigateSurroundingNext();
        return;
      }

      // 'A' key: Accept selected candidate
      if ((e.key === 'a' || e.key === 'A') && onAcceptCandidate) {
        e.preventDefault();
        onAcceptCandidate();
        return;
      }

      // 'R' or 'X' key: Reject selected candidate
      if ((e.key === 'r' || e.key === 'R' || e.key === 'x' || e.key === 'X') && onRejectCandidate) {
        e.preventDefault();
        onRejectCandidate();
        return;
      }

      // 'D' key: Toggle Debug Drawer
      if ((e.key === 'd' || e.key === 'D') && onToggleDebugDrawer) {
        e.preventDefault();
        onToggleDebugDrawer();
        return;
      }

      // 'Escape' key: Close panels / drawers
      if (e.key === 'Escape' && onClosePanels) {
        e.preventDefault();
        onClosePanels();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    onFocusSearch,
    onSelectCandidateByIndex,
    onNavigateSurroundingPrev,
    onNavigateSurroundingNext,
    onAcceptCandidate,
    onRejectCandidate,
    onToggleDebugDrawer,
    onClosePanels,
    onApprovePlan,
  ]);
}
