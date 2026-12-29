import { expect, test } from '../src/fixtures.js';

test.describe('Cart', () => {
  test.beforeEach(async ({ product, cart }) => {
    await product.open('falcon-9');
    await product.addToCart();
    await expect(product.message).toContainText('“Falcon 9” has been added to your cart.');
    await cart.open();
  });

  test('shows the added product and correct totals', async ({ cart }) => {
    await expect(cart.rows).toHaveCount(1);
    await expect(cart.rows).toContainText('Falcon 9');
    await expect.poll(() => cart.totals()).toEqual({ subtotal: 50, discount: 0, tax: 10, total: 60 });
  });

  test('changing the quantity updates the totals', async ({ cart }) => {
    await cart.setQuantity(3);
    await expect(cart.message).toContainText('Cart updated.');
    await expect.poll(() => cart.totals()).toEqual({ subtotal: 150, discount: 0, tax: 30, total: 180 });
  });

  test('a removed product can be restored', async ({ cart }) => {
    await cart.removeItem();
    await expect(cart.empty).toBeVisible();
    await cart.undoRemove();
    await expect(cart.rows).toContainText('Falcon 9');
  });

  test('a valid coupon takes 5€ off before VAT', async ({ cart }) => {
    await cart.applyCoupon('happybirthday');
    await expect(cart.message).toContainText('Coupon code applied successfully.');
    await expect.poll(() => cart.totals()).toEqual({ subtotal: 50, discount: 5, tax: 9, total: 54 });
  });

  test('an unknown coupon is rejected', async ({ cart }) => {
    await cart.applyCoupon('not-a-coupon');
    await expect(cart.error).toContainText('Coupon "not-a-coupon" does not exist!');
    await expect.poll(() => cart.totals()).toMatchObject({ discount: 0, total: 60 });
  });

  test('a coupon cannot be used twice', async ({ cart }) => {
    await cart.applyCoupon('happybirthday');
    // The message appears before the cart refreshes, which would wipe a code typed too early.
    await expect.poll(() => cart.totals()).toMatchObject({ discount: 5 });
    await cart.applyCoupon('happybirthday');
    await expect(cart.error).toContainText('Coupon code already applied!');
    await expect.poll(() => cart.totals()).toMatchObject({ discount: 5, total: 54 });
  });

  test('Falcon Heavy is limited to one per cart', async ({ product, cart }) => {
    await product.open('falcon-heavy');
    await product.addToCart();
    await expect(product.message).toContainText('“Falcon Heavy” has been added to your cart.');
    await product.addToCart();
    await expect(product.error).toContainText('You cannot add another "Falcon Heavy" to your cart.');
    await cart.open();
    await expect(cart.rows).toHaveCount(2);
    // The limited product has no quantity box, so only Falcon 9 has one.
    await expect(cart.quantityBox).toHaveCount(1);
  });
});
