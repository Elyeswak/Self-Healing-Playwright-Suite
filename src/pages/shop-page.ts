import type { Page } from '@playwright/test';
import type { Healer } from '../healing/healer.js';
import type { ElementSpec } from '../healing/types.js';
import { openPage } from './open-page.js';

const elements = {
  sort: { key: 'shop.sort', primary: 'select.orderby >> nth=0', fallbacks: ['select[name="orderby"] >> nth=0'] },
  search: {
    key: 'shop.search',
    primary: '#woocommerce-product-search-field-0',
    fallbacks: ['role=searchbox[name="Search for:"] >> nth=0'],
  },
} satisfies Record<string, ElementSpec>;

export class ShopPage {
  constructor(
    readonly page: Page,
    private readonly healer: Healer,
  ) {}

  get names() {
    return this.page.locator('ul.products .woocommerce-loop-product__title');
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  get noResults() {
    return this.page.getByText('No products were found matching your selection.');
  }

  card(name: string) {
    return this.page
      .locator('ul.products li.product')
      .filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  async open() {
    await openPage(this.page, '/');
  }

  async sortBy(value: 'price' | 'price-desc' | 'date') {
    await this.healer.select(elements.sort, value);
    await this.page.waitForURL(new RegExp(`orderby=${value}(&|$)`));
  }

  async search(term: string) {
    await this.healer.fill(elements.search, term);
    await this.page.keyboard.press('Enter');
    await this.page.waitForURL(/[?&]s=/);
  }
}
