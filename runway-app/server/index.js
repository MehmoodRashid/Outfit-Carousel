// Runway backend: JSON API for the catalog and the styling bag, plus the React client
// (Vite middleware in development, the built files in production).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { catalog } from './catalog.js';
import * as bag from './bag.js';

const PORT = Number(process.env.PORT) || 8787;
const PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'client/dist');

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};

function session(req, res) {
  const m = /(?:^|;\s*)rw_sid=([0-9a-f-]{36})(?:;|$)/.exec(req.headers.cookie || '');
  if (m) return m[1];
  const sid = crypto.randomUUID();
  res.setHeader('Set-Cookie', `rw_sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${PROD ? '; Secure' : ''}`);
  return sid;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return reject(new bag.BagError('Expected JSON.'));
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > 10_000) { reject(new bag.BagError('Request too large.')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new bag.BagError('Invalid JSON.')); } });
    req.on('error', reject);
  });
}

async function api(req, res, url) {
  const p = url.pathname;
  if (req.method === 'GET' && p === '/api/catalog') return json(res, 200, catalog, { 'Cache-Control': 'public, max-age=300' });
  if (!p.startsWith('/api/bag')) return json(res, 404, { error: 'Not found' });
  const sid = session(req, res);
  try {
    if (req.method === 'GET' && p === '/api/bag') return json(res, 200, bag.view(sid));
    if (req.method === 'POST' && p === '/api/bag') return json(res, 200, bag.add(sid, (await readJson(req))?.items));
    if (req.method === 'GET' && p === '/api/bag/export') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="runway-outfit-shortlist.txt"', 'Cache-Control': 'no-store' });
      return res.end(bag.exportText(sid));
    }
    const del = /^\/api\/bag\/(\d{1,16})$/.exec(p);
    if (req.method === 'DELETE' && del) return json(res, 200, bag.remove(sid, Number(del[1])));
    return json(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof bag.BagError) return json(res, 400, { error: err.message });
    console.error(err);
    return json(res, 500, { error: 'Couldn’t add to bag. Please try again.' });
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
function serveStatic(req, res, url) {
  let file = path.join(DIST, path.normalize(decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(file).pipe(res);
}

let vite;
if (!PROD) {
  const { createServer } = await import('vite');
  vite = await createServer({ configFile: path.join(ROOT, 'vite.config.js'), server: { middlewareMode: true }, appType: 'spa' });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  if (vite) return vite.middlewares(req, res);
  serveStatic(req, res, url);
}).listen(PORT, () => console.log(`Runway running at http://localhost:${PORT} (${PROD ? 'production' : 'development'})`));
