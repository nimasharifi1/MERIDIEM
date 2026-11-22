import { useState } from 'react';

import { Checkbox, Select } from '@/components/admin/fields';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { apiSend } from '@/lib/api';
import { toCents, toDollars } from '@/lib/money';
import useAction from '@/lib/useAction';

const numberOrNull = (text) => {
  const number = Number.parseFloat(text);
  return Number.isFinite(number) ? number : null;
};

/*
  One form to create a code (no `item`) or edit one. Dates are picked as days:
  a start day means the start of that day, an end day means the end of it (both UTC).
*/
export default function DiscountForm({ item, onChanged }) {
  const action = useAction();
  const [type, setType] = useState(item?.type ?? 'percent');

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name) => String(data.get(name)).trim();

    const body = {
      code: text('code'),
      type,
      value:
        type === 'percent'
          ? numberOrNull(text('value'))
          : toCents(text('value')),
      minSubtotalCents:
        text('minSubtotal') === '' ? 0 : toCents(text('minSubtotal')),
      maxUses: text('maxUses') === '' ? null : numberOrNull(text('maxUses')),
      startsAt: text('startsAt') ? `${text('startsAt')}T00:00:00.000Z` : null,
      expiresAt: text('expiresAt')
        ? `${text('expiresAt')}T23:59:59.999Z`
        : null,
      isActive: data.get('isActive') === 'on',
    };

    action.run(async () => {
      if (item) {
        await apiSend('PATCH', `/api/admin/discounts/${item.id}`, body);
      } else {
        await apiSend('POST', '/api/admin/discounts', body);
        form.reset();
        setType('percent');
      }
      onChanged();
    });
  }

  function remove() {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    if (!window.confirm(`Delete the code ${item.code}?`)) return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/discounts/${item.id}`);
      onChanged();
    });
  }

  const fields = action.fields;

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-x-6 gap-y-6 md:grid-cols-2">
        <Input
          label="Code"
          name="code"
          defaultValue={item?.code ?? ''}
          error={fields.code}
          hint="What customers type at checkout. Not case sensitive."
          autoComplete="off"
        />
        <Select
          label="Type"
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          error={fields.type}
        >
          <option value="percent">Percentage off</option>
          <option value="fixed">Fixed amount off</option>
        </Select>

        <Input
          label={type === 'percent' ? 'Value (%)' : 'Value (USD)'}
          name="value"
          inputMode="decimal"
          defaultValue={
            item
              ? item.type === 'percent'
                ? String(item.value)
                : toDollars(item.value)
              : ''
          }
          error={fields.value}
          hint={
            type === 'percent'
              ? 'A whole number from 1 to 100.'
              : 'For example 20 or 12.50.'
          }
        />
        <Input
          label="Minimum spend (USD, optional)"
          name="minSubtotal"
          inputMode="decimal"
          defaultValue={
            item && item.minSubtotalCents > 0
              ? toDollars(item.minSubtotalCents)
              : ''
          }
          error={fields.minSubtotalCents}
        />

        <Input
          label="Maximum uses (optional)"
          name="maxUses"
          inputMode="numeric"
          defaultValue={item?.maxUses ?? ''}
          error={fields.maxUses}
          hint="Leave empty for unlimited."
        />
        <div />

        <Input
          label="Starts on (optional)"
          name="startsAt"
          type="date"
          defaultValue={item?.startsAt?.slice(0, 10) ?? ''}
          error={fields.startsAt}
        />
        <Input
          label="Valid until (optional)"
          name="expiresAt"
          type="date"
          defaultValue={item?.expiresAt?.slice(0, 10) ?? ''}
          error={fields.expiresAt}
          hint="Through the end of that day (UTC)."
        />
      </div>

      <div className="mt-6">
        <Checkbox
          label="Active"
          name="isActive"
          defaultChecked={item?.isActive ?? true}
        />
      </div>

      {action.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {action.formError}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" loading={action.pending}>
          {item ? 'Save' : 'Add code'}
        </Button>
        {item && item.usedCount === 0 && (
          <button
            type="button"
            onClick={remove}
            className="text-small text-umber underline hover:text-error"
          >
            Delete
          </button>
        )}
        {item && item.usedCount > 0 && (
          <p className="text-small text-umber">
            Used {item.usedCount} {item.usedCount === 1 ? 'time' : 'times'}, so
            it can be disabled but not deleted.
          </p>
        )}
        {item && action.done && (
          <p role="status" className="text-small text-success">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}
