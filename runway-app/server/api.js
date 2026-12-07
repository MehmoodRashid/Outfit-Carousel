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
    const del = /^\/api\/bag\/(\d{1,16})$/.exec(p);
    if (req.method === 'DELETE' && del) return json(res, 200, writeBag(req, res, bag.remove(readBag(req), Number(del[1]))));
    return json(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof bag.BagError) return json(res, 400, { error: err.message });
    console.error(err);
    return json(res, 500, { error: 'Couldn’t add to bag. Please try again.' });
  }
}
