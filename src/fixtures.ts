import { test as base, expect } from '@playwright/test';
import { Healer } from './healing/healer.js';
import { AccountPage } from './pages/account-page.js';
import { CartPage } from './pages/cart-page.js';
import { CheckoutPage } from './pages/checkout-page.js';
import { ProductPage } from './pages/product-page.js';
import { ShopPage } from './pages/shop-page.js';

interface Fixtures {
  healer: Healer;
  shop: ShopPage;
  product: ProductPage;
  cart: CartPage;
  checkout: CheckoutPage;
  account: AccountPage;
}

/** The reporter looks for an attachment with this name. */
export const HEALING_ATTACHMENT = 'healing-events';

export const test = base.extend<Fixtures>({
  healer: async ({ page }, use, testInfo) => {
    const healer = new Healer(page);
    await use(healer);
    if (healer.events.length > 0) {
      await testInfo.attach(HEALING_ATTACHMENT, {
        body: JSON.stringify(healer.events),
        contentType: 'application/json',
      });
    }
  },
  shop: async ({ page, healer }, use) => use(new ShopPage(page, healer)),
  product: async ({ page, healer }, use) => use(new ProductPage(page, healer)),
  cart: async ({ page, healer }, use) => use(new CartPage(page, healer)),
  checkout: async ({ page, healer }, use) => use(new CheckoutPage(page, healer)),
  account: async ({ page, healer }, use) => use(new AccountPage(page, healer)),
});

export { expect };
