import { useState } from 'react';

import Button from '@/components/ui/Button';
import { useAuth } from '@/context/auth';
import useDocumentTitle from '@/lib/useDocumentTitle';

// Task 5 grows this into the full account area (profile, password, addresses).
export default function Account() {
  const { user, logout } = useAuth();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useDocumentTitle('Account');

  async function handleLogout() {
    setPending(true);
    setError('');
    try {
      await logout(); // the route guard then sends you to the sign-in page
    } catch (caught) {
      setError(caught.message);
      setPending(false);
    }
  }

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <p className="type-label text-umber">Account</p>
      <h1 className="mt-4 font-display text-h1 font-light">
        Hello, {user.name}.
      </h1>
      <p className="mt-4 text-body text-umber">{user.email}</p>

      <div className="mt-12 max-w-[440px]">
        {error && (
          <p role="alert" className="mb-4 text-small text-error">
            {error}
          </p>
        )}
        <Button variant="secondary" loading={pending} onClick={handleLogout}>
          Sign out
        </Button>
      </div>
    </main>
  );
}
