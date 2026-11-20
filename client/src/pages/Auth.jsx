import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import TextLink from '@/components/ui/TextLink';
import { useAuth } from '@/context/auth';
import useDocumentTitle from '@/lib/useDocumentTitle';

const COPY = {
  login: {
    title: 'Sign in',
    button: 'Sign in',
    switchText: 'New to Meridiem?',
    switchLabel: 'Create an account',
    switchTo: '/register',
  },
  register: {
    title: 'Create an account',
    button: 'Create account',
    switchText: 'Already have an account?',
    switchLabel: 'Sign in',
    switchTo: '/login',
  },
};

// Where to go after signing in: the page the visitor came from, but only if it is
// one of our own paths (never "//other-site.com").
function destination(from) {
  const path = from?.pathname;
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//')
  )
    return '/account';
  return path + (from.search ?? '');
}

/* One page for both forms: register only adds a name field. */
export default function Auth({ mode }) {
  const { user, login, register } = useAuth();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const copy = COPY[mode];

  useDocumentTitle(copy.title);

  // Already signed in, or just signed in: leave this page.
  if (user) return <Navigate to={destination(location.state?.from)} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));

    setPending(true);
    setError(null);
    try {
      if (mode === 'login') await login(data.email, data.password);
      else await register(data.name, data.email, data.password);
      // On success the user state changes and the <Navigate> above takes over.
    } catch (caught) {
      setError(caught);
      setPending(false);
    }
  }

  // Field errors show under their input; anything else shows above the button.
  const fields = error?.fields ?? {};
  const formError = error && !error.fields ? error.message : null;

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <div className="mx-auto max-w-[440px]">
        <p className="type-label text-umber">Account</p>
        <h1 className="mt-4 font-display text-h1 font-light">{copy.title}</h1>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="mt-10 flex flex-col gap-8"
        >
          {mode === 'register' && (
            <Input
              label="Name"
              name="name"
              autoComplete="name"
              error={fields.name}
            />
          )}
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            error={fields.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            hint={mode === 'register' ? 'At least 8 characters.' : undefined}
            error={fields.password}
          />

          {formError && (
            <p role="alert" className="text-small text-error">
              {formError}
            </p>
          )}

          <Button type="submit" fullWidth loading={pending}>
            {copy.button}
          </Button>
        </form>

        <p className="mt-8 text-small text-umber">
          {copy.switchText}{' '}
          <TextLink
            as={Link}
            to={copy.switchTo}
            state={location.state}
            className="text-ink"
          >
            {copy.switchLabel}
          </TextLink>
        </p>
      </div>
    </main>
  );
}
