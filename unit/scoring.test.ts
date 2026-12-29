import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank, score } from '../src/healing/scoring.js';
import { candidate } from './helpers.js';

const placeOrder = candidate({
  id: 'place_order',
  name: 'woocommerce_checkout_place_order',
  text: 'Place order',
  classes: ['button', 'alt'],
  context: 'checkout',
});

test('an unchanged element scores 1', () => {
  assert.equal(score(placeOrder, placeOrder), 1);
});

test('a renamed id is still accepted', () => {
  const renamed = { ...placeOrder, id: 'submit-purchase' };
  const result = rank(placeOrder, [renamed, candidate({ text: 'Search' })]);
  assert.equal(result.best, renamed);
  assert.equal(result.accepted, true);
});

test('a different kind of control scores 0', () => {
  assert.equal(score(placeOrder, { ...placeOrder, kind: 'text' }), 0);
});

test('two equally good matches are refused', () => {
  assert.equal(rank(placeOrder, [placeOrder, { ...placeOrder }]).accepted, false);
});

test('a look-alike with the same text is refused', () => {
  const expected = candidate({ name: 'add-to-cart', text: 'Add to cart', classes: ['single_add_to_cart_button', 'button', 'alt'], context: 'cart' });
  const otherProduct = candidate({ tag: 'a', text: 'Add to cart', classes: ['button', 'add_to_cart_button'] });
  assert.equal(rank(expected, [otherProduct]).accepted, false);
});

test('hidden elements are ignored', () => {
  assert.equal(rank(placeOrder, [{ ...placeOrder, visible: false }]).best, null);
});

test('an empty page is refused', () => {
  assert.equal(rank(placeOrder, []).accepted, false);
});
