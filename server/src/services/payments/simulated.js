/*
  DEVELOPMENT PAYMENT SIMULATION. No money moves, no card data is read or stored,
  and no real payment provider is involved.

  Any provider must offer the same shape:
    name, isSimulation, and  charge({ orderNumber, amountCents, outcome }) →
      { status: 'succeeded' | 'failed', reference?: string, message?: string }

  A real provider (Stripe, for example) would replace this file and also needs
  client-side card tokenization and webhook confirmation, which this interface
  does not cover yet. app.js switches this simulator off in production.
*/
export const simulatedPayments = {
  name: 'simulated',
  isSimulation: true,

  async charge({ orderNumber, outcome }) {
    if (outcome === 'declined') {
      return {
        status: 'failed',
        message: 'The simulated payment was declined.',
      };
    }
    return { status: 'succeeded', reference: `SIM-${orderNumber}` };
  },
};
