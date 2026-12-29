import type { Page } from '@playwright/test';
import type { Healer } from '../healing/healer.js';
import type { ElementSpec } from '../healing/types.js';
import { openPage } from './open-page.js';

const elements = {
  username: { key: 'account.username', primary: '#username', fallbacks: ['input[name="username"]'] },
  password: { key: 'account.password', primary: '#password', fallbacks: ['input[name="password"]'] },
  logIn: { key: 'account.logIn', primary: 'button[name="login"]', fallbacks: ['role=button[name="Log in"]'] },
  logOut: {
    key: 'account.logOut',
    primary: '.woocommerce-MyAccount-navigation-link--customer-logout a',
    fallbacks: ['role=navigation >> role=link[name="Log out"]'],
  },
  orders: {
    key: 'account.orders',
    primary: '.woocommerce-MyAccount-navigation-link--orders a',
    fallbacks: ['role=link[name="Orders"]'],
  },
} satisfies Record<string, ElementSpec>;

export class AccountPage {
  constructor(
    readonly page: Page,
    private readonly healer: Healer,
  ) {}

  get error() {
    return this.page.locator('.woocommerce-error');
  }

  get loginForm() {
    return this.page.locator('form.woocommerce-form-login');
  }

  get navigation() {
    return this.page.locator('.woocommerce-MyAccount-navigation');
  }

  get orderRows() {
    return this.page.locator('.woocommerce-orders-table__row');
  }

  async open() {
    await openPage(this.page, '/my-account/');
  }

  async logIn(username: string, password: string) {
    await this.healer.fill(elements.username, username);
    await this.healer.fill(elements.password, password);
    await this.healer.click(elements.logIn);
  }

  async logOut() {
    await this.healer.click(elements.logOut);
  }

  async openOrders() {
    await this.healer.click(elements.orders);
  }
}
