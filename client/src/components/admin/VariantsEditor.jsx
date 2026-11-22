import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Select } from '@/components/admin/fields';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

const STOCK_FIELD =
  'h-10 w-24 rounded-none border-0 border-b border-stone bg-transparent text-body tabular-nums text-ink outline-none focus:border-b-2 focus:border-ink';

function VariantRow({ variant, onChanged }) {
  const action = useAction();
  const name = `${variant.color}, ${variant.size}`;

  function save(event) {
    event.preventDefault();
    const stock = Number.parseInt(
      new FormData(event.currentTarget).get('stock'),
      10,
    );
    action.run(async () => {
      await apiSend('PATCH', `/api/admin/variants/${variant.id}`, { stock });
      onChanged();
    });
  }

  function remove() {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    if (!window.confirm(`Remove the variant ${name}? Its stock count is lost.`))
      return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/variants/${variant.id}`);
      onChanged();
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-stone py-4">
      <div className="flex min-w-40 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="size-4 shrink-0 border border-stone"
          style={{ background: variant.colorHex }}
        />
        <div className="min-w-0">
          <p className="text-body">{name}</p>
          <p className="truncate text-small text-umber">{variant.sku}</p>
        </div>
      </div>

      <form onSubmit={save} className="flex items-center gap-3">
        <input
          name="stock"
          type="number"
          min="0"
          step="1"
          defaultValue={variant.stock}
          aria-label={`Stock for ${name}`}
          className={STOCK_FIELD}
        />
        <Button
          type="submit"
          variant="secondary"
          className="h-10 px-4"
          loading={action.pending}
        >
          Save
        </Button>
      </form>

      <button
        type="button"
        onClick={remove}
        className="text-small text-umber underline hover:text-error"
      >
        Remove
      </button>

      {(action.formError || action.fields.stock) && (
        <p role="alert" className="basis-full text-small text-error">
          {action.formError || action.fields.stock}
        </p>
      )}
    </li>
  );
}

const SIZES = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  '28',
  '30',
  '32',
  '34',
  '36',
  '38',
  '40',
  'ONE SIZE',
];

function AddVariant({ productId, colors, onChanged }) {
  const action = useAction();

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    action.run(async () => {
      await apiSend('POST', `/api/admin/products/${productId}/variants`, {
        colorId: Number(data.get('colorId')),
        size: data.get('size'),
        stock: Number.parseInt(data.get('stock'), 10),
      });
      form.reset();
      onChanged();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-8">
      <h3 className="type-label text-umber">Add a variant</h3>
      <div className="mt-4 grid gap-x-6 gap-y-6 sm:grid-cols-3">
        <Select label="Color" name="colorId" error={action.fields.colorId}>
          {colors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Input
          label="Size"
          name="size"
          list="size-options"
          autoComplete="off"
          error={action.fields.size}
        />
        <Input
          label="Stock"
          name="stock"
          type="number"
          min="0"
          step="1"
          defaultValue="0"
          error={action.fields.stock}
        />
      </div>
      <datalist id="size-options">
        {SIZES.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {action.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {action.formError}
        </p>
      )}
      <Button
        type="submit"
        variant="secondary"
        className="mt-6"
        loading={action.pending}
      >
        Add variant
      </Button>
    </form>
  );
}

export default function VariantsEditor({ product, colors, onChanged }) {
  return (
    <div>
      {product.variants.length === 0 ? (
        <p className="text-body text-umber">
          No variants yet. A product needs at least one to be bought.
        </p>
      ) : (
        <ul className="border-t border-stone">
          {/* key includes the stock so each row shows the saved number after a refresh */}
          {product.variants.map((v) => (
            <VariantRow
              key={`${v.id}:${v.stock}`}
              variant={v}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
      <AddVariant
        productId={product.id}
        colors={colors}
        onChanged={onChanged}
      />
    </div>
  );
}
