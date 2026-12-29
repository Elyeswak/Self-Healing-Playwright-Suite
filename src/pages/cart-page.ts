import type { Page } from '@playwright/test';
import type { Healer } from '../healing/healer.js';
import type { ElementSpec } from '../healing/types.js';
import { openPage } from './open-page.js';
import { parsePrice } from '../money.js';

const elements = {
  quantity: {
    key: 'cart.quantity',
    primary: '.woocommerce-cart-form input.qty',
    fallbacks: ['td.product-quantity input[type="number"]'],
  },
  update: { key: 'cart.update', primary: 'button[name="update_cart"]', fallbacks: ['role=button[name="Update cart"]'] },
  remove: { key: 'cart.remove', primary: 'a.remove', fallbacks: ['role=link[name="Remove this item"]'] },
  undo: { key: 'cart.undo', primary: 'a.restore-item', fallbacks: ['role=link[name="Undo?"]'] },
  couponCode: { key: 'cart.couponCode', primary: '#coupon_code', fallbacks: ['input[name="coupon_code"]'] },
  applyCoupon: {
    key: 'cart.applyCoupon',
    primary: 'button[name="apply_coupon"]',
    fallbacks: ['role=button[name="Apply coupon"]'],
  },
  checkout: {
    key: 'cart.checkout',
    primary: 'a.checkout-button',
    fallbacks: ['role=link[name="Proceed to checkout"]'],
  },
} satisfies Record<string, ElementSpec>;

export class CartPage {
  constructor(
    readonly page: Page,
    private readonly healer: Healer,
  ) {}

  get rows() {
    return this.page.locator('tr.cart_item');
  }

  get message() {
    return this.page.locator('.woocommerce-message');
  }

  get error() {
    return this.page.locator('.woocommerce-error');
  }

  get empty() {
    return this.page.getByText('Your cart is currently empty.');
  }

  get quantityBox() {
    return this.page.locator('tr.cart_item input.qty');
  }

  async open() {
    await openPage(this.page, '/cart/');
  }

  /** Amounts as numbers, so tests can check the arithmetic and not just the text. */
  async totals() {
    const read = async (row: string) => {
      const cell = this.page.locator(`.cart_totals tr.${row} td .amount`);
      return (await cell.count()) === 0 ? 0 : parsePrice(await cell.innerText());
    };
    return {
      subtotal: await read('cart-subtotal'),
      discount: await read('cart-discount'),
      tax: await read('tax-total'),
      total: await read('order-total'),
    };
  }

  async setQuantity(quantity: number) {
    await this.healer.fill(elements.quantity, String(quantity));
    await this.healer.click(elements.update);
  }

  async removeItem() {
    await this.healer.click(elements.remove);
  }

  async undoRemove() {
    await this.healer.click(elements.undo);
  }

  async applyCoupon(code: string) {
    await this.healer.fill(elements.couponCode, code);
    await this.healer.click(elements.applyCoupon);
  }

  async checkout() {
    await this.healer.click(elements.checkout);
    await this.page.waitForURL('**/checkout/');
  }
}
