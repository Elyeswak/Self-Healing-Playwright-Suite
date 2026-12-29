import { expect, test } from '../src/fixtures.js';

test.describe('Shop', () => {
  test.beforeEach(async ({ shop }) => {
    await shop.open();
  });

  test('lists every product', async ({ shop }) => {
    await expect(shop.names).toHaveText(['Falcon 9', 'Proton Rocket', 'Proton-M', 'Saturn V', 'Falcon Heavy']);
  });

  test('sorts by price, low to high', async ({ shop }) => {
    await shop.sortBy('price');
    await expect(shop.names).toHaveText(['Proton-M', 'Falcon 9', 'Saturn V', 'Falcon Heavy', 'Proton Rocket']);
  });

  test('search shows only matching products', async ({ shop }) => {
    await shop.search('falcon');
    await expect(shop.heading).toContainText('falcon');
    await expect(shop.names).toHaveText(['Falcon Heavy', 'Falcon 9']);
  });

  test('search with no match says so', async ({ shop }) => {
    await shop.search('no-such-rocket');
    await expect(shop.noResults).toBeVisible();
    await expect(shop.names).toHaveCount(0);
  });

  test('out-of-stock product cannot be bought', async ({ shop, product }) => {
    await expect(shop.card('Proton-M').getByRole('link', { name: 'Read more' })).toBeVisible();
    await product.open('proton-m');
    await expect(product.stock).toHaveText('Out of stock');
    await expect(product.addToCartButton).toHaveCount(0);
  });
});
