// Loads PayPal's button script once. The client id is PayPal's PUBLIC id; the secret stays on the server.
let loading = null;

export function loadPaypal({ clientId, currency }) {
  if (window.paypal) return Promise.resolve(window.paypal);

  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?${new URLSearchParams({
      'client-id': clientId,
      currency,
      intent: 'capture',
      components: 'buttons',
    })}`;
    script.async = true;
    script.onload = () =>
      window.paypal
        ? resolve(window.paypal)
        : reject(new Error('PayPal did not start.'));
    script.onerror = () => {
      loading = null; // allow another try
      script.remove();
      reject(new Error('PayPal could not be loaded.'));
    };
    document.head.append(script);
  });
  return loading;
}
