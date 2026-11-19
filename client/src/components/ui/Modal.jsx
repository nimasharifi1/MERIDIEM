import { useRef } from 'react';
import { X } from 'lucide-react';

import IconButton from '@/components/ui/IconButton';
import useDialog from '@/lib/useDialog';

// Written out in full so Tailwind can find the class names.
const widths = {
  default: 'md:max-w-[640px]',
  wide: 'md:max-w-[920px]',
};

/*
  Reusable dialog: a bottom sheet on phones, a centered panel from 768px up.
  Always in the DOM so it can animate; `invisible` removes it from the tab
  order while closed (visibility is transitioned, so the closing animation
  still plays). Focus handling comes from useDialog.

  The wrapper around the panel ignores pointer events, so a click outside
  the panel reaches the scrim underneath and closes the dialog.
*/
export default function Modal({
  open,
  onClose,
  title,
  size = 'default',
  returnFocusRef,
  children,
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
        'fixed inset-0 z-50',
        'transition-[visibility] duration-(--duration-panel)',
        open ? 'visible' : 'invisible',
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={[
          'absolute inset-0 bg-ink/40',
          'transition-opacity duration-(--duration-panel) ease-meridiem',
          open ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      />

      <div className="pointer-events-none absolute inset-0 flex items-end md:items-center md:justify-center md:p-8">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={[
            'pointer-events-auto flex max-h-[85dvh] w-full flex-col bg-ivory',
            widths[size] ?? widths.default,
            'transition-[translate,opacity] duration-(--duration-panel) ease-meridiem',
            open
              ? 'translate-y-0 opacity-100'
              : 'translate-y-full opacity-0 md:translate-y-3',
          ].join(' ')}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-stone px-5 md:px-8">
            <h2 className="font-display text-h3">{title}</h2>
            <IconButton
              ref={closeRef}
              label={`Close ${title.toLowerCase()}`}
              className="-mr-3"
              onClick={onClose}
            >
              <X size={22} strokeWidth={1.5} />
            </IconButton>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-6 md:px-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
