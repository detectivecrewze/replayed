import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localOrigin = 'http://127.0.0.1:3140';
const api = (process.env.US_REPLAYED_API_ORIGIN || 'https://api-us.for-you-always.my.id').replace(/\/$/, '');
const secretFile = await readFile(path.join(root, '.env.admin'), 'utf8');
const token = secretFile.split(/\r?\n/).find(line => line.startsWith('US_REPLAYED_ADMIN_TOKEN='))?.slice('US_REPLAYED_ADMIN_TOKEN='.length).trim();
if (!token) throw Error('US_REPLAYED_ADMIN_TOKEN tidak ditemukan di .env.admin');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const allowedFiles = new Set(['/admin.html', '/admin.css', '/admin.js', '/runtime-config.js', '/favicon.svg', '/assets/fonts/LilitaOne.woff2', '/assets/fonts/dm-sans.ttf']);
function send(res, status, body, type = 'application/json; charset=utf-8') { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); }
http.createServer(async (req, res) => {
  const url = new URL(req.url, localOrigin);
  if (!['127.0.0.1:3140', 'localhost:3140'].includes(req.headers.host)) return send(res, 403, '{"error":"Host tidak diizinkan."}');
  try {
    if (url.pathname.startsWith('/__admin')) {
      const subpath = url.pathname.slice('/__admin'.length);
      if (!(subpath === '/gifts' || /^\/gifts\/(?:replay|auto)-[a-f0-9]{16}(?:\/(?:studio-link|customer-link))?$/.test(subpath))) return send(res, 404, '{"error":"Not found"}');
      if (!['GET', 'POST', 'DELETE'].includes(req.method)) return send(res, 405, '{"error":"Method tidak diizinkan."}');
      let body;
      if (req.method === 'POST' || req.method === 'DELETE') {
        if (!['http://127.0.0.1:3140', 'http://localhost:3140'].includes(req.headers.origin) || req.headers['x-admin-intent'] !== 'yes' || !req.headers['content-type']?.startsWith('application/json')) return send(res, 403, '{"error":"Permintaan lokal tidak valid."}');
        const chunks = []; let length = 0;
        for await (const chunk of req) { length += chunk.length; if (length > 16_000) return send(res, 413, '{"error":"Data terlalu besar."}'); chunks.push(chunk); }
        body = Buffer.concat(chunks);
      }
      const target = `${api}/admin${subpath}${url.search}`;
      const result = await fetch(target, { method: req.method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body, signal: AbortSignal.timeout(12000) });
      return send(res, result.status, await result.text());
    }
    const name = url.pathname === '/' || url.pathname === '/admin' ? '/admin.html' : url.pathname;
    if (!allowedFiles.has(name)) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const file = path.resolve(root, `.${name}`);
    return send(res, 200, await readFile(file), mime[path.extname(file)]);
  } catch { return send(res, 502, '{"error":"Worker belum dapat dihubungi."}'); }
}).listen(3140, '127.0.0.1', () => console.log(`${localOrigin}/admin — KV dan Worker asli, token tetap di server lokal`));
