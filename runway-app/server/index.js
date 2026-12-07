// Local Runway server: the /api handler plus the React client
// (Vite middleware in development, the built files in production). On Vercel,
// api/index.js serves /api and the built client is served as static files.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handle } from './api.js';

const PORT = Number(process.env.PORT) || 8787;
const PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'client/dist');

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
  if (url.pathname.startsWith('/api/')) return handle(req, res);
  if (vite) return vite.middlewares(req, res);
  serveStatic(req, res, url);
}).listen(PORT, () => console.log(`Runway running at http://localhost:${PORT} (${PROD ? 'production' : 'development'})`));
