import test from 'node:test';
import assert from 'node:assert/strict';
import { loginEmail } from '../src/services/login.js';

test('short logins are case insensitive and ignore surrounding whitespace', () => {
  assert.equal(loginEmail('  Shop_2-A '), 'shop_2-a@login.rayon74.invalid');
  assert.equal(loginEmail('SHOP_2-A'), loginEmail('shop_2-a'));
});

test('legacy accounts can use their current email until renamed in Auth', () => {
  assert.equal(loginEmail(' team@example.org '), 'team@example.org');
});

test('empty, oversized and malformed short names cannot be used to sign in', () => {
  for (const value of ['', '   ', 'a'.repeat(65), 'one two', 'user+tag', 'a/b']) {
    assert.equal(loginEmail(value), null);
  }
});
