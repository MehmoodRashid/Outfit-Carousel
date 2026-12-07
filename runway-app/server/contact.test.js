import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContact } from './api.js';

test('contact validation', () => {
  const ok = validateContact({ name: ' Ana ', email: 'ana@example.com', topic: 'Press', message: 'Hello there, a question.' });
  assert.equal(ok.name, 'Ana');
  assert.equal(validateContact({ ...ok, topic: 'bogus' }).topic, 'General question');
  assert.throws(() => validateContact({ ...ok, name: '' }));
  assert.throws(() => validateContact({ ...ok, email: 'nope' }));
  assert.throws(() => validateContact({ ...ok, message: 'short' }));
  assert.throws(() => validateContact({ ...ok, message: 'x'.repeat(2001) }));
  assert.throws(() => validateContact(null));
});
