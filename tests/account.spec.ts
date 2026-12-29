import { newCustomer } from '../src/customer.js';
import { expect, test } from '../src/fixtures.js';

test.describe('Account', () => {
  test('a customer who registers at checkout can log in again and see the order', async ({
    product,
    checkout,
    account,
  }) => {
    const customer = newCustomer();
    await product.open('falcon-9');
    await product.addToCart();
    await expect(product.message).toContainText('added to your cart');
    await checkout.open();
    await checkout.fillBilling(customer);
    await checkout.createAccount();
    await checkout.placeOrder();
    await expect(checkout.confirmation).toBeVisible();
    const password = await checkout.generatedPassword(customer.email);
    const orderNumber = (await checkout.orderNumber.innerText()).trim();

    await account.open();
    await account.logOut();
    await expect(account.loginForm).toBeVisible();

    await account.logIn(customer.email, password);
    await expect(account.navigation).toBeVisible();
    await account.openOrders();
    await expect(account.orderRows).toHaveCount(1);
    await expect(account.orderRows).toContainText(`#${orderNumber}`);
  });

  test('an unknown customer cannot log in', async ({ account }) => {
    await account.open();
    await account.logIn('nobody@example.com', 'wrong-password');
    await expect(account.error).toContainText('Unknown email address.');
    await expect(account.navigation).toHaveCount(0);
  });

  test('a password is required', async ({ account }) => {
    await account.open();
    await account.logIn('nobody@example.com', '');
    await expect(account.error).toContainText('The password field is empty.');
  });
});
