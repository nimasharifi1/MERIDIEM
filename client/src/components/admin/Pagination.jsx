import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';

// Previous / Next for an admin list. `to(page)` gives the link target for a page number.
export default function Pagination({ page, pageCount, to }) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label="Pages"
      className="mt-8 flex items-center justify-between gap-4"
    >
      {page > 1 ? (
        <Button as={Link} to={to(page - 1)} variant="secondary">
          Previous
        </Button>
      ) : (
        <span />
      )}
      <p className="text-small text-umber">
        Page {page} of {pageCount}
      </p>
      {page < pageCount ? (
        <Button as={Link} to={to(page + 1)} variant="secondary">
          Next
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
