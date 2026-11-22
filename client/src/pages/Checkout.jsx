import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import TextLink from '@/components/ui/TextLink';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { useAuth } from '@/context/auth';
import { useCart } from '@/context/cart';
import { apiSend } from '@/lib/api';
import { saveOrderToken } from '@/lib/orders';
import useAction from '@/lib/useAction';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';
import { formatPrice } from '@/lib/format';

// [field name (same as the server's), label, autocomplete hint]
const ADDRESS_FIELDS = [
  ['fullName', 'Full name', 'name'],
  ['line1', 'Address', 'address-line1'],
  ['line2', 'Apartment, suite (optional)', 'address-line2'],
  ['city', 'City', 'address-level2'],
  ['region', 'State or region (optional)', 'address-level1'],
  ['postalCode', 'Postal code', 'postal-code'],
  ['country', 'Country', 'country-name'],
  ['phone', 'Phone (optional)', 'tel'],
];

// Errors after which the useful next step is to look at the bag again.
const BAG_ERRORS = ['cart_changed', 'invalid_discount', 'empty_cart'];

export default function Checkout() {
  const { data, error, retry } = useApi('/api/checkout/options');
  useDocumentTitle('Checkout');

  if (error) {
    return (
      <main className="container-page section-y">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (!data) return <PageSkeleton />;

  if (data.cart.items.length === 0) {
    return (
      <main className="container-page pb-24 pt-12 md:pt-16">
        <p className="type-label text-umber">Checkout</p>
        <h1 className="mt-4 font-display text-h1 font-light">
          Your bag is empty
        </h1>
        <Button as={Link} to="/shop" className="mt-8">
          Continue shopping
        </Button>
      </main>
    );
  }

  return <CheckoutForm options={data} refresh={retry} />;
}

function Section({ id, title, children }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-display text-h3">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

// A bordered radio option; the border turns ink when its radio is selected.
function Choice({ children, ...input }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 border border-stone p-4 transition-[border-color] duration-(--duration-hover) ease-meridiem has-checked:border-ink">
      <input type="radio" className="mt-1 size-4 accent-ink" {...input} />
      <span className="flex-1">{children}</span>
    </label>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const deliveryTime = (m) =>
  m.estDaysMin === m.estDaysMax
    ? `${m.estDaysMin} days`
    : `${m.estDaysMin}–${m.estDaysMax} days`;

function CheckoutForm({ options, refresh }) {
  const { user } = useAuth();
  const { reload } = useCart();
  const navigate = useNavigate();
  const action = useAction();
  const saved = useApi(user ? '/api/account/addresses' : null);

  const [pickedAddress, setPickedAddress] = useState(null);
  const [pickedMethod, setPickedMethod] = useState(null);

  // Defaults are derived, not stored: the saved default address, the cheapest method.
  const addresses = saved.data?.items ?? [];
  const addressesReady =
    !user || saved.data !== undefined || Boolean(saved.error);
  const addressId = pickedAddress ?? addresses[0]?.id ?? 'new';
  const address = addresses.find((a) => a.id === addressId) ?? null;
  const methodId = pickedMethod ?? options.methods[0]?.id;
  const method = options.methods.find((m) => m.id === methodId);

  const { cart, payment } = options;
  const canOrder = Boolean(payment) && cart.canCheckout && Boolean(method);

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      email: form.get('email'),
      ...Object.fromEntries(
        ADDRESS_FIELDS.map(([name]) => [name, form.get(name) ?? '']),
      ),
      deliveryMethodId: methodId,
      paymentOutcome: form.get('paymentOutcome') ?? 'approved',
    };

    action.run(async () => {
      try {
        const { order, accessToken } = await apiSend(
          'POST',
          '/api/checkout/orders',
          body,
        );
        saveOrderToken(order.orderNumber, accessToken);
        reload(); // the bag was emptied by the server
        navigate(`/order/${order.orderNumber}`, {
          replace: true,
          state: { token: accessToken, justPlaced: true },
        });
      } catch (caught) {
        reload(); // a failed attempt may have restored the bag, or found that stock changed
        refresh();
        throw caught;
      }
    });
  }

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <p className="type-label text-umber">Checkout</p>
      <h1 className="mt-4 font-display text-h1 font-light">Checkout</h1>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16"
      >
        <div className="flex min-w-0 flex-col gap-12 lg:col-span-7">
          <Section id="contact-heading" title="Contact">
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={user?.email ?? ''}
              error={action.fields.email}
            />
            {!user && (
              <p className="mt-3 text-small text-umber">
                Have an account?{' '}
                <TextLink
                  as={Link}
                  to="/login"
                  state={{ from: { pathname: '/checkout' } }}
                  className="text-ink"
                >
                  Sign in
                </TextLink>
              </p>
            )}
          </Section>

          <Section id="address-heading" title="Shipping address">
            {!addressesReady ? (
              <p role="status" className="text-small text-umber">
                Loading
              </p>
            ) : (
              <div className="flex flex-col gap-8">
                {addresses.length > 0 && (
                  <div>
                    <label
                      htmlFor="saved-address"
                      className="type-label block text-umber"
                    >
                      Saved address
                    </label>
                    <select
                      id="saved-address"
                      value={addressId}
                      onChange={(event) =>
                        setPickedAddress(
                          event.target.value === 'new'
                            ? 'new'
                            : Number(event.target.value),
                        )
                      }
                      className="mt-2 block h-12 w-full rounded-none border-0 border-b border-stone bg-transparent text-body text-ink outline-none focus:border-b-2 focus:border-ink"
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label || a.fullName} · {a.line1}, {a.city}
                        </option>
                      ))}
                      <option value="new">Enter a new address</option>
                    </select>
                  </div>
                )}

                {/* key: choosing another saved address remounts the fields with its values. */}
                <div
                  key={addressId}
                  className="grid gap-x-6 gap-y-8 md:grid-cols-2"
                >
                  {ADDRESS_FIELDS.map(([name, label, autoComplete]) => (
                    <Input
                      key={name}
                      label={label}
                      name={name}
                      autoComplete={autoComplete}
                      defaultValue={address?.[name] ?? ''}
                      error={action.fields[name]}
                    />
                  ))}
                </div>
              </div>
            )}
          </Section>

          <Section id="delivery-heading" title="Delivery">
            <div
              role="radiogroup"
              aria-labelledby="delivery-heading"
              className="flex flex-col gap-3"
            >
              {options.methods.map((m) => (
                <Choice
                  key={m.id}
                  name="deliveryMethodId"
                  value={m.id}
                  checked={m.id === methodId}
                  onChange={() => setPickedMethod(m.id)}
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span>{m.name}</span>
                    <span className="tabular-nums">
                      {m.shippingCents === 0
                        ? 'Free'
                        : formatPrice(m.shippingCents)}
                    </span>
                  </span>
                  <span className="mt-1 block text-small text-umber">
                    Estimated {deliveryTime(m)}
                  </span>
                </Choice>
              ))}
            </div>
            {action.fields.deliveryMethodId && (
              <p role="alert" className="mt-3 text-small text-error">
                {action.fields.deliveryMethodId}
              </p>
            )}
          </Section>

          <Section id="payment-heading" title="Payment">
            {payment ? (
              <div className="border border-stone p-4">
                <p className="type-label text-ink">
                  Development payment simulation
                </p>
                <p className="mt-2 text-small text-umber">
                  No real payment is taken and no card details are collected.
                  Choose what the test payment should do.
                </p>
                <div className="mt-4 flex flex-col gap-3">
                  <Choice name="paymentOutcome" value="approved" defaultChecked>
                    <span>Approve the payment</span>
                  </Choice>
                  <Choice name="paymentOutcome" value="declined">
                    <span>Decline the payment (to test a failure)</span>
                  </Choice>
                </div>
              </div>
            ) : (
              <p role="alert" className="text-small text-error">
                Payments are not available right now, so orders cannot be
                placed.
              </p>
            )}
          </Section>
        </div>

        <aside
          aria-label="Order summary"
          className="min-w-0 self-start lg:sticky lg:top-24 lg:col-span-5"
        >
          <h2 className="font-display text-h3">Order summary</h2>

          <ul className="mt-6 border-t border-stone">
            {cart.items.map((line) => (
              <li
                key={line.variantId}
                className="flex justify-between gap-4 border-b border-stone py-4"
              >
                <div className="min-w-0">
                  <p className="text-body">{line.name}</p>
                  <p className="text-small text-umber">
                    {line.color} · {line.size} · Qty {line.quantity}
                  </p>
                </div>
                <p className="text-body tabular-nums">
                  {formatPrice(line.lineTotalCents)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-6 flex flex-col gap-3 text-body tabular-nums">
            <Row label="Subtotal" value={formatPrice(cart.subtotalCents)} />
            {cart.discount && (
              <Row
                label={`Discount (${cart.discount.code})`}
                value={`−${formatPrice(cart.discount.amountCents)}`}
              />
            )}
            {method && (
              <Row
                label="Shipping"
                value={
                  method.shippingCents === 0
                    ? 'Free'
                    : formatPrice(method.shippingCents)
                }
              />
            )}
          </dl>

          {method && (
            <p className="mt-6 flex items-baseline justify-between gap-4 border-t border-stone pt-6">
              <span className="type-label">Total</span>
              <span className="font-display text-h3 tabular-nums">
                {formatPrice(method.totalCents)}
              </span>
            </p>
          )}

          {!cart.canCheckout && (
            <p role="alert" className="mt-6 text-small text-error">
              Some items in your bag need your attention.{' '}
              <TextLink as={Link} to="/cart" className="text-ink">
                Review your bag
              </TextLink>
            </p>
          )}

          {action.formError && (
            <p role="alert" className="mt-6 text-small text-error">
              {action.formError}{' '}
              {BAG_ERRORS.includes(action.error?.code) && (
                <TextLink as={Link} to="/cart" className="text-ink">
                  Review your bag
                </TextLink>
              )}
            </p>
          )}

          <Button
            type="submit"
            fullWidth
            className="mt-6"
            loading={action.pending}
            disabled={!canOrder}
          >
            Place order
          </Button>
        </aside>
      </form>
    </main>
  );
}
