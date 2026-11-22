import { Select, TextArea } from '@/components/admin/fields';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

/*
  One form for a category, collection or color: `fields` describes the inputs
  ({ name, label, type?, options?, hint? }) and `kind` is the API path segment.
  With an `item` it edits (and can delete); without one it creates.
*/
export default function TaxonomyForm({ kind, fields, item, onChanged }) {
  const action = useAction();

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {};
    for (const field of fields) {
      const value = data.get(field.name);
      // A blank slug or number on create means "use the default".
      if (
        !item &&
        value === '' &&
        (field.name === 'slug' || field.type === 'number')
      )
        continue;
      body[field.name] =
        field.type === 'number' ? Number.parseInt(value, 10) : value;
    }

    action.run(async () => {
      if (item) {
        await apiSend('PATCH', `/api/admin/${kind}/${item.id}`, body);
      } else {
        await apiSend('POST', `/api/admin/${kind}`, body);
        form.reset();
      }
      onChanged();
    });
  }

  function remove() {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/${kind}/${item.id}`);
      onChanged();
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-x-6 gap-y-6 md:grid-cols-2">
        {fields.map((field) => {
          const common = {
            key: field.name,
            label: field.label,
            name: field.name,
            error: action.fields[field.name],
            defaultValue:
              item?.[field.name] ?? (field.type === 'number' ? 0 : ''),
          };
          if (field.type === 'select') {
            return (
              <Select
                {...common}
                defaultValue={item?.[field.name] ?? field.options[0][0]}
              >
                {field.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            );
          }
          if (field.type === 'textarea')
            return <TextArea {...common} rows={3} className="md:col-span-2" />;
          return (
            <Input
              {...common}
              type={field.type === 'number' ? 'number' : 'text'}
              min={field.type === 'number' ? 0 : undefined}
              hint={field.hint}
              autoComplete="off"
            />
          );
        })}
      </div>

      {action.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {action.formError}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" loading={action.pending}>
          {item ? 'Save' : 'Add'}
        </Button>
        {item && (
          <button
            type="button"
            onClick={remove}
            className="text-small text-umber underline hover:text-error"
          >
            Delete
          </button>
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
