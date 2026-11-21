import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useCart } from '@/context/cart';
import useAction from '@/lib/useAction';

const textButton = 'type-label link-draw inline-flex h-11 items-center';

// Apply a code, or show the applied one with a way to remove it.
export default function DiscountForm() {
  const { cart, applyCode, removeCode } = useCart();
  const action = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget; // read before the await: currentTarget is cleared afterwards
    const code = new FormData(form).get('code');
    action.run(async () => {
      await applyCode(code);
      form.reset();
    });
  }

  // A stored code that no longer applies (for example the bag dropped below its
  // minimum) is reported by the server as a warning, and can still be removed.
  if (cart.discount || cart.discountWarning) {
    return (
      <div>
        <p className="type-label text-umber">Discount code</p>
        <div className="flex items-center justify-between gap-4">
          {cart.discount ? (
            <p className="text-body">{cart.discount.code} applied</p>
          ) : (
            <p role="status" className="text-small text-error">
              {cart.discountWarning}
            </p>
          )}
          <button
            type="button"
            className={textButton}
            onClick={() => action.run(removeCode)}
          >
            Remove
          </button>
        </div>
        {action.error && (
          <p role="alert" className="text-small text-error">
            {action.error.message}
          </p>
        )}
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <Input
          label="Discount code"
          name="code"
          autoComplete="off"
          error={action.fields.code}
        />
      </div>
      <Button
        type="submit"
        variant="secondary"
        loading={action.pending}
        className="mt-6 px-6"
      >
        Apply
      </Button>
    </form>
  );
}
