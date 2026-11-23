import { createPaypal } from './paypal.js';
import { simulatedPayments } from './simulated.js';

// PayPal when its keys are configured; otherwise the labelled simulation in
// development; and nothing in production ("payments unavailable").
export const choosePayments = (config) =>
  config.paypal
    ? createPaypal(config.paypal)
    : config.isProduction
      ? null
      : simulatedPayments;
