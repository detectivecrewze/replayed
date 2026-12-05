import { fixtures, activeScenes } from '../model.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const idPattern = /^(?:replay|auto)-[a-f0-9]{16}$/;
const mediaPattern = /^\/media\/((?:replay|auto)-[a-f0-9]{16})\/([a-f0-9]{32}\.(?:jpe?g|png|webp|mp4|mp3|m4a))$/;
const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
const random = count => hex(crypto.getRandomValues(new Uint8Array(count)));
async function digest(value) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))); }
async function sessionKey(env) { return crypto.subtle.importKey('raw', new TextEncoder().encode(env.ADMIN_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
async function newAdminSession(env) {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const message = `adm1.${expiresAt}.${random(8)}`;
  const signature = hex(new Uint8Array(await crypto.subtle.sign('HMAC', await sessionKey(env), new TextEncoder().encode(message))));
  return { sessionToken: `${message}.${signature}`, expiresAt };
}
function cors(request, env) {
  const origin = request.headers.get('origin');
  const allowed = (env.STUDIO_ORIGINS || 'https://us.for-you-always.my.id,http://localhost:3137,http://localhost:3136').split(',').map(value => value.trim());
  return allowed.includes(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, PUT, POST, OPTIONS', vary: 'Origin' } : {};
}
function cleanConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw Error('Data gift tidak valid.');
  const serialized = JSON.stringify(config);
  if (serialized.length > 700_000 || /(?:data:|local-media:|blob:)/i.test(serialized)) throw Error('Upload media terlebih dahulu.');
  if (!String(config.from || '').trim() || !String(config.to || '').trim() || !String(config.cover || '').trim()) throw Error('Isi nama dan foto sampul.');
  if (config.cover.startsWith('./assets/')) throw Error('Ganti foto sampul contoh sebelum publish.');
  if (!activeScenes(config).length) throw Error('Aktifkan setidaknya satu bagian gift.');
  return config;
}
async function editAllowed(request, env, id) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '') || '';
  if (!idPattern.test(id) || !/^[a-f0-9]{64}$/.test(token)) return false;
  const hash = await digest(token);
  const [customer, additionalCustomer, legacyAdmin, admin] = await Promise.all([env.GIFTS.get(`token:${id}`), env.GIFTS.get(`customer-token:${id}:${hash}`), env.GIFTS.get(`admin-token:${id}`), env.GIFTS.get(`admin-token:${id}:${hash}`)]);
  return customer === hash || additionalCustomer === '1' || legacyAdmin === hash || admin === '1';
}
const siteOrigin = env => env.SITE_ORIGIN || 'https://us.for-you-always.my.id';
async function adminAllowed(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const bearer = request.headers.get('authorization')?.replace(/^Bearer /i, '') || '';
  if (bearer === env.ADMIN_TOKEN) return true;
  const match = bearer.match(/^(adm1\.\d{13}\.[a-f0-9]{16})\.([a-f0-9]{64})$/);
  if (!match) return false;
  const expiresAt = Number(match[1].split('.')[1]);
  if (expiresAt <= Date.now() || expiresAt > Date.now() + 8 * 60 * 60 * 1000) return false;
  const signature = Uint8Array.from(match[2].match(/../g), value => parseInt(value, 16));
  return crypto.subtle.verify('HMAC', await sessionKey(env), signature, new TextEncoder().encode(match[1]));
}
async function giftMeta(env, id) {
  const saved = await env.GIFTS.get(`meta:${id}`, 'json');
  if (saved) return { ...saved, id, giftUrl: saved.status === 'published' ? `${siteOrigin(env)}/${id}` : null };
  const [draft, published] = await Promise.all([env.GIFTS.get(`draft:${id}`, 'json'), env.GIFTS.get(`public:${id}`)]);
  return { id, from: draft?.from || '', to: draft?.to || '', mode: draft?.mode || 'couple', status: published ? 'published' : 'draft', createdAt: null, updatedAt: null, giftUrl: published ? `${siteOrigin(env)}/${id}` : null };
}
function mediaType(value) {
  const types = { 'image/jpeg': ['jpg', 15], 'image/png': ['png', 15], 'image/webp': ['webp', 15], 'video/mp4': ['mp4', 20], 'audio/mpeg': ['mp3', 10], 'audio/mp4': ['m4a', 10] };
  return types[value?.split(';')[0]?.toLowerCase()];
}
async function deleteGiftKv(env, id) {
  const keys = [`token:${id}`, `draft:${id}`, `meta:${id}`, `public:${id}`];
  for (const prefix of [`customer-token:${id}:`, `admin-token:${id}`]) {
    let cursor;
    do {
      const page = await env.GIFTS.list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) });
      keys.push(...page.keys.map(key => key.name));
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
  }
  const unique = [...new Set(keys)];
  for (let index = 0; index < unique.length; index += 20) await Promise.all(unique.slice(index, index + 20).map(key => env.GIFTS.delete(key)));
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    const headers = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (path === '/health' && request.method === 'GET') return json({ ok: true }, 200, headers);
      if (path === '/admin/login' && request.method === 'POST') {
        const { password } = await request.json();
        if (!env.ADMIN_DASHBOARD_PASSWORD || !env.ADMIN_TOKEN || password !== env.ADMIN_DASHBOARD_PASSWORD) return json({ error: 'Password salah.' }, 401, headers);
        return json(await newAdminSession(env), 200, headers);
      }
      if (path === '/admin/gifts' || /^\/admin\/gifts\/(?:replay|auto)-[a-f0-9]{16}(?:\/(?:studio-link|customer-link))?$/.test(path)) {
        if (!(await adminAllowed(request, env))) return json({ error: 'Unauthorized' }, 401, headers);
        if (path === '/admin/gifts' && request.method === 'GET') {
          const listed = await env.GIFTS.list({ prefix: 'draft:', limit: 50, ...(url.searchParams.get('cursor') ? { cursor: url.searchParams.get('cursor') } : {}) });
          const gifts = await Promise.all(listed.keys.map(key => giftMeta(env, key.name.slice(6))));
          gifts.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
          return json({ gifts, cursor: listed.list_complete ? null : listed.cursor }, 200, headers);
        }
        if (path === '/admin/gifts' && request.method === 'POST') {
          const mode = 'couple';
          const id = `auto-${random(8)}`, token = random(32);
          const draft = structuredClone(fixtures[mode]);
          Object.assign(draft, { from: '', to: '', cover: '', photos: [], topPlaces: [], moments: [], timelinePeriods: [], videos: [], musicTracks: [], asOf: '' });
          const stamp = new Date().toISOString();
          const meta = { from: draft.from, to: draft.to, mode, status: 'draft', createdAt: stamp, updatedAt: stamp };
          await env.GIFTS.put(`token:${id}`, await digest(token));
          await env.GIFTS.put(`draft:${id}`, JSON.stringify(draft));
          await env.GIFTS.put(`meta:${id}`, JSON.stringify(meta));
          return json({ id, studioUrl: `${siteOrigin(env)}/studio#edit=${id}.${token}` }, 201, headers);
        }
        if (request.method === 'POST' && path.endsWith('/studio-link')) {
          const id = path.split('/')[3];
          if (!(await env.GIFTS.get(`draft:${id}`))) return json({ error: 'Gift tidak ditemukan.' }, 404, headers);
          const token = random(32);
          await env.GIFTS.put(`admin-token:${id}:${await digest(token)}`, '1', { expirationTtl: 60 * 60 * 24 * 30 });
          return json({ studioUrl: `${siteOrigin(env)}/studio#edit=${id}.${token}` }, 200, headers);
        }
        if (request.method === 'POST' && path.endsWith('/customer-link')) {
          const id = path.split('/')[3];
          if (!(await env.GIFTS.get(`draft:${id}`))) return json({ error: 'Gift tidak ditemukan.' }, 404, headers);
          const token = random(32);
          await env.GIFTS.put(`customer-token:${id}:${await digest(token)}`, '1');
          return json({ studioUrl: `${siteOrigin(env)}/studio#edit=${id}.${token}` }, 200, headers);
        }
        if (request.method === 'DELETE' && idPattern.test(path.split('/')[3] || '') && path.split('/').length === 4) {
          const id = path.split('/')[3];
          const body = await request.json().catch(() => ({}));
          if (body.confirmId !== id) return json({ error: 'Konfirmasi ID gift tidak cocok.' }, 400, headers);
          if (!(await env.GIFTS.get(`draft:${id}`))) return json({ error: 'Gift tidak ditemukan.' }, 404, headers);
          await deleteGiftKv(env, id);
          return json({ deleted: true, id }, 200, headers);
        }
      }
      const studio = path.match(/^\/studio\/((?:replay|auto)-[a-f0-9]{16})(?:\/(media|publish))?$/);
      if (studio) {
        const [, id, action] = studio;
        if (!(await editAllowed(request, env, id))) return json({ error: 'Studio link tidak valid.' }, 401, headers);
        if (!action && request.method === 'GET') return json({ id, draft: await env.GIFTS.get(`draft:${id}`, 'json'), publishedUrl: (await env.GIFTS.get(`public:${id}`)) ? `${siteOrigin(env)}/${id}` : null }, 200, headers);
        if (!action && request.method === 'PUT') {
          const text = await request.text();
          if (text.length > 700_000) return json({ error: 'Draft terlalu besar.' }, 413, headers);
          const draft = JSON.parse(text);
          await env.GIFTS.put(`draft:${id}`, JSON.stringify(draft));
          const old = await giftMeta(env, id);
          await env.GIFTS.put(`meta:${id}`, JSON.stringify({ from: String(draft.from || '').slice(0, 35), to: String(draft.to || '').slice(0, 35), mode: draft.mode === 'crush' ? 'crush' : 'couple', status: old.status, createdAt: old.createdAt, updatedAt: new Date().toISOString() }));
          return json({ saved: true }, 200, headers);
        }
        if (action === 'media' && request.method === 'POST') {
          const type = request.headers.get('content-type')?.split(';')[0]?.toLowerCase();
          const allowed = mediaType(type);
          if (!allowed) return json({ error: 'Format media belum didukung.' }, 415, headers);
          const buffer = await request.arrayBuffer();
          if (!buffer.byteLength || buffer.byteLength > allowed[1] * 1024 * 1024) return json({ error: `Media maksimal ${allowed[1]} MB.` }, 413, headers);
          const key = `us-replayed/${id}/${random(16)}.${allowed[0]}`;
          await env.MEDIA.put(key, buffer, { httpMetadata: { contentType: type } });
          return json({ url: `${url.origin}/media/${id}/${key.split('/').at(-1)}` }, 201, headers);
        }
        if (action === 'publish' && request.method === 'POST') {
          const draft = cleanConfig(await request.json());
          await env.GIFTS.put(`draft:${id}`, JSON.stringify(draft));
          await env.GIFTS.put(`public:${id}`, JSON.stringify(draft));
          const old = await giftMeta(env, id);
          await env.GIFTS.put(`meta:${id}`, JSON.stringify({ from: String(draft.from || '').slice(0, 35), to: String(draft.to || '').slice(0, 35), mode: draft.mode === 'crush' ? 'crush' : 'couple', status: 'published', createdAt: old.createdAt, updatedAt: new Date().toISOString() }));
          return json({ url: `${siteOrigin(env)}/${id}` }, 200, headers);
        }
      }
      const publicGift = path.match(/^\/public\/((?:replay|auto)-[a-f0-9]{16})$/);
      if (publicGift && request.method === 'GET') {
        const gift = await env.GIFTS.get(`public:${publicGift[1]}`, 'json');
        return gift ? json(gift, 200, { ...headers, 'access-control-allow-origin': '*', 'cache-control': 'no-store' }) : json({ error: 'Gift belum tersedia.' }, 404, headers);
      }
      const media = path.match(mediaPattern);
      if (media && (request.method === 'GET' || request.method === 'HEAD')) {
        const object = await env.MEDIA.get(`us-replayed/${media[1]}/${media[2]}`);
        if (!object) return new Response('Not found', { status: 404 });
        const responseHeaders = new Headers({ 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
        object.writeHttpMetadata(responseHeaders);
        return new Response(request.method === 'HEAD' ? null : object.body, { headers: responseHeaders });
      }
      return json({ error: 'Not found' }, 404, headers);
    } catch (error) { return json({ error: error.message || 'Server error' }, 400, headers); }
  },
};
