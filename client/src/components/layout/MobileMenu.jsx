import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

import IconButton from '@/components/ui/IconButton';
import Wordmark from '@/components/layout/Wordmark';

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/*
  Full-screen ivory sheet with large serif links.
  It is always in the DOM so it can animate; `invisible` (visibility: hidden)
  removes it from the tab order and from screen readers while closed.

  While open: Escape closes, the page behind cannot scroll, Tab stays inside
  the menu, and focus returns to the button that opened it.
*/
export default function MobileMenu({ open, onClose, links, triggerRef }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Wait one frame so the sheet is visible before it receives focus.
    const frame = requestAnimationFrame(() => closeRef.current?.focus());

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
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
      triggerRef?.current?.focus();
    };
  }, [open, onClose, triggerRef]);

  return (
    <div
      id="mobile-menu"
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className={[
        'fixed inset-0 z-50 flex flex-col bg-ivory lg:hidden',
        'transition-[opacity,visibility,translate] duration-(--duration-panel) ease-meridiem',
        open
          ? 'visible translate-y-0 opacity-100'
          : 'invisible -translate-y-2 opacity-0',
      ].join(' ')}
    >
      <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-stone">
        <Wordmark />
        <IconButton
          ref={closeRef}
          label="Close menu"
          className="-mr-3"
          onClick={onClose}
        >
          <X size={22} strokeWidth={1.5} />
        </IconButton>
      </div>

      <nav
        aria-label="Mobile"
        className="container-page flex-1 overflow-y-auto py-8"
      >
        <ul>
          {links.map((link) => (
            <li key={link.to} className="border-b border-stone">
              <Link
                to={link.to}
                onClick={onClose}
                className="block py-4 font-display text-h1 font-light"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <ul className="mt-8 flex flex-col gap-4">
          <li>
            <Link to="/search" onClick={onClose} className="type-label">
              Search
            </Link>
          </li>
          <li>
            <Link to="/account" onClick={onClose} className="type-label">
              Account
            </Link>
          </li>
          <li>
            <Link to="/wishlist" onClick={onClose} className="type-label">
              Wishlist
            </Link>
          </li>
          <li>
            <Link to="/contact" onClick={onClose} className="type-label">
              Contact
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
