import type { Page } from '@playwright/test';
import type { Customer } from '../customer.js';
import type { Healer } from '../healing/healer.js';
import type { ElementSpec } from '../healing/types.js';
import { openPage } from './open-page.js';

const billing = (field: string, label: string): ElementSpec => ({
  key: `checkout.${field}`,
  primary: `#billing_${field}`,
  fallbacks: [`[name="billing_${field}"]`, `role=textbox[name="${label}"]`],
});

const elements = {
  firstName: billing('first_name', 'First name'),
  lastName: billing('last_name', 'Last name'),
  country: { key: 'checkout.country', primary: '#billing_country', fallbacks: ['[name="billing_country"]'] },
  address: billing('address_1', 'Street address'),
  city: billing('city', 'Town / City'),
  postcode: billing('postcode', 'Postcode / ZIP'),
  phone: billing('phone', 'Phone'),
  email: billing('email', 'Email address'),
  createAccount: { key: 'checkout.createAccount', primary: '#createaccount', fallbacks: ['[name="createaccount"]'] },
  // The theme covers the radio buttons with their labels, so users click the label.
  bacs: {
    key: 'checkout.payBankTransfer',
    primary: 'label[for="payment_method_bacs"]',
    fallbacks: ['.payment_method_bacs > label'],
  },
  cheque: {
    key: 'checkout.payCheck',
    primary: 'label[for="payment_method_cheque"]',
    fallbacks: ['.payment_method_cheque > label'],
  },
  placeOrder: {
    key: 'checkout.placeOrder',
    primary: '#place_order',
    fallbacks: ['button[name="woocommerce_checkout_place_order"]'],
  },
} satisfies Record<string, ElementSpec>;

export class CheckoutPage {
  constructor(
    readonly page: Page,
    private readonly healer: Healer,
  ) {}

  get errors() {
    return this.page.locator('.woocommerce-error li');
  }

  get confirmation() {
    return this.page.getByText('Thank you. Your order has been received.');
  }

  get orderNumber() {
    return this.page.locator('.woocommerce-order-overview__order strong');
  }

  get orderTotal() {
    return this.page.locator('.woocommerce-order-overview__total strong');
  }

  get paymentMethod() {
    return this.page.locator('.woocommerce-order-overview__payment-method strong');
  }

  async open() {
    await openPage(this.page, '/checkout/');
  }

  async fillBilling(customer: Customer) {
    // Country first: changing it re-renders the address fields.
    await this.healer.select(elements.country, customer.country);
    await this.healer.fill(elements.firstName, customer.firstName);
    await this.healer.fill(elements.lastName, customer.lastName);
    await this.healer.fill(elements.address, customer.address);
    await this.healer.fill(elements.city, customer.city);
    await this.healer.fill(elements.postcode, customer.postcode);
    await this.healer.fill(elements.phone, customer.phone);
    await this.healer.fill(elements.email, customer.email);
  }

  async createAccount() {
    await this.healer.check(elements.createAccount);
  }

  /**
   * The shop generates the password and shows it to nobody; a real shop would email it.
   * This demo keeps its users in the browser, so we read it there instead of from an inbox.
   */
  async generatedPassword(email: string): Promise<string> {
    const password = await this.page.evaluate((wanted) => {
      const users = JSON.parse(sessionStorage.getItem('bxdemo:users') ?? '[]') as { email: string; password: string }[];
      return users.find((user) => user.email === wanted)?.password;
    }, email);
    if (!password) throw new Error('The new customer was not saved');
    return password;
  }

  async payBy(method: 'bacs' | 'cheque') {
    await this.healer.click(elements[method]);
  }

  async placeOrder() {
    await this.healer.click(elements.placeOrder);
  }
}
