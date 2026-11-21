import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

// [field name, label, autocomplete hint]
const FIELDS = [
  ['fullName', 'Full name', 'name'],
  ['label', 'Label (optional)', 'off'],
  ['line1', 'Address', 'address-line1'],
  ['line2', 'Apartment, suite (optional)', 'address-line2'],
  ['city', 'City', 'address-level2'],
  ['region', 'State or region (optional)', 'address-level1'],
  ['postalCode', 'Postal code', 'postal-code'],
  ['country', 'Country', 'country-name'],
  ['phone', 'Phone (optional)', 'tel'],
];

/* Add (no `initial`) or edit (`initial` = the saved address). */
export default function AddressForm({ initial, onSaved, onCancel }) {
  const action = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(form),
      isDefault: form.has('isDefault'),
    }; // unticked boxes are absent

    action.run(async () => {
      if (initial)
        await apiSend('PUT', `/api/account/addresses/${initial.id}`, body);
      else await apiSend('POST', '/api/account/addresses', body);
      onSaved();
    });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-x-6 gap-y-8 md:grid-cols-2"
    >
      {FIELDS.map(([name, label, autoComplete]) => (
        <Input
          key={name}
          label={label}
          name={name}
          autoComplete={autoComplete}
          defaultValue={initial?.[name] ?? ''}
          error={action.fields[name]}
        />
      ))}

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-small md:col-span-2">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={initial?.isDefault ?? false}
          className="size-4 accent-ink"
        />
        Use as my default address
      </label>

      {action.formError && (
        <p role="alert" className="text-small text-error md:col-span-2">
          {action.formError}
        </p>
      )}

      <div className="flex gap-3 md:col-span-2">
        <Button type="submit" loading={action.pending}>
          Save address
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
