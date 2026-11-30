import { useEffect, useRef, type RefObject } from 'react';

/**
 * Practical modal a11y: Esc to close, restore focus to opener, focus first focusable.
 */
export function useModalA11y(options: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Optional container ref; if omitted a local ref is returned for the dialog root. */
  readonly containerRef?: RefObject<HTMLElement | null>;
}): RefObject<HTMLElement | null> {
  const localRef = useRef<HTMLElement | null>(null);
  const containerRef = options.containerRef ?? localRef;
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!options.isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const root = containerRef.current;
    const focusables = root
      ? root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      : [];
    const first = focusables[0];
    if (first) {
      window.setTimeout(() => first.focus(), 0);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        options.onClose();
        return;
      }
      if (e.key !== 'Tab' || !root || focusables.length === 0) return;
      const list = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (list.length === 0) return;
      const firstEl = list[0];
      const lastEl = list[list.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [options.isOpen, options.onClose, containerRef]);

  return containerRef;
}
