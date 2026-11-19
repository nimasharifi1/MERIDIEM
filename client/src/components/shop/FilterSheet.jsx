import { useRef } from 'react';
import { X } from 'lucide-react';

import IconButton from '@/components/ui/IconButton';
import useDialog from '@/lib/useDialog';

/*
  Mobile/tablet bottom sheet (hidden from 1024px up, where the sidebar is used).
  It is always in the DOM so it can animate. The root switches between
  visible/invisible; because `visibility` is transitioned too, it stays
  visible while the closing animation plays, then drops out of the tab order.
*/
export default function FilterSheet({
  open,
  onClose,
  title = 'Filters',
  footer,
  children,
  returnFocusRef,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useDialog({
    open,
    onClose,
    panelRef,
    initialFocusRef: closeRef,
    returnFocusRef,
  });

  return (
    <div
      className={[
        'fixed inset-0 z-50 lg:hidden',
        'transition-[visibility] duration-(--duration-panel)',
        open ? 'visible' : 'invisible',
      ].join(' ')}
    >
      {/* Scrim: flat, no blur. Clicking it closes the sheet. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={[
          'absolute inset-0 bg-ink/40',
          'transition-opacity duration-(--duration-panel) ease-meridiem',
          open ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={[
          'absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col bg-ivory',
          'transition-[translate] duration-(--duration-panel) ease-meridiem',
          open ? 'translate-y-0' : 'translate-y-full',
        ].join(' ')}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-stone px-5 md:px-8">
          <h2 className="font-display text-h3">{title}</h2>
          <IconButton
            ref={closeRef}
            label="Close filters"
            className="-mr-3"
            onClick={onClose}
          >
            <X size={22} strokeWidth={1.5} />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 md:px-8">
          {children}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-stone px-5 py-4 md:px-8">
          {footer}
        </div>
      </div>
    </div>
  );
}
