import { expect, test } from '../src/fixtures.js';

/** Fails on purpose, to show the Jira and dashboard flow. Runs only when DEMO_FAILURE=1. */
test('demo: Falcon 9 costs 49€', { tag: '@demo-failure' }, async ({ product, cart }) => {
  await product.open('falcon-9');
  await product.addToCart();
  await expect(product.message).toContainText('added to your cart');
  await cart.open();
  expect((await cart.totals()).subtotal, 'Intentional failure: the real price is 50€').toBe(49);
});
