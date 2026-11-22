import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Select } from '@/components/admin/fields';
import { apiSend } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import useAction from '@/lib/useAction';

function ImageRow({ image, colorName, onChanged }) {
  const action = useAction();

  function remove() {
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/images/${image.id}`);
      onChanged();
    });
  }

  return (
    <li className="flex items-center gap-4 border-b border-stone py-4">
      <div className="size-16 shrink-0 bg-bone">
        <img
          src={image.url}
          alt=""
          loading="lazy"
          className="size-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-body">{image.url}</p>
        <p className="truncate text-small text-umber">
          {image.alt || 'No description'}
          {colorName && ` · ${colorName}`}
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

function AddImage({ productId, colors, onChanged }) {
  const action = useAction();

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = data.getAll('files').filter((file) => file.size > 0);
    const alt = data.get('alt');
    const colorId = data.get('colorId') ? Number(data.get('colorId')) : null;

    action.run(async () => {
      try {
        // Upload everything first, then attach: a failed upload leaves the gallery untouched.
        const urls = files.length > 0 ? [] : [data.get('url')];
        for (const file of files) urls.push(await uploadImage(file));
        for (const url of urls)
          await apiSend('POST', `/api/admin/products/${productId}/images`, {
            url,
            alt,
            colorId,
          });
        form.reset();
      } finally {
        onChanged();
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-8">
      <h3 className="type-label text-umber">Add images</h3>
      <div className="mt-4 grid gap-x-6 gap-y-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="image-files" className="type-label block text-umber">
            Upload photos
          </label>
          <input
            id="image-files"
            name="files"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="mt-2 block w-full text-body file:mr-4 file:border file:border-ink file:bg-transparent file:px-4 file:py-2 file:text-small hover:file:bg-ink hover:file:text-ivory"
          />
          <p className="mt-2 text-small text-umber">
            JPEG, PNG or WebP, up to 5 MB each. You can pick several at once.
            They are added in the order shown above.
          </p>
        </div>
        <Input
          label="Or an image address"
          name="url"
          placeholder="/images/products/my-coat-1.jpg"
          autoComplete="off"
          error={action.fields.url}
          hint="Used only when no photos are chosen above."
          className="sm:col-span-2"
        />
        <Input
          label="Description (for screen readers)"
          name="alt"
          error={action.fields.alt}
        />
        <Select label="Shows for" name="colorId" error={action.fields.colorId}>
          <option value="">All colors</option>
          {colors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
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
        Add images
      </Button>
    </form>
  );
}

export default function ImagesEditor({ product, colors, onChanged }) {
  const colorName = (id) => colors.find((c) => c.id === id)?.name;

  return (
    <div>
      {product.images.length === 0 ? (
        <p className="text-body text-umber">
          No images yet. The shop shows a placeholder until you add one.
        </p>
      ) : (
        <ul className="border-t border-stone">
          {product.images.map((image) => (
            <ImageRow
              key={image.id}
              image={image}
              colorName={colorName(image.colorId)}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
      <AddImage productId={product.id} colors={colors} onChanged={onChanged} />
    </div>
  );
}
