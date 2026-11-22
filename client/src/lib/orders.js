// Small helpers shared by the checkout, order and account pages.

const LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const statusLabel = (status) => LABELS[status] ?? status;

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

/*
  A guest proves they own an order with a token the server returns once, when the order
  is placed. It is kept in sessionStorage (this tab only) so reloading the confirmation
  page still works; the router state carries it for the first visit if storage is blocked.
*/
const tokenKey = (orderNumber) => `meridiem:order:${orderNumber}`;

export function saveOrderToken(orderNumber, token) {
  try {
    sessionStorage.setItem(tokenKey(orderNumber), token);
  } catch {
    // Storage can be blocked (private mode); the router state still carries the token.
  }
}

export function readOrderToken(orderNumber) {
  try {
    return sessionStorage.getItem(tokenKey(orderNumber));
  } catch {
    return null;
  }
}
