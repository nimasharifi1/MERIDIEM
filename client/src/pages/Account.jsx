import { useState } from 'react';

import Button from '@/components/ui/Button';
import ProfileForm from '@/components/account/ProfileForm';
import PasswordForm from '@/components/account/PasswordForm';
import AddressBook from '@/components/account/AddressBook';
import Wishlist from '@/components/account/Wishlist';
import { useAuth } from '@/context/auth';
import useDocumentTitle from '@/lib/useDocumentTitle';

// `wide` lets a section (the wishlist grid) use the full page width instead of a form-sized column.
function Section({ title, wide = false, children }) {
  return (
    <section aria-label={title} className="mt-16 border-t border-stone pt-8">
      <h2 className="font-display text-h3">{title}</h2>
      <div className={wide ? 'mt-6' : 'mt-6 max-w-160'}>{children}</div>
    </section>
  );
}

// Orders get their own section here in Phase 5 Task 5.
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
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="type-label text-umber">Account</p>
          <h1 className="mt-4 font-display text-h1 font-light">
            Hello, {user.name}.
          </h1>
        </div>
        <Button variant="secondary" loading={pending} onClick={handleLogout}>
          Sign out
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-small text-error">
          {error}
        </p>
      )}

      <Section title="Wishlist" wide>
        <Wishlist />
      </Section>
      <Section title="Profile">
        <ProfileForm />
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
      <Section title="Saved addresses">
        <AddressBook />
      </Section>
    </main>
  );
}
