import { expect, test } from '../src/fixtures.js';
import { Healer } from '../src/healing/healer.js';
import { ProductPage } from '../src/pages/product-page.js';

/**
 * We cannot change the real site, so each test changes the page in the browser to imitate a release.
 * The @simulated tag keeps these out of the "real" healing numbers on the dashboard.
 */
test.describe('Self-healing', { tag: '@simulated' }, () => {
  test.skip(process.env.HEAL === 'off', 'Healing is switched off');

  test('uses a fallback when a class is renamed', async ({ page, product, healer }) => {
    await product.open('falcon-9');
    await page
      .locator('button.single_add_to_cart_button')
      .evaluate((button) => button.classList.replace('single_add_to_cart_button', 'buy-now'));

    await product.addToCart();

    await expect(product.message).toContainText('“Falcon 9” has been added to your cart.');
    expect(healer.events).toMatchObject([{ key: 'product.addToCart', strategy: 'fallback' }]);
  });

  test('uses the fingerprint when every known locator is broken', async ({ page, account, healer }) => {
    await account.open();
    await page.locator('button[name="login"]').evaluate((button) => {
      button.setAttribute('name', 'submit-credentials');
      button.textContent = 'Log in now';
    });

    await account.logIn('nobody@example.com', 'wrong-password');

    await expect(account.error).toContainText('Unknown email address.');
    expect(healer.events).toMatchObject([
      { key: 'account.logIn', strategy: 'fingerprint', to: 'button[name="submit-credentials"]' },
    ]);
  });

  test('fails when the button is gone, even with look-alikes on the page', async ({ page, product, cart, healer }) => {
    await product.open('falcon-9');
    await page.locator('button.single_add_to_cart_button').evaluate((button) => button.remove());
    // Related products still offer "Add to cart". Clicking one would hide the bug.
    await expect(page.locator('.related').getByText('Add to cart').first()).toBeVisible();

    await expect(product.addToCart()).rejects.toThrow('Healing refused');

    expect(healer.events).toEqual([]);
    await cart.open();
    await expect(cart.empty).toBeVisible();
  });

  test('does nothing when healing is off', async ({ page }) => {
    const product = new ProductPage(page, new Healer(page, { enabled: false }));
    await product.open('falcon-9');
    await page
      .locator('button.single_add_to_cart_button')
      .evaluate((button) => button.classList.replace('single_add_to_cart_button', 'buy-now'));

    await expect(product.addToCart()).rejects.toThrow('healing is off');
  });
});
