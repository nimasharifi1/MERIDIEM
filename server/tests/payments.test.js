import { test } from 'node:test';
import assert from 'node:assert/strict';

import { choosePayments } from '../src/services/payments/index.js';

test('payment provider choice: simulation only where allowed, never silently in production', () => {
  assert.equal(choosePayments({ isProduction: false }).isSimulation, true);
  assert.equal(choosePayments({ isProduction: true }), null);
  assert.equal(
    choosePayments({ isProduction: true, simulatePayments: true }).isSimulation,
    true,
  );
  assert.equal(
    choosePayments({
      isProduction: true,
      paypal: { clientId: 'a', clientSecret: 'b', env: 'sandbox' },
    }).name,
    'paypal',
  );
});
