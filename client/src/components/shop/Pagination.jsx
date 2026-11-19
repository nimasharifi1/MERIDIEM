import { ChevronLeft, ChevronRight } from 'lucide-react';
import IconButton from '@/components/ui/IconButton';

/*
  Numbered pages. Fine while the catalog has a handful of pages;
  with a large catalog we would add "…" gaps.
*/
export default function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null;

  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);

  return (
    <nav
      aria-label="Pagination"
      className="mt-16 flex items-center justify-center gap-1"
    >
      <IconButton
        label="Previous page"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        className="disabled:pointer-events-none disabled:opacity-40"
      >
        <ChevronLeft size={20} strokeWidth={1.5} />
      </IconButton>

      {pages.map((number) => (
        <button
          key={number}
          type="button"
          aria-label={`Page ${number}`}
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onChange(number)}
          className={[
            'flex size-11 items-center justify-center rounded-control text-small',
            'transition-colors duration-(--duration-hover) ease-meridiem',
            number === page ? 'bg-ink text-ivory' : 'hover:bg-bone',
          ].join(' ')}
        >
          {number}
        </button>
      ))}

      <IconButton
        label="Next page"
        disabled={page === pageCount}
        onClick={() => onChange(page + 1)}
        className="disabled:pointer-events-none disabled:opacity-40"
      >
        <ChevronRight size={20} strokeWidth={1.5} />
      </IconButton>
    </nav>
  );
}
