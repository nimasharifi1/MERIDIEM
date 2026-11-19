import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Shared behavior for modal panels (the filter sheet now; the cart drawer
 * and quick view later). While `open` is true:
 *  - Escape closes
 *  - the page behind cannot scroll
 *  - Tab stays inside the panel
 *  - focus moves to `initialFocusRef`, and returns to `returnFocusRef` on close
 *
 * onClose is kept in a ref so a parent re-render (for example, a filter
 * changing while the sheet is open) does not re-run the effect and steal focus.
 */
export default function useDialog({
  open,
  onClose,
  panelRef,
  initialFocusRef,
  returnFocusRef,
}) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Wait one frame so the panel is visible before it receives focus.
    const frame = requestAnimationFrame(() =>
      initialFocusRef?.current?.focus(),
    );

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const items = panelRef.current.querySelectorAll(FOCUSABLE);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      returnFocusRef?.current?.focus();
    };
  }, [open, panelRef, initialFocusRef, returnFocusRef]);
}
