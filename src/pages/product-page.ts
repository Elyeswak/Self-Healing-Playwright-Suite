import type { Page } from '@playwright/test';
import type { Healer } from '../healing/healer.js';
import type { ElementSpec } from '../healing/types.js';
import { openPage } from './open-page.js';

const elements = {
  addToCart: {
    key: 'product.addToCart',
    primary: 'button.single_add_to_cart_button',
    fallbacks: ['form.cart button[name="add-to-cart"]'],
  },
  quantity: {
    key: 'product.quantity',
    primary: 'form.cart input.qty',
    fallbacks: ['form.cart input[name="quantity"]'],
  },
} satisfies Record<string, ElementSpec>;

export type ProductSlug = 'falcon-9' | 'saturn-v' | 'falcon-heavy' | 'proton-m' | 'proton-rocket';

export class ProductPage {
  constructor(
    readonly page: Page,
    private readonly healer: Healer,
  ) {}

  get message() {
    return this.page.locator('.woocommerce-message');
  }

  get error() {
    return this.page.locator('.woocommerce-error');
  }

  get stock() {
    return this.page.locator('.summary .stock');
  }

  get addToCartButton() {
    return this.page.locator('.summary').getByRole('button', { name: 'Add to cart' });
  }

  async open(slug: ProductSlug) {
    await openPage(this.page, `/product/${slug}/`);
  }

  async setQuantity(quantity: number) {
    await this.healer.fill(elements.quantity, String(quantity));
  }

  async addToCart() {
    await this.healer.click(elements.addToCart);
  }
}
