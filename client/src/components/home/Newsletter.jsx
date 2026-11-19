import { useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/*
  Real validation now; storage arrives in Phase 3 (POST /api/newsletter, which
  saves to newsletter_subscribers). Until then the success message says plainly
  that nothing is saved.
*/
export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setDone(true);
  }

  return (
    <section
      aria-labelledby="newsletter-heading"
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <h2 id="newsletter-heading" className="font-display text-h2">
            Letters from Meridiem.
          </h2>
          <p className="mt-4 max-w-[46ch] text-body text-umber">
            New arrivals, and the occasional note on fabric and care. No more
            than once a month.
          </p>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          {done ? (
            <div role="status">
              <p className="font-display text-h3">
                Thank you. You are on the list.
              </p>
              <p className="mt-3 text-small text-umber">
                Development note: addresses are not saved yet. Storage is
                connected in Phase 3.
              </p>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={handleSubmit}
              className="flex items-end gap-4"
            >
              <Input
                className="flex-1"
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                error={error}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError('');
                }}
              />
              <Button type="submit">Subscribe</Button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
