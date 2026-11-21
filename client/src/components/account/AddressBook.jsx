import { useState } from 'react';

import Button from '@/components/ui/Button';
import { ErrorNotice } from '@/components/ui/Status';
import AddressForm from '@/components/account/AddressForm';
import { apiSend } from '@/lib/api';
import useApi from '@/lib/useApi';
import useAction from '@/lib/useAction';

const textButton = 'type-label link-draw inline-flex h-11 items-center';

export default function AddressBook() {
  const { data, error, retry } = useApi('/api/account/addresses');
  const [editing, setEditing] = useState(null); // null, 'new', or an address id
  const [confirming, setConfirming] = useState(null); // the id waiting for "Yes, delete"
  const removal = useAction();

  // After any change the server is the source of truth: close the form and refetch.
  function saved() {
    setEditing(null);
    retry();
  }

  function remove(id) {
    removal.run(async () => {
      await apiSend('DELETE', `/api/account/addresses/${id}`);
      setConfirming(null);
      retry();
    });
  }

  if (error) return <ErrorNotice error={error} onRetry={retry} />;
  if (!data) {
    return (
      <p role="status" className="text-small text-umber">
        Loading
      </p>
    );
  }

  return (
    <div>
      {data.items.length === 0 && editing !== 'new' && (
        <p className="text-body text-umber">You have no saved addresses yet.</p>
      )}

      {data.items.length > 0 && (
        <ul className="border-t border-stone">
          {data.items.map((address) => (
            <li key={address.id} className="border-b border-stone py-6">
              {editing === address.id ? (
                <AddressForm
                  initial={address}
                  onSaved={saved}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <address className="text-small not-italic leading-relaxed">
                    {address.isDefault && (
                      <span className="type-label mb-2 block text-umber">
                        Default
                      </span>
                    )}
                    {address.label && (
                      <span className="block font-medium">{address.label}</span>
                    )}
                    <span className="block">{address.fullName}</span>
                    <span className="block">{address.line1}</span>
                    {address.line2 && (
                      <span className="block">{address.line2}</span>
                    )}
                    <span className="block">
                      {address.postalCode} {address.city}
                      {address.region && `, ${address.region}`}
                    </span>
                    <span className="block">{address.country}</span>
                    {address.phone && (
                      <span className="block text-umber">{address.phone}</span>
                    )}
                  </address>

                  {confirming === address.id ? (
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="text-small">Delete this address?</span>
                      <button
                        type="button"
                        className={textButton}
                        onClick={() => remove(address.id)}
                      >
                        Yes, delete
                      </button>
                      <button
                        type="button"
                        className={textButton}
                        onClick={() => setConfirming(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-6">
                      <button
                        type="button"
                        className={textButton}
                        onClick={() => setEditing(address.id)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={textButton}
                        onClick={() => setConfirming(address.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {removal.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {removal.formError}
        </p>
      )}

      <div className="mt-8">
        {editing === 'new' ? (
          <AddressForm onSaved={saved} onCancel={() => setEditing(null)} />
        ) : (
          <Button variant="secondary" onClick={() => setEditing('new')}>
            Add address
          </Button>
        )}
      </div>
    </div>
  );
}
