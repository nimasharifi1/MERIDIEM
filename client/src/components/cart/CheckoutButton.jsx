import Button from '@/components/ui/Button';

// shortcut: checkout is built in Phase 5 Task 5. This one file becomes a real link then.
export default function CheckoutButton() {
  return (
    <div>
      <Button fullWidth disabled>
        Checkout
      </Button>
      <p className="mt-3 text-small text-umber">
        Checkout is connected in a later step of the build.
      </p>
    </div>
  );
}
