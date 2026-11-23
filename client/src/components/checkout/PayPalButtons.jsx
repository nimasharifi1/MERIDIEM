import { useEffect, useRef, useState } from 'react';

import { apiSend } from '@/lib/api';
import { loadPaypal } from '@/lib/paypal';

// Answers after which the customer may already have paid: do not cancel, go and look at the order.
const UNSURE = ['payment_unconfirmed', 'payment_pending', 'payment_mismatch'];

/*
  The PayPal button. The parent passes callbacks; they are kept in a ref so a re-render
  of the checkout (a new delivery method, say) does not rebuild the PayPal button.
    validate()                 → true if the form may be submitted (shows its own errors)
    buildBody()                → the order details from the form
    onPaid(order, token)       → the order is paid
    onUnsure(number, token)    → we could not confirm yet: show the order page
    onFailed(error)            → show the error; the bag was restored by the server
    onCancelled()              → the customer closed PayPal; the bag was restored
*/
export default function PayPalButtons({
  clientId,
  currency,
  validate,
  buildBody,
  onPaid,
  onUnsure,
  onFailed,
  onCancelled,
}) {
  const container = useRef(null);
  const latest = useRef({});
  const [status, setStatus] = useState('loading'); // loading | ready | confirming | unavailable

  useEffect(() => {
    latest.current = {
      validate,
      buildBody,
      onPaid,
      onUnsure,
      onFailed,
      onCancelled,
    };
  });

  useEffect(() => {
    let buttons;
    let stopped = false;
    const attempt = { orderNumber: null, token: null, reported: false };

    loadPaypal({ clientId, currency })
      .then((paypal) => {
        if (stopped) return;
        buttons = paypal.Buttons({
          style: {
            layout: 'vertical',
            shape: 'rect',
            color: 'black',
            label: 'pay',
            height: 48,
          },

          onClick: (data, actions) =>
            latest.current.validate() ? actions.resolve() : actions.reject(),

          // Places OUR order first (the server reserves stock and prices it), then hands PayPal its payment id.
          createOrder: async () => {
            attempt.reported = false;
            try {
              const result = await apiSend(
                'POST',
                '/api/checkout/orders',
                latest.current.buildBody(),
              );
              attempt.orderNumber = result.order.orderNumber;
              attempt.token = result.accessToken;
              return result.payment.reference;
            } catch (error) {
              attempt.reported = true;
              latest.current.onFailed(error);
              throw error;
            }
          },

          onApprove: async () => {
            setStatus('confirming');
            try {
              const { order } = await apiSend(
                'POST',
                `/api/checkout/orders/${attempt.orderNumber}/capture`,
                {
                  token: attempt.token,
                },
              );
              latest.current.onPaid(order, attempt.token);
            } catch (error) {
              setStatus('ready');
              if (UNSURE.includes(error.code))
                latest.current.onUnsure(attempt.orderNumber, attempt.token);
              else latest.current.onFailed(error);
            }
          },

          onCancel: async () => {
            if (!attempt.orderNumber) return;
            try {
              await apiSend(
                'POST',
                `/api/checkout/orders/${attempt.orderNumber}/cancel`,
                { token: attempt.token },
              );
            } catch {
              // The server's cleanup job releases an unfinished order by itself.
            }
            attempt.orderNumber = null;
            latest.current.onCancelled();
          },

          onError: (error) => {
            console.error(error);
            if (!attempt.reported)
              latest.current.onFailed(
                new Error('PayPal ran into a problem. Please try again.'),
              );
          },
        });

        if (!buttons.isEligible()) {
          setStatus('unavailable');
          return;
        }
        return buttons
          .render(container.current)
          .then(() => !stopped && setStatus('ready'));
      })
      .catch(() => !stopped && setStatus('unavailable'));

    return () => {
      stopped = true;
      buttons?.close?.();
    };
  }, [clientId, currency]);

  return (
    <div>
      {status === 'unavailable' ? (
        <p role="alert" className="text-small text-error">
          PayPal could not be loaded. Check your connection and reload the page.
        </p>
      ) : (
        <div
          ref={container}
          className={`min-h-12 transition-opacity duration-(--duration-hover) ${status === 'confirming' ? 'pointer-events-none opacity-50' : ''}`}
        />
      )}
      {status === 'loading' && (
        <p role="status" className="text-small text-umber">
          Loading PayPal
        </p>
      )}
      {status === 'confirming' && (
        <p role="status" className="mt-3 text-small text-umber">
          Confirming your payment. Please do not close this page.
        </p>
      )}
    </div>
  );
}
