import { newCustomer } from '../src/customer.js';
import { expect, test } from '../src/fixtures.js';
import { parsePrice } from '../src/money.js';

test.describe('Checkout', () => {
  test.beforeEach(async ({ product, cart }) => {
    await product.open('saturn-v');
    await product.setQuantity(2);
    await product.addToCart();
    await expect(product.message).toContainText('added to your cart');
    await cart.open();
    await cart.checkout();
  });

  for (const [method, name] of [
    ['bacs', 'Direct bank transfer'],
    ['cheque', 'Check payments'],
  ] as const) {
    test(`a guest can order and pay by: ${name}`, async ({ checkout }) => {
      await checkout.fillBilling(newCustomer());
      await checkout.payBy(method);
      await checkout.placeOrder();
      await expect(checkout.confirmation).toBeVisible();
      await expect(checkout.orderNumber).toHaveText(/^\s*\d+\s*$/);
      await expect(checkout.paymentMethod).toHaveText(name);
      // Saturn V costs 120€ and carries no VAT.
      expect(parsePrice(await checkout.orderTotal.innerText())).toBe(240);
    });
  }

  test('required fields are all reported', async ({ checkout }) => {
    await checkout.placeOrder();
    await expect(checkout.errors).toContainText([
      'Billing First name is a required field.',
      'Billing Last name is a required field.',
      'Billing Street address is a required field.',
      'Billing Town / City is a required field.',
      'Billing Postcode / ZIP is a required field.',
      'Billing Phone is a required field.',
      'Billing Email address is a required field.',
    ]);
  });

  test('an invalid email is rejected', async ({ checkout }) => {
    await checkout.fillBilling(newCustomer({ email: 'not-an-email' }));
    await checkout.placeOrder();
    await expect(checkout.errors).toHaveText(['Billing Email address is not a valid email address.']);
  });
});
