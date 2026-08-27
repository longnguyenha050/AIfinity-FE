let lockCount = 0;
let originalOverflow = '';

/**
 * Reference-counted body scroll lock manager.
 * Safely handles nested and stacked modals/drawers without permanently locking scroll.
 */
export const lockBodyScroll = (): (() => void) => {
  if (typeof document === 'undefined') return () => {};

  if (lockCount === 0) {
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  lockCount++;

  let isUnlocked = false;
  return () => {
    if (isUnlocked) return;
    isUnlocked = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.body.style.overflow = originalOverflow || '';
    }
  };
};
