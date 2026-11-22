import { useSearchParams } from 'react-router-dom';

import { Section } from '@/components/admin/fields';
import Pagination from '@/components/admin/Pagination';
import Input from '@/components/ui/Input';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { apiSend } from '@/lib/api';
import { formatDate } from '@/lib/orders';
import useAction from '@/lib/useAction';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

function MessageRow({ message, onChanged }) {
  const action = useAction();

  function remove() {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    if (
      !window.confirm(
        `Delete the message from ${message.name}? This cannot be undone.`,
      )
    )
      return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/messages/${message.id}`);
      onChanged();
    });
  }

  return (
    <li>
      <details className="border-b border-stone">
        <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink">
          <span className="text-body">{message.name}</span>
          <span className="max-w-full truncate text-small text-umber">
            {formatDate(message.createdAt)} · {message.message.slice(0, 60)}
          </span>
        </summary>
        <div className="pb-6">
          <p className="text-small">
            <a href={`mailto:${message.email}`} className="link-draw">
              {message.email}
            </a>
          </p>
          {/* React escapes the text, so anything typed into the form is shown as plain text. */}
          <p className="mt-4 whitespace-pre-wrap text-body">
            {message.message}
          </p>
          {action.formError && (
            <p role="alert" className="mt-4 text-small text-error">
              {action.formError}
            </p>
          )}
          <button
            type="button"
            onClick={remove}
            className="mt-6 text-small text-umber underline hover:text-error"
          >
            Delete
          </button>
        </div>
      </details>
    </li>
  );
}

function SubscriberRow({ subscriber, onChanged }) {
  const action = useAction();

  function remove() {
    if (!window.confirm(`Remove ${subscriber.email} from the list?`)) return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/subscribers/${subscriber.id}`);
      onChanged();
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 border-b border-stone py-3">
      <div className="min-w-0">
        <p className="truncate text-body">{subscriber.email}</p>
        <p className="text-small text-umber">
          Subscribed {formatDate(subscriber.createdAt)}
        </p>
        {action.formError && (
          <p role="alert" className="text-small text-error">
            {action.formError}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={remove}
        disabled={action.pending}
        className="text-small text-umber underline hover:text-error"
      >
        Remove
      </button>
    </li>
  );
}

export default function Inbox() {
  const [params, setParams] = useSearchParams();
  const messagePage = params.get('messages') ?? '1';
  const subscriberPage = params.get('subscribers') ?? '1';
  const q = params.get('q') ?? '';

  const messages = useApi(`/api/admin/messages?page=${messagePage}`);
  const subscribers = useApi(
    `/api/admin/subscribers?page=${subscriberPage}&q=${encodeURIComponent(q)}`,
  );
  useDocumentTitle('Inbox · Admin');

  const linkFor = (key) => (page) => {
    const next = new URLSearchParams(params);
    next.set(key, String(page));
    return { search: next.toString() };
  };

  function search(event) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    const value = new FormData(event.currentTarget).get('q').trim();
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('subscribers');
    setParams(next);
  }

  return (
    <main className="max-w-230 px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="font-display text-h2">Inbox</h1>
      <p className="mt-2 max-w-[62ch] text-small text-umber">
        Messages from the contact form and newsletter sign-ups. Replies go from
        your own email: open a message and use its address.
      </p>

      <Section title="Messages">
        {messages.error ? (
          <ErrorNotice error={messages.error} onRetry={messages.retry} />
        ) : !messages.data ? (
          <PageSkeleton />
        ) : messages.data.items.length === 0 ? (
          <p className="text-body text-umber">No messages yet.</p>
        ) : (
          <>
            <p className="mb-2 text-small text-umber">
              {messages.data.total} in total
            </p>
            <ul className="border-t border-stone">
              {messages.data.items.map((message) => (
                <MessageRow
                  key={message.id}
                  message={message}
                  onChanged={messages.retry}
                />
              ))}
            </ul>
            <Pagination
              page={messages.data.page}
              pageCount={messages.data.pageCount}
              to={linkFor('messages')}
            />
          </>
        )}
      </Section>

      <Section title="Newsletter subscribers">
        <form role="search" key={q} onSubmit={search} className="max-w-105">
          <Input
            label="Search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Email address"
          />
        </form>

        <div className="mt-6">
          {subscribers.error ? (
            <ErrorNotice
              error={subscribers.error}
              onRetry={subscribers.retry}
            />
          ) : !subscribers.data ? (
            <PageSkeleton />
          ) : subscribers.data.items.length === 0 ? (
            <p className="text-body text-umber">
              {q ? 'No one matches.' : 'No subscribers yet.'}
            </p>
          ) : (
            <>
              <p className="mb-2 text-small text-umber">
                {subscribers.data.total} {q ? 'matching' : 'in total'}
              </p>
              <ul className="border-t border-stone">
                {subscribers.data.items.map((subscriber) => (
                  <SubscriberRow
                    key={subscriber.id}
                    subscriber={subscriber}
                    onChanged={subscribers.retry}
                  />
                ))}
              </ul>
              <Pagination
                page={subscribers.data.page}
                pageCount={subscribers.data.pageCount}
                to={linkFor('subscribers')}
              />
            </>
          )}
        </div>
      </Section>
    </main>
  );
}
