const $ = selector => document.querySelector(selector);
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '3140';
const api = (window.US_REPLAYED_API_ORIGIN || 'https://api-us.for-you-always.my.id').replace(/\/$/, '');
const endpoint = local ? '/__admin' : `${api}/admin`;
if (!local) sessionStorage.removeItem('us-replayed-admin-token');
let token = local ? '' : sessionStorage.getItem('us-replayed-admin-session-v1') || '';
let gifts = [], cursor = null, deleteTarget = null, displayedLinkGiftId = null;
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
function feedback(message, error = false) { $('#feedback').textContent = message; $('#feedback').classList.toggle('error', error); }
async function request(path = '', options = {}) {
  const response = await fetch(endpoint + path, { ...options, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(['POST', 'DELETE'].includes(options.method) ? { 'content-type': 'application/json', ...(local ? { 'x-admin-intent': 'yes' } : {}) } : {}), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || `Gagal terhubung (${response.status}).`);
  return data;
}
function showDashboard() { $('#login-panel').hidden = true; $('#dashboard-content').hidden = false; }
function showLogin() { $('#dashboard-content').hidden = true; $('#login-panel').hidden = false; }
function render() {
  const query = $('#search').value.trim().toLowerCase(), status = $('#status-filter').value;
  const visible = gifts.filter(gift => (status === 'all' || gift.status === status) && `${gift.id} ${gift.from} ${gift.to}`.toLowerCase().includes(query));
  $('#total-count').textContent = gifts.length + (cursor ? '+' : '');
  $('#draft-count').textContent = gifts.filter(gift => gift.status !== 'published').length + (cursor ? '+' : '');
  $('#published-count').textContent = gifts.filter(gift => gift.status === 'published').length + (cursor ? '+' : '');
  $('#gift-list').innerHTML = visible.length ? visible.map(gift => `<article class="gift-row"><span class="gift-mark" aria-hidden="true">${gift.mode === 'crush' ? '✳' : '♥'}</span><div><strong>${safe(gift.to || 'Nama belum diisi di Studio')}${gift.from ? ` <span style="color:#9ea4ac">← ${safe(gift.from)}</span>` : ''}</strong><div class="gift-meta"><span class="status ${gift.status === 'published' ? 'published' : 'draft'}">${gift.status === 'published' ? 'Sudah terbit' : 'Draft'}</span><span>${gift.mode === 'crush' ? 'Crush' : 'Couple'}</span><span class="gift-id">${safe(gift.id)}</span></div></div><div class="gift-actions"><button type="button" data-studio="${safe(gift.id)}">Buka Studio ↗</button><button type="button" data-customer-link="${safe(gift.id)}">Link customer</button>${gift.giftUrl ? `<a href="${safe(gift.giftUrl)}" target="_blank" rel="noopener">Lihat gift ↗</a>` : ''}<button type="button" class="delete-gift-button" data-delete-gift="${safe(gift.id)}" aria-label="Hapus ${safe(gift.id)}">Hapus</button></div></article>`).join('') : `<div class="empty-state"><strong>${gifts.length ? 'Tidak ada hasil.' : 'Belum ada gift.'}</strong><p>${gifts.length ? 'Coba nama atau status lain.' : 'Buat gift pertama dari form di samping.'}</p></div>`;
  $('#load-more').hidden = !cursor;
}
async function load(reset = true) {
  try {
    feedback('Mengambil daftar gift dari KV…');
    const result = await request(`/gifts${reset || !cursor ? '' : `?cursor=${encodeURIComponent(cursor)}`}`);
    gifts = reset ? result.gifts : [...gifts, ...result.gifts.filter(gift => !gifts.some(existing => existing.id === gift.id))];
    cursor = result.cursor;
    render();
    feedback(`${gifts.length} gift terbaca dari KV asli.`);
  } catch (error) {
    if (!local && /Unauthorized/i.test(error.message)) { sessionStorage.removeItem('us-replayed-admin-session-v1'); token = ''; showLogin(); }
    feedback(error.message, true);
  }
}
$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const response = await fetch(`${api}/admin/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#admin-password').value }) });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Dashboard belum dapat dibuka.');
    token = data.sessionToken;
    sessionStorage.setItem('us-replayed-admin-session-v1', token);
    $('#admin-password').value = '';
    showDashboard(); await load();
  } catch (error) { token = ''; feedback(error.message, true); }
});
$('#create-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = 'Membuat gift…';
  try {
    const result = await request('/gifts', { method: 'POST', body: '{}' });
    const gift = { id: result.id, mode: 'couple', from: '', to: '', status: 'draft', updatedAt: new Date().toISOString(), giftUrl: null };
    gifts = [gift, ...gifts.filter(item => item.id !== gift.id)];
    render();
    showCustomerLink(result.studioUrl, 'Gift berhasil dibuat ✓');
    feedback(`Gift ${result.id} dibuat di KV asli.`);
  } catch (error) { feedback(error.message, true); }
  finally { button.disabled = false; button.textContent = '＋ Buat gift otomatis'; }
});
async function copy(value) { try { await navigator.clipboard.writeText(value); feedback('Link tersalin.'); } catch { feedback('Gagal menyalin link. Pilih dan salin teksnya secara manual.', true); } }
function showCustomerLink(studioUrl, heading) {
  displayedLinkGiftId = new URL(studioUrl).hash.match(/(?:replay|auto)-[a-f0-9]{16}/)?.[0] || null;
  const box = $('#new-link'); box.hidden = false;
  box.innerHTML = `<strong>${safe(heading)}</strong><p>Kirim link lengkap ini ke customer untuk self edit. Link memberi akses mengubah gift, jadi bagikan hanya kepada pemiliknya. Link customer yang pernah dikirim tetap berlaku.</p><code>${safe(studioUrl)}</code><div class="inline-actions"><button type="button" id="copy-new-link">Salin link customer</button><button type="button" id="open-new-studio">Buka Studio</button></div>`;
  $('#copy-new-link').onclick = () => copy(studioUrl);
  $('#open-new-studio').onclick = () => window.open(studioUrl, '_blank', 'noopener');
}
$('#gift-list').addEventListener('click', async event => {
  const deleteButton = event.target.closest('[data-delete-gift]');
  if (deleteButton) {
    deleteTarget = gifts.find(gift => gift.id === deleteButton.dataset.deleteGift) || null;
    if (!deleteTarget) return;
    $('#delete-gift-name').textContent = deleteTarget.to || 'Nama belum diisi di Studio';
    $('#delete-gift-id').textContent = deleteTarget.id;
    $('#delete-gift-dialog').showModal();
    return;
  }
  const customerButton = event.target.closest('[data-customer-link]');
  if (customerButton) {
    customerButton.disabled = true;
    try {
      const { studioUrl } = await request(`/gifts/${customerButton.dataset.customerLink}/customer-link`, { method: 'POST', body: '{}' });
      showCustomerLink(studioUrl, `Link customer untuk ${customerButton.dataset.customerLink}`);
      feedback('Link customer baru siap disalin. Link sebelumnya tetap berlaku.');
    } catch (error) { feedback(error.message, true); }
    finally { customerButton.disabled = false; }
    return;
  }
  const button = event.target.closest('[data-studio]'); if (!button) return;
  const tab = window.open('about:blank', '_blank');
  button.disabled = true;
  try {
    const { studioUrl } = await request(`/gifts/${button.dataset.studio}/studio-link`, { method: 'POST', body: '{}' });
    if (tab) tab.location.replace(studioUrl); else await copy(studioUrl);
    feedback('Studio admin dibuka. Link customer yang lama tetap berlaku.');
  } catch (error) { tab?.close(); feedback(error.message, true); }
  finally { button.disabled = false; }
});
$('#cancel-delete-gift').onclick = () => $('#delete-gift-dialog').close();
$('#delete-gift-dialog').addEventListener('close', () => { deleteTarget = null; });
$('#confirm-delete-gift').onclick = async event => {
  if (!deleteTarget) return;
  const id = deleteTarget.id, button = event.currentTarget;
  button.disabled = true; button.textContent = 'Menghapus…';
  try {
    await request(`/gifts/${id}`, { method: 'DELETE', body: JSON.stringify({ confirmId: id }) });
    gifts = gifts.filter(gift => gift.id !== id);
    if (displayedLinkGiftId === id) { $('#new-link').hidden = true; $('#new-link').replaceChildren(); displayedLinkGiftId = null; }
    $('#delete-gift-dialog').close();
    render();
    feedback(`Gift ${id} dan seluruh akses KV-nya dihapus.`);
  } catch (error) { feedback(error.message, true); }
  finally { button.disabled = false; button.textContent = 'Ya, hapus gift'; }
};
$('#refresh').onclick = () => load();
$('#load-more').onclick = () => load(false);
$('#search').oninput = render;
$('#status-filter').onchange = render;
if (local) { showDashboard(); load(); } else if (token) { showDashboard(); load(); } else showLogin();
