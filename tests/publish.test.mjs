import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import { GET as share } from '../api/share.js';

test('magic link protects draft, upload, publish, and WhatsApp metadata', async () => {
  const values = new Map(), files = new Map();
  const env = {
    ADMIN_TOKEN: 'admin-test-secret', ADMIN_DASHBOARD_PASSWORD: 'test-password', SITE_ORIGIN: 'https://us.for-you-always.my.id',
    GIFTS: { async put(key, value) { values.set(key, value); }, async get(key, type) { const value = values.get(key); return type === 'json' && value ? JSON.parse(value) : value; }, async delete(key) { values.delete(key); }, async list({ prefix }) { return { keys: [...values.keys()].filter(name => name.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } },
    MEDIA: { async put(key, value, options) { files.set(key, { value, options }); }, async get(key) { const file = files.get(key); return file && { body: file.value, writeHttpMetadata(headers) { headers.set('content-type', file.options.httpMetadata.contentType); } }; } },
  };
  const call = (path, init = {}) => worker.fetch(new Request(`https://api-us.for-you-always.my.id${path}`, init), env);
  assert.equal((await call('/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"password":"wrong"}' })).status, 401);
  const login = await (await call('/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"password":"test-password"}' })).json();
  assert.match(login.sessionToken, /^adm1\./);
  assert.equal((await call('/admin/gifts', { headers: { authorization: `Bearer ${login.sessionToken}` } })).status, 200);
  const altered = `${login.sessionToken.slice(0, -1)}${login.sessionToken.endsWith('0') ? '1' : '0'}`;
  assert.equal((await call('/admin/gifts', { headers: { authorization: `Bearer ${altered}` } })).status, 401);
  assert.equal((await call('/admin/gifts', { method: 'POST', body: '{}', headers: { authorization: 'Bearer wrong' } })).status, 401);
  const created = await call('/admin/gifts', { method: 'POST', headers: { authorization: 'Bearer admin-test-secret', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(created.status, 201);
  const { id, studioUrl } = await created.json();
  assert.match(id, /^auto-[a-f0-9]{16}$/);
  assert.match(studioUrl, /#edit=auto-/);
  assert.match(studioUrl, /\/studio#edit=/);
  const token = new URL(studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${id}`)).status, 401);
  const auth = { authorization: `Bearer ${token}` };
  const loaded = await (await call(`/studio/${id}`, { headers: auth })).json();
  assert.equal(loaded.draft.cover, '');
  assert.equal(loaded.draft.from, '');
  assert.equal(loaded.draft.to, '');
  assert.equal(loaded.draft.mode, 'couple');
  assert.equal((await call(`/studio/${id}/publish`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(loaded.draft) })).status, 400);
  const uploaded = await call(`/studio/${id}/media`, { method: 'POST', headers: { ...auth, 'content-type': 'image/jpeg' }, body: new Uint8Array([255, 216, 255]) });
  assert.equal(uploaded.status, 201);
  const { url: cover } = await uploaded.json();
  const draft = { ...loaded.draft, from: 'Arga', to: 'Nara', cover };
  assert.equal((await call(`/studio/${id}`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(draft) })).status, 200);
  const published = await call(`/studio/${id}/publish`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(draft) });
  assert.equal(published.status, 200);
  assert.equal((await published.json()).url, `https://us.for-you-always.my.id/${id}`);
  assert.equal((await (await call(`/public/${id}`)).json()).to, 'Nara');
  assert.equal((await call(new URL(cover).pathname)).status, 200);
  assert.equal((await call(new URL(cover).pathname, { method: 'HEAD' })).status, 200);
  assert.equal((await call('/admin/gifts')).status, 401);
  const listed = await (await call('/admin/gifts', { headers: { authorization: 'Bearer admin-test-secret' } })).json();
  assert.equal(listed.gifts[0].status, 'published');
  assert.equal(listed.gifts[0].giftUrl, `https://us.for-you-always.my.id/${id}`);
  const adminLink = await (await call(`/admin/gifts/${id}/studio-link`, { method: 'POST', headers: { authorization: 'Bearer admin-test-secret' } })).json();
  const adminToken = new URL(adminLink.studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${adminToken}` } })).status, 200);
  const secondAdminLink = await (await call(`/admin/gifts/${id}/studio-link`, { method: 'POST', headers: { authorization: 'Bearer admin-test-secret' } })).json();
  const secondAdminToken = new URL(secondAdminLink.studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${secondAdminToken}` } })).status, 200);
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${adminToken}` } })).status, 200);
  assert.equal((await call(`/studio/${id}`, { headers: auth })).status, 200);
  assert.equal((await call(`/admin/gifts/${id}/customer-link`, { method: 'POST' })).status, 401);
  const customerLink = await (await call(`/admin/gifts/${id}/customer-link`, { method: 'POST', headers: { authorization: 'Bearer admin-test-secret' } })).json();
  const customerToken = new URL(customerLink.studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${customerToken}` } })).status, 200);
  const secondCustomerLink = await (await call(`/admin/gifts/${id}/customer-link`, { method: 'POST', headers: { authorization: 'Bearer admin-test-secret' } })).json();
  const secondCustomerToken = new URL(secondCustomerLink.studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${secondCustomerToken}` } })).status, 200);
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${customerToken}` } })).status, 200);
  assert.equal((await call(`/studio/${id}`, { headers: auth })).status, 200);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => call(new URL(url).pathname);
  try {
    const response = await share(new Request(`https://us.for-you-always.my.id/api/share?id=${id}`));
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /og:title" content="Nara — Us, Replayed"/);
    assert.match(html, /og:image" content="https:\/\/api-us\.for-you-always\.my\.id\/media\//);
    assert.match(html, /gift=auto-/);
  } finally { globalThis.fetch = originalFetch; }
  const legacyId = 'replay-0123456789abcdef';
  values.set(`draft:${legacyId}`, JSON.stringify(draft));
  values.set(`public:${legacyId}`, JSON.stringify(draft));
  const legacyLink = await (await call(`/admin/gifts/${legacyId}/customer-link`, { method: 'POST', headers: { authorization: 'Bearer admin-test-secret' } })).json();
  const legacyToken = new URL(legacyLink.studioUrl).hash.split('.')[1];
  assert.equal((await call(`/studio/${legacyId}`, { headers: { authorization: `Bearer ${legacyToken}` } })).status, 200);
  assert.equal((await call(`/public/${legacyId}`)).status, 200);
  globalThis.fetch = async url => call(new URL(url).pathname);
  try { assert.equal((await share(new Request(`https://us.for-you-always.my.id/api/share?id=${legacyId}`))).status, 200); }
  finally { globalThis.fetch = originalFetch; }
  assert.equal((await call(`/admin/gifts/${id}`, { method: 'DELETE', body: JSON.stringify({ confirmId: id }) })).status, 401);
  assert.equal((await call(`/admin/gifts/${id}`, { method: 'DELETE', headers: { authorization: 'Bearer admin-test-secret' }, body: JSON.stringify({ confirmId: 'wrong' }) })).status, 400);
  assert.equal((await call(`/public/${id}`)).status, 200);
  assert.equal((await call(`/admin/gifts/${id}`, { method: 'DELETE', headers: { authorization: 'Bearer admin-test-secret' }, body: JSON.stringify({ confirmId: id }) })).status, 200);
  assert.equal((await call(`/public/${id}`)).status, 404);
  assert.equal((await call(`/studio/${id}`, { headers: auth })).status, 401);
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${customerToken}` } })).status, 401);
  assert.equal((await call(`/studio/${id}`, { headers: { authorization: `Bearer ${adminToken}` } })).status, 401);
  assert.equal([...values.keys()].some(key => key.includes(id)), false);
  assert.equal((await call(`/public/${legacyId}`)).status, 200);
  assert.equal((await call(new URL(cover).pathname)).status, 200);
});
