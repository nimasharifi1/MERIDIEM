import { useEffect } from 'react';

/** Sets the browser tab title while a page is mounted, then restores it. */
export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Meridiem` : 'Meridiem';
    return () => {
      document.title = 'Meridiem';
    };
  }, [title]);
}
