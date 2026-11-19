import { Link } from 'react-router-dom';
import Button from '@/components/ui/Button';

export default function NotFound() {
  return (
    <main className="container-page section-y">
      <p className="type-label text-umber">Error 404</p>
      <h1 className="mt-6 font-display text-h1 font-light">
        This page has gone quiet.
      </h1>
      <p className="mt-6 max-w-[62ch] text-body text-umber">
        The page you are looking for does not exist or has moved.
      </p>
      <div className="mt-12">
        <Button as={Link} to="/">
          Back to home
        </Button>
      </div>
    </main>
  );
}
