// The /api handler, shared by the local Node server and the Vercel function (api/index.js).
import { catalog } from './catalog.js';
import * as bag from './bag.js';

const COOKIE = 'rw_bag';

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};

const readBag = req => bag.decode(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]*)`).exec(req.headers.cookie || '')?.[1]);
function writeBag(req, res, entries) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${bag.encode(entries)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`);
  return bag.view(entries);
}

async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new bag.BagError('Expected JSON.');
  if (req.body !== undefined) return req.body; // Vercel has already parsed it
  let size = 0; const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 10_000) throw new bag.BagError('Request too large.');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new bag.BagError('Invalid JSON.'); }
}

const TOPICS = ['General question', 'Styling help', 'Press', 'Partnerships'];
export function validateContact(b) {
  const str = v => (typeof v === 'string' ? v.trim() : '');
  const c = { name: str(b?.name), email: str(b?.email), topic: str(b?.topic), message: str(b?.message) };
  if (!c.name || c.name.length > 100) throw new bag.BagError('Please enter your name.');
  if (c.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) throw new bag.BagError('Please enter a valid email address.');
  if (!TOPICS.includes(c.topic)) c.topic = TOPICS[0];
  if (c.message.length < 10 || c.message.length > 2000) throw new bag.BagError('Please write a message of 10 to 2000 characters.');
  return c;
}

// Emails a contact message through Resend (https://resend.com). Needs RESEND_API_KEY and CONTACT_TO;
// CONTACT_FROM is optional (defaults to Resend's test sender, which only delivers to your own Resend account email).
export async function sendContact(c, env = process.env, f = fetch) {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO) {
    console.warn('contact: RESEND_API_KEY / CONTACT_TO not set, message not emailed');
    return false;
  }
  const r = await f('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Runway <onboarding@resend.dev>',
      to: env.CONTACT_TO.split(',').map(s => s.trim()),
      reply_to: c.email,
      subject: `[Runway] ${c.topic} from ${c.name.replace(/\s+/g, ' ')}`,
      text: `Name: ${c.name}
Email: ${c.email}
Topic: ${c.topic}

${c.message}`,
    }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text().catch(() => '')}`);
  return true;
}

export async function handle(req, res) {
  const p = new URL(req.url, 'http://localhost').pathname;
  try {
    if (req.method === 'GET' && p === '/api/catalog') return json(res, 200, catalog, { 'Cache-Control': 'public, max-age=300' });
    if (req.method === 'GET' && p === '/api/bag') return json(res, 200, bag.view(readBag(req)));
    if (req.method === 'POST' && p === '/api/bag') {
      const body = await readJson(req);
      return json(res, 200, writeBag(req, res, bag.add(readBag(req), body?.items)));
    }
    if (req.method === 'GET' && p === '/api/bag/export') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="runway-outfit-shortlist.txt"', 'Cache-Control': 'no-store' });
      return res.end(bag.exportText(readBag(req)));
    }
    if (req.method === 'POST' && p === '/api/contact') {
      const c = validateContact(await readJson(req));
      await sendContact(c);
      console.log(`contact: ${c.topic}, ${c.message.length} chars`);
      return json(res, 200, { ok: true });
    }
    const del = /^\/api\/bag\/(\d{1,16})$/.exec(p);
    if (req.method === 'DELETE' && del) return json(res, 200, writeBag(req, res, bag.remove(readBag(req), Number(del[1]))));
    return json(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof bag.BagError) return json(res, 400, { error: err.message });
    console.error(err);
    return json(res, 500, { error: p === '/api/contact' ? 'Couldn’t send your message. Please try again.' : 'Couldn’t add to bag. Please try again.' });
  }
}
