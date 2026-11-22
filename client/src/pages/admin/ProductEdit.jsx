import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Checkbox, Section, Select, TextArea } from '@/components/admin/fields';
import ImagesEditor from '@/components/admin/ImagesEditor';
import VariantsEditor from '@/components/admin/VariantsEditor';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

// "49.50" → 4950. The server checks it is a whole number of cents, so a bad entry gives a field error.
const toCents = (text) => {
  const number = Number.parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(number) ? Math.round(number * 100) : undefined;
};
const toDollars = (cents) => (cents == null ? '' : (cents / 100).toFixed(2));

function Details({ product, lookups, onSaved }) {
  const navigate = useNavigate();
  const action = useAction();
  const [department, setDepartment] = useState(product?.department ?? 'women');
  const categories = lookups.categories.filter(
    (c) => c.department === department,
  );

  function submit(event) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = {
      name: f.get('name'),
      slug: f.get('slug'),
      description: f.get('description'),
      department,
      categoryId: Number(f.get('categoryId')),
      collectionId: f.get('collectionId')
        ? Number(f.get('collectionId'))
        : null,
      priceCents: toCents(f.get('price')),
      compareAtCents: f.get('compareAt') ? toCents(f.get('compareAt')) : null,
      material: f.get('material'),
      care: f.get('care'),
      sizeGuide: f.get('sizeGuide'),
      isNew: f.get('isNew') === 'on',
      isFeatured: f.get('isFeatured') === 'on',
      isActive: f.get('isActive') === 'on',
    };
    if (!product && !body.slug) delete body.slug; // the server makes one from the name

    action.run(async () => {
      if (product) {
        await apiSend('PATCH', `/api/admin/products/${product.id}`, body);
        onSaved();
      } else {
        const { product: created } = await apiSend(
          'POST',
          '/api/admin/products',
          body,
        );
        navigate(`/admin/products/${created.id}`, { replace: true });
      }
    });
  }

  const fields = action.fields;

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
        <Input
          label="Name"
          name="name"
          defaultValue={product?.name ?? ''}
          error={fields.name}
        />
        <Input
          label="Slug"
          name="slug"
          defaultValue={product?.slug ?? ''}
          error={fields.slug}
          hint={
            product
              ? 'Part of the product address. Changing it breaks old links.'
              : 'Leave empty to make it from the name.'
          }
        />

        <Select
          label="Department"
          name="department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          error={fields.department}
        >
          <option value="women">Women</option>
          <option value="men">Men</option>
        </Select>
        {/* key: switching department remounts the list so the first matching category is selected */}
        <Select
          key={department}
          label="Category"
          name="categoryId"
          defaultValue={product?.categoryId}
          error={fields.categoryId}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <Select
          label="Collection"
          name="collectionId"
          defaultValue={product?.collectionId ?? ''}
          error={fields.collectionId}
        >
          <option value="">None</option>
          {lookups.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select
          label="Size guide"
          name="sizeGuide"
          defaultValue={product?.sizeGuide ?? 'tops'}
          error={fields.sizeGuide}
        >
          <option value="tops">Tops</option>
          <option value="bottoms">Bottoms</option>
          <option value="one_size">One size</option>
        </Select>

        <Input
          label="Price (USD)"
          name="price"
          inputMode="decimal"
          defaultValue={toDollars(product?.priceCents)}
          error={fields.priceCents}
        />
        <Input
          label="Compare-at price (optional)"
          name="compareAt"
          inputMode="decimal"
          defaultValue={toDollars(product?.compareAtCents)}
          error={fields.compareAtCents}
          hint="The old price, shown crossed out. Must be higher than the price."
        />

        <TextArea
          label="Description"
          name="description"
          rows={5}
          defaultValue={product?.description ?? ''}
          error={fields.description}
          className="md:col-span-2"
        />
        <TextArea
          label="Material"
          name="material"
          rows={2}
          defaultValue={product?.material ?? ''}
          error={fields.material}
        />
        <TextArea
          label="Care"
          name="care"
          rows={2}
          defaultValue={product?.care ?? ''}
          error={fields.care}
        />
      </div>

      <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
        <Checkbox
          label="Visible in the shop"
          name="isActive"
          defaultChecked={product?.isActive ?? true}
        />
        <Checkbox
          label="Mark as new"
          name="isNew"
          defaultChecked={product?.isNew ?? false}
        />
        <Checkbox
          label="Featured"
          name="isFeatured"
          defaultChecked={product?.isFeatured ?? false}
        />
      </div>

      {action.formError && (
        <p role="alert" className="mt-6 text-small text-error">
          {action.formError}
        </p>
      )}
      <div className="mt-8 flex items-center gap-4">
        <Button type="submit" loading={action.pending}>
          {product ? 'Save changes' : 'Create product'}
        </Button>
        {product && action.done && (
          <p role="status" className="text-small text-success">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}

function DeleteProduct({ product }) {
  const navigate = useNavigate();
  const action = useAction();

  function remove() {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    const ok = window.confirm(
      `Delete "${product.name}" permanently? Past orders keep their details. To only hide it from the shop, untick "Visible in the shop" instead.`,
    );
    if (!ok) return;
    action.run(async () => {
      await apiSend('DELETE', `/api/admin/products/${product.id}`);
      navigate('/admin/products', { replace: true });
    });
  }

  return (
    <div>
      <p className="max-w-[62ch] text-body text-umber">
        Deleting removes the product, its variants and images, and takes it out
        of bags and wishlists. This cannot be undone. To hide it without losing
        anything, untick "Visible in the shop" above.
      </p>
      {action.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {action.formError}
        </p>
      )}
      <Button
        variant="secondary"
        className="mt-6"
        onClick={remove}
        loading={action.pending}
      >
        Delete product
      </Button>
    </div>
  );
}

/* One page for "new product" (mode="new") and "edit product" (mode="edit"). */
export default function ProductEdit({ mode }) {
  const { id } = useParams();
  const lookups = useApi('/api/admin/lookups');
  const loaded = useApi(mode === 'edit' ? `/api/admin/products/${id}` : null);
  const product = loaded.data?.product;

  useDocumentTitle(
    mode === 'edit'
      ? `${product?.name ?? 'Product'} · Admin`
      : 'New product · Admin',
  );

  const error = lookups.error ?? loaded.error;
  if (error) {
    return (
      <main className="px-4 py-12 md:px-8">
        <ErrorNotice
          error={error}
          onRetry={lookups.error ? lookups.retry : loaded.retry}
        />
      </main>
    );
  }
  if (
    !lookups.data ||
    (mode === 'edit' && (!product || String(product.id) !== id))
  )
    return <PageSkeleton />;

  return (
    <main className="max-w-230 px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <Link to="/admin/products" className="link-draw text-small">
        ← All products
      </Link>
      <h1 className="mt-4 font-display text-h2">
        {mode === 'edit' ? product.name : 'New product'}
      </h1>

      <div className="mt-8">
        <Details
          key={product?.id ?? 'new'}
          product={product}
          lookups={lookups.data}
          onSaved={loaded.retry}
        />
      </div>

      {mode === 'edit' ? (
        <>
          <Section
            title="Variants and stock"
            hint="Each color and size is one variant with its own stock. Shoppers can only buy variants with stock."
          >
            <VariantsEditor
              product={product}
              colors={lookups.data.colors}
              onChanged={loaded.retry}
            />
          </Section>
          <Section
            title="Images"
            hint="The first image is the main one. File upload arrives in the next step; for now add the address of an image."
          >
            <ImagesEditor
              product={product}
              colors={lookups.data.colors}
              onChanged={loaded.retry}
            />
          </Section>
          <Section title="Delete">
            <DeleteProduct product={product} />
          </Section>
        </>
      ) : (
        <p className="mt-10 max-w-[62ch] text-small text-umber">
          After you create the product you can add its variants (colors, sizes
          and stock) and images.
        </p>
      )}
    </main>
  );
}
