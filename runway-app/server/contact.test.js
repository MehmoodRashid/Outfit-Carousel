import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, sendContact } from './api.js';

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

test('contact email', async () => {
  const c = { name: 'Ana\nB', email: 'ana@example.com', topic: 'Press', message: 'Hello there, a question.' };
  assert.equal(await sendContact(c, {}, () => assert.fail('should not call')), false);
  let call;
  const ok = await sendContact(c, { RESEND_API_KEY: 'k', CONTACT_TO: 'me@example.com' }, async (url, o) => { call = { url, o }; return { ok: true }; });
  assert.equal(ok, true);
  const body = JSON.parse(call.o.body);
  assert.equal(call.o.headers.Authorization, 'Bearer k');
  assert.deepEqual(body.to, ['me@example.com']);
  assert.equal(body.reply_to, 'ana@example.com');
  assert.equal(body.subject, '[Runway] Press from Ana B');
  await assert.rejects(sendContact(c, { RESEND_API_KEY: 'k', CONTACT_TO: 'me@example.com' }, async () => ({ ok: false, status: 403, text: async () => 'no' })));
});
