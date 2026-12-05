import { fixtures, activeScenes } from '../model.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const idPattern = /^replay-[a-f0-9]{16}$/;
const mediaPattern = /^\/media\/(replay-[a-f0-9]{16})\/([a-f0-9]{32}\.(?:jpe?g|png|webp|mp4|mp3|m4a))$/;
const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
const random = count => hex(crypto.getRandomValues(new Uint8Array(count)));
async function digest(value) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))); }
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
  return (await env.GIFTS.get(`token:${id}`)) === await digest(token);
}
function mediaType(value) {
  const types = { 'image/jpeg': ['jpg', 15], 'image/png': ['png', 15], 'image/webp': ['webp', 15], 'video/mp4': ['mp4', 20], 'audio/mpeg': ['mp3', 10], 'audio/mp4': ['m4a', 10] };
  return types[value?.split(';')[0]?.toLowerCase()];
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    const headers = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (path === '/health' && request.method === 'GET') return json({ ok: true }, 200, headers);
      if (path === '/admin/gifts' && request.method === 'POST') {
        if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: 'Unauthorized' }, 401, headers);
        const body = await request.json();
        const mode = body.mode === 'crush' ? 'crush' : 'couple';
        const id = `replay-${random(8)}`, token = random(32);
        const draft = structuredClone(fixtures[mode]);
        Object.assign(draft, { from: '', to: '', cover: '', photos: [], topPlaces: [], moments: [], timelinePeriods: [], videos: [], musicTracks: [], asOf: '' });
        await env.GIFTS.put(`token:${id}`, await digest(token));
        await env.GIFTS.put(`draft:${id}`, JSON.stringify(draft));
        return json({ id, studioUrl: `${env.SITE_ORIGIN || 'https://us.for-you-always.my.id'}/studio.html#edit=${id}.${token}` }, 201, headers);
      }
      const studio = path.match(/^\/studio\/(replay-[a-f0-9]{16})(?:\/(media|publish))?$/);
      if (studio) {
        const [, id, action] = studio;
        if (!(await editAllowed(request, env, id))) return json({ error: 'Studio link tidak valid.' }, 401, headers);
        if (!action && request.method === 'GET') return json({ id, draft: await env.GIFTS.get(`draft:${id}`, 'json'), publishedUrl: (await env.GIFTS.get(`public:${id}`)) ? `${env.SITE_ORIGIN || 'https://us.for-you-always.my.id'}/${id}` : null }, 200, headers);
        if (!action && request.method === 'PUT') {
          const text = await request.text();
          if (text.length > 700_000) return json({ error: 'Draft terlalu besar.' }, 413, headers);
          const draft = JSON.parse(text);
          await env.GIFTS.put(`draft:${id}`, JSON.stringify(draft));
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
          return json({ url: `${env.SITE_ORIGIN || 'https://us.for-you-always.my.id'}/${id}` }, 200, headers);
        }
      }
      const publicGift = path.match(/^\/public\/(replay-[a-f0-9]{16})$/);
      if (publicGift && request.method === 'GET') {
        const gift = await env.GIFTS.get(`public:${publicGift[1]}`, 'json');
        return gift ? json(gift, 200, { ...headers, 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' }) : json({ error: 'Gift belum tersedia.' }, 404, headers);
      }
      const media = path.match(mediaPattern);
      if (media && request.method === 'GET') {
        const object = await env.MEDIA.get(`us-replayed/${media[1]}/${media[2]}`);
        if (!object) return new Response('Not found', { status: 404 });
        const responseHeaders = new Headers({ 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
        object.writeHttpMetadata(responseHeaders);
        return new Response(object.body, { headers: responseHeaders });
      }
      return json({ error: 'Not found' }, 404, headers);
    } catch (error) { return json({ error: error.message || 'Server error' }, 400, headers); }
  },
};
