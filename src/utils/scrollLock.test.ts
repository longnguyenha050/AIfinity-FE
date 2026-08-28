import { describe, expect, it, beforeEach } from 'vitest';
import { lockBodyScroll } from './scrollLock';

describe('lockBodyScroll Utility', () => {
  beforeEach(() => {
    document.body.style.overflow = '';
  });

  it('locks body scroll on single modal open and unlocks on close', () => {
    const unlock = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    unlock();
    expect(document.body.style.overflow).toBe('');
  });

  it('handles nested modal locks via reference counting without premature unlocking', () => {
    const unlockModal1 = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    const unlockModal2 = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    // Closing modal 2 should keep scroll locked because modal 1 is still open
    unlockModal2();
    expect(document.body.style.overflow).toBe('hidden');

    // Closing modal 1 should finally restore body scroll
    unlockModal1();
    expect(document.body.style.overflow).toBe('');
  });

  it('safely handles repeated unlock calls without negative count', () => {
    const unlock = lockBodyScroll();
    unlock();
    unlock();
    expect(document.body.style.overflow).toBe('');

    // Future locks should work normally
    const unlock2 = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');
    unlock2();
    expect(document.body.style.overflow).toBe('');
  });
});
