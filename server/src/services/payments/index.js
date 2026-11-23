import { createPaypal } from './paypal.js';
import { simulatedPayments } from './simulated.js';

// PayPal when its keys are configured; otherwise the labelled simulation in development,
// or in production when ALLOW_PAYMENT_SIMULATION=true (a portfolio demo); otherwise nothing,
// and checkout answers "payments unavailable".
export const choosePayments = (config) =>
  config.paypal
    ? createPaypal(config.paypal)
    : config.isProduction && !config.simulatePayments
      ? null
      : simulatedPayments;
