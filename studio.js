import { SCENES, activeScenes, escapeHtml, fixtures, relationshipDays, relationshipMinutes } from './model.js';

const $ = selector => document.querySelector(selector);
const STEPS = [
  ['About Us', 'Mulai dari kalian', 'Nama, tanggal, dan satu foto untuk membuka cerita.'],
  ['Moments & Places', 'Momen yang ingin diulang', 'Tambahkan foto, tempat, dan hingga tiga momen. Isi yang kamu punya saja.'],
  ['Story Details', 'Yang paling terasa seperti kalian', 'Beberapa kalimat pendek sudah cukup. Pilih contoh jika bingung.'],
  ['Video & Music', 'Video dan lagu kalian', 'Upload video kenangan lebih dulu, lalu pilih lagu yang menemani ceritanya.'],
  ['Review', 'Lihat cerita lengkapmu', 'Cek hasilnya dari awal sampai akhir.'],
  ['Finish', 'Siap dibagikan', 'Lihat gift lengkapmu dan salin link setelah dipublikasikan.'],
];
const STEP_PREVIEW = ['opening', 'gallery', 'phrase', 'video', 'summary', 'opening'];
const STEP_CARD = ['Cerita tentang siapa?', 'gallery', 'phrase', 'video', 'summary', 'finish'];
const DRAFT_KEY = 'customer-preview-v1';
const base = structuredClone(fixtures[new URLSearchParams(location.search).get('mode') === 'crush' ? 'crush' : 'couple']);
let draft = structuredClone(base), step = 0, database, saveTimer, previewTimer, previewReady = false;
let studioAccess = null, remoteSaveQueue = Promise.resolve();
let musicCatalog = [], pendingDelete = null;
const sampleAudio = new Audio();
let selectedScene = 'opening';
let selectedCardKey = STEP_CARD[0];
const mediaUrls = new Map();
const localMedia = new Map();
const reference = id => `local-media:${id}`;
const safe = value => escapeHtml(value ?? '');
const at = path => path.split('.').reduce((value, key) => value?.[key], draft);
function set(path, value) {
  const keys = path.split('.');
  let target = draft;
  for (const key of keys.slice(0, -1)) target = target[key];
  target[keys.at(-1)] = value;
  queueSave(); queuePreview();
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('us-replayed-studio', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts');
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function dbGet(store, key) {
  return new Promise((resolve, reject) => {
    const request = database.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function dbPut(store, key, value) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store, 'readwrite');
    transaction.objectStore(store).put(value, key);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}
function dbAll(store) {
  return new Promise((resolve, reject) => {
    const request = database.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveNow() {
  clearTimeout(saveTimer);
  try {
    if (studioAccess) {
      const snapshot = structuredClone(draft);
      delete snapshot.publishedUrl;
      remoteSaveQueue = remoteSaveQueue.catch(() => {}).then(() => studioRequest('', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot) }));
      await remoteSaveQueue;
      $('#save-status').textContent = 'Draft tersimpan di Studio';
    } else {
      await dbPut('drafts', DRAFT_KEY, structuredClone(draft));
      $('#save-status').textContent = 'Draft tersimpan di browser ini';
    }
    return true;
  } catch {
    $('#save-status').textContent = 'Draft belum tersimpan. Cek koneksi lalu simpan lagi.';
    return false;
  }
}
function apiOrigin() { return (new URLSearchParams(location.search).get('api') || window.US_REPLAYED_API_ORIGIN || '').replace(/\/$/, ''); }
async function studioRequest(path, options = {}) {
  const response = await fetch(`${apiOrigin()}/studio/${studioAccess.id}${path}`, { ...options, headers: { authorization: `Bearer ${studioAccess.token}`, ...options.headers } });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Studio belum dapat terhubung.');
  return data;
}
async function uploadRemote(blob) {
  const data = await studioRequest('/media', { method: 'POST', headers: { 'content-type': blob.type }, body: blob });
  return data.url;
}
async function storeImage(file) {
  const data = await imageData(file);
  return studioAccess ? uploadRemote(await (await fetch(data)).blob()) : data;
}
async function storePoster(data) {
  return studioAccess ? uploadRemote(await (await fetch(data)).blob()) : data;
}
function queueSave() {
  $('#save-status').textContent = 'Menyimpan…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 450);
}
function materialize(value) {
  if (typeof value === 'string') return value.startsWith('local-media:') ? mediaUrls.get(value.slice(12)) || '' : value;
  if (Array.isArray(value)) return value.map(materialize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, materialize(entry)]));
  return value;
}
function queuePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(sendPreview, 150); }
const sceneName = id => id === 'opening' ? 'Opening · Foto sampul' : SCENES.find(scene => scene.id === id)?.label || 'Gift';
function sceneStatus(id) {
  if (id === 'opening') return 'AKTIF DI GIFT';
  if (draft.enabledScenes[id] === false) return 'DIMATIKAN · CONTOH';
  if (!activeScenes(draft).some(scene => scene.id === id)) return 'BELUM DIISI · CONTOH';
  return 'AKTIF DI GIFT';
}
function previewConfig(id) {
  const config = materialize(draft);
  if (id !== 'opening') config.enabledScenes[id] = true;
  if (id === 'topPlaces' && !config.topPlaces.length) config.topPlaces = structuredClone(base.topPlaces);
  if (id === 'video' && !config.videos.length) config.videos = structuredClone(base.videos);
  if (id === 'soundtrack' && !config.musicTracks.length) config.musicTracks = structuredClone(base.musicTracks);
  return config;
}
function updatePreviewContext() {
  $('#preview-current').textContent = sceneName(selectedScene);
  const status = sceneStatus(selectedScene);
  $('#preview-state').textContent = status;
  $('#preview-state').classList.toggle('preview-state-off', status !== 'AKTIF DI GIFT');
  $('#mobile-preview').setAttribute('aria-label', `Lihat ${sceneName(selectedScene)}`);
  document.querySelectorAll('[data-card-key]').forEach(card => card.classList.toggle('is-editing', card.dataset.cardKey === selectedCardKey));
}
function sendPreview() {
  if (previewReady) {
    const frame = $('#live-preview').contentWindow;
    frame?.postMessage({ type: 'us-replayed:preview', config: previewConfig(selectedScene) }, location.origin);
    frame?.postMessage({ type: 'us-replayed:focus', scene: selectedScene }, location.origin);
  }
  $('#scene-total').textContent = `${activeScenes(draft).length} SCENES`;
  updatePreviewContext();
}
function selectScene(id, openOnMobile = false, cardKey = id) {
  selectedScene = id;
  selectedCardKey = cardKey;
  updatePreviewContext();
  sendPreview();
  if (openOnMobile && matchMedia('(max-width: 820px)').matches) openScenePreview(id);
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.data?.type !== 'us-replayed:ready') return;
  if (event.source === $('#live-preview').contentWindow) { previewReady = true; sendPreview(); }
});

function field(label, path, options = {}) {
  const { type = 'text', placeholder = '', hint = '', max = 140, rows = 3, wordLimit = 0 } = options;
  const value = safe(at(path));
  const control = type === 'textarea'
    ? `<textarea class="textarea" data-path="${path}" maxlength="${max}" ${wordLimit ? `data-word-limit="${wordLimit}"` : ''} rows="${rows}" placeholder="${safe(placeholder)}">${value}</textarea>`
    : `<input class="input" data-path="${path}" type="${type}" value="${value}" ${type === 'text' ? `maxlength="${max}"` : ''} placeholder="${safe(placeholder)}">`;
  const words = String(at(path) || '').trim().match(/\S+/g)?.length || 0;
  return `<label class="field"><span class="field-title">${label}</span>${control}${wordLimit ? `<small class="word-counter">${words}/${wordLimit} kata</small>` : ''}${hint ? `<small class="field-hint">${hint}</small>` : ''}</label>`;
}
function switcher(id) {
  return `<label class="switch"><input type="checkbox" data-scene-toggle="${id}" ${draft.enabledScenes[id] !== false ? 'checked' : ''} aria-label="Tampilkan ${safe(SCENES.find(scene => scene.id === id)?.label)}"><span class="switch-track"></span></label>`;
}
function card(id, title, description, content, featured = false, collapsed = false, previewId = id || 'opening') {
  const on = !id || draft.enabledScenes[id] !== false;
  const sample = sceneStatus(previewId) !== 'AKTIF DI GIFT';
  const header = `<div class="card-head"><div><span class="card-number">${id ? `SCENE · ${String(SCENES.findIndex(scene => scene.id === id) + 1).padStart(2, '0')}${on ? '' : ' · DIMATIKAN'}` : 'YOUR STORY'}</span><h3>${title}${collapsed ? '<span class="expand-arrow" aria-hidden="true">⌄</span>' : ''}</h3><p>${description}</p></div><div class="card-actions"><button class="card-preview-button" type="button" data-preview-scene="${previewId}">${sample ? 'Lihat contoh' : 'Lihat hasil'} <span>↗</span></button>${id ? switcher(id) : ''}</div></div>`;
  const body = `<div class="card-content ${on ? '' : 'is-off'}">${content}</div>${on ? '' : '<p class="off-note">Section ini disembunyikan. Isinya tetap tersimpan jika kamu nyalakan lagi.</p>'}`;
  return collapsed ? `<details class="form-card ${featured ? 'featured' : ''}" data-scene-card="${id || ''}" data-preview-id="${previewId}" data-card-key="${id || title}"><summary>${header}</summary>${body}</details>` : `<section class="form-card ${featured ? 'featured' : ''}" data-scene-card="${id || ''}" data-preview-id="${previewId}" data-card-key="${id || title}">${header}${body}</section>`;
}
function sceneRow(id) {
  const scene = SCENES.find(item => item.id === id);
  return `<div class="scene-row ${draft.enabledScenes[id] === false ? 'off' : ''}" data-preview-id="${id}" data-card-key="${id}"><div><strong>${safe(scene.label)}</strong><small>${draft.enabledScenes[id] === false ? 'Disembunyikan dari gift' : id === 'summary' || id === 'year' ? 'Dibuat otomatis dari tanggal dan isianmu' : 'Ikut cerita saat dinyalakan'}</small></div><div class="scene-row-actions"><button class="scene-preview-button" type="button" data-preview-scene="${id}" aria-label="Lihat contoh ${safe(scene.label)}">↗</button>${switcher(id)}</div></div>`;
}
function head() {
  return `<div class="step-head"><span class="step-eyebrow">STEP ${String(step + 1).padStart(2, '0')} / 06</span><h2>${STEPS[step][1]}</h2><p>${STEPS[step][2]}</p></div>`;
}
function upload(label, kind, sub, multiple = false, target = '') {
  const accept = kind.startsWith('video') ? 'video/mp4' : kind === 'music' ? 'audio/mpeg,audio/mp4,.mp3,.m4a' : 'image/*';
  return `<label class="upload-zone"><input data-upload="${kind}" ${target ? `data-upload-target="${target}"` : ''} type="file" accept="${accept}" ${multiple ? 'multiple' : ''}><span class="upload-icon">＋</span><span><strong>${label}</strong><small>${sub}</small></span></label>`;
}
function imageSelect(label, path) {
  const photos = [draft.cover, ...(draft.photos || [])].filter(Boolean);
  const selected = at(path);
  const custom = selected && !photos.includes(selected);
  return `<div class="image-picker"><label class="field"><span class="field-title">${label}</span><select class="select" data-photo-target="${path}">${photos.map((src, index) => `<option value="${index}" ${selected === src ? 'selected' : ''}>${index === 0 ? 'Foto sampul' : `Foto ${index}`}</option>`).join('')}${custom ? '<option value="custom" selected>Foto khusus section ini</option>' : ''}</select></label>${upload('Atau upload foto baru', 'section-photo', 'Foto ini hanya dipakai di bagian ini', false, path)}</div>`;
}
function mediaGrid() {
  return `<div class="media-grid">${(draft.photos || []).map((src, index) => `<div class="media-thumb"><img src="${safe(materialize(src))}" alt="Foto ${index + 1}"><span>${String(index + 1).padStart(2, '0')}</span><button type="button" data-remove-photo="${index}" aria-label="Hapus foto ${index + 1}">×</button></div>`).join('')}</div>`;
}
function aboutStep() {
  const modeChoices = ['couple', 'crush'].map(mode => `<label class="choice"><input type="radio" name="mode" value="${mode}" ${draft.mode === mode ? 'checked' : ''}><span>${mode === 'couple' ? '♥ Couple' : '✳ Crush'}</span></label>`).join('');
  return head() + card(null, 'Cerita tentang siapa?', 'Cukup isi nama dan kapan kisah kalian dimulai. Ini yang muncul di awal gift.', `<div class="field"><span class="field-title">Hubungan kalian</span><div class="choice-row">${modeChoices}</div></div><div class="grid-two">${field('Nama kamu', 'from', { placeholder: 'Contoh: Arga', max: 35 })}${field('Nama dia', 'to', { placeholder: 'Contoh: Nara', max: 35 })}</div>${field(draft.mode === 'couple' ? 'Tanggal jadian' : 'Pertama dekat sejak', 'startDate', { type: 'date', hint: 'Hari & menit bersama dihitung otomatis sampai sekarang.' })}`, true)
    + card(null, 'Foto sampul', 'Satu foto utama yang pertama dilihat penerima.', `${upload('Pilih foto sampul', 'cover', 'JPG, PNG, atau WebP. Foto otomatis diperkecil agar ringan.')}<div class="media-grid"><div class="media-thumb"><img src="${safe(materialize(draft.cover))}" alt="Foto sampul saat ini"><span>COVER</span></div></div><div class="mini-divider"></div>${field('Judul opening', 'sectionCopy.opening.title', { placeholder: "{to}, this one's for you.", hint: 'Gunakan {to} untuk otomatis menulis nama penerima.' })}${field('Kalimat singkat di cover', 'sectionCopy.opening.hint', { placeholder: 'A little bit of us…' })}`)
    + card(null, 'Kunci cerita? Opsional.', 'Kalau ingin lebih personal, aktifkan password. Demo bisa tetap dibuka tanpa kunci.', `<label class="switch"><input type="checkbox" data-access-toggle ${draft.access.enabled ? 'checked' : ''}><span class="switch-track"></span><span>Gunakan password</span></label><div class="access-fields" ${draft.access.enabled ? '' : 'hidden'}><div class="mini-divider"></div>${field('Password', 'access.password', { placeholder: 'Tulis kata yang kalian ingat' })}${field('Hint untuk penerima', 'access.hint', { placeholder: 'Contoh: Makanan kesukaan aku?' })}</div>`)
    + card(null, 'Scene pembuka & penutup', 'Ini dibuat otomatis. Buka hanya jika kamu ingin mengatur section.', `<div class="scene-list">${['intro', 'year', 'person', 'summary', 'outro'].map(sceneRow).join('')}</div>`, false, true);
}
function momentsStep() {
  const places = (draft.topPlaces || []).map((place, index) => `<div class="repeat-item"><div class="repeat-title"><span>TOP PLACE ${index + 1}</span><button class="mini-button" type="button" data-remove-place="${index}">Hapus</button></div>${field('Nama tempat', `topPlaces.${index}.name`, { placeholder: 'Contoh: Kedai kopi kita' })}${imageSelect('Pilih foto', `topPlaces.${index}.image`)}</div>`).join('');
  const moments = (draft.moments || []).map((moment, index) => `<div class="repeat-item"><div class="repeat-title"><span>MOMENT ${index + 1}</span><button class="mini-button" type="button" data-remove-moment="${index}">Hapus</button></div>${field('Judul', `moments.${index}.title`, { placeholder: 'Our first coffee' })}${field('Cerita satu kalimat', `moments.${index}.note`, { placeholder: 'Kenapa hari itu spesial?', max: 125 })}${imageSelect('Pilih foto', `moments.${index}.image`)}</div>`).join('');
  return head() + card('gallery', 'Camera roll kalian', 'Masukkan beberapa foto. Delapan foto akan membuat galeri terasa penuh.', `${upload('Tambahkan foto', 'photos', 'Bisa pilih banyak sekaligus · maksimal 12 foto', true)}${mediaGrid()}<p class="helper-note">Tip: foto candid dan tempat favorit akan membuat recap terasa lebih personal.</p>`, true)
    + card('place', 'Our favorite place', 'Satu tempat yang selalu terasa seperti kalian.', `${field('Nama tempat', 'favoritePlace.name', { placeholder: 'Our sunrise spot' })}<div class="grid-two">${field('Kota / lokasi', 'favoritePlace.city', { placeholder: 'Bromo, Jawa Timur' })}${imageSelect('Foto tempat', 'favoritePlace.image')}</div>${field('Kenapa tempat ini?', 'favoritePlace.note', { type: 'textarea', placeholder: 'Satu kalimat saja cukup.', max: 130, wordLimit: 18, hint: 'Singkat agar tetap terbaca di foto.' })}`)
    + card('topPlaces', 'Top places', 'Opsional · reveal card untuk tempat favorit lain.', `${places}<button type="button" class="mini-button" data-add-place ${draft.topPlaces.length >= 5 ? 'disabled' : ''}>＋ Tambah tempat</button>`, false, true)
    + card('moments', 'Greatest hits', 'Pilih hingga tiga momen. Urutannya mengikuti yang kamu tulis di sini.', `${moments}<button type="button" class="mini-button" data-add-moment ${draft.moments.length >= 3 ? 'disabled' : ''}>＋ Tambah momen</button>`)
    + card('galleryTwo', 'Galeri kedua', 'Komposisi lain dari foto yang sama. Tidak perlu upload ulang.', '<p class="muted">Foto dari Camera Roll akan ditampilkan dengan animasi berbeda.</p>', false, true)
    + card('photo', 'Foto favorit', 'Pilih satu foto yang ingin kamu beri kalimat khusus.', `${imageSelect('Foto pilihan', 'favoritePhoto.image')}${field('Kalimat di bawah foto', 'favoritePhoto.caption', { type: 'textarea', placeholder: 'Kenapa foto ini spesial?', max: 180 })}`, false, true)
    + card('timeline', 'Our timeline', 'Opsional · tulis kapan momen itu terjadi tanpa memilih tanggal persis.', `<p class="muted">Judul dan foto diambil dari Greatest Hits.</p>${draft.moments.map((moment, index) => field(`Kapan ${moment.title || `momen ${index + 1}`}?`, `timelinePeriods.${index}`, { placeholder: 'Contoh: April 2024', max: 40, hint: 'Boleh dikosongkan.' })).join('')}`, false, true)
    + '<div class="video-callout"><span class="video-callout-icon">▶</span><div><strong>Punya video kenangan?</strong><small>Upload hingga 3 video pada langkah berikutnya.</small></div><button type="button" class="mini-button" data-jump-video>Upload video ↗</button></div>';
}
function storyStep() {
  const suggestions = draft.mode === 'crush' ? ['Besok ketemu lagi?', 'Kita ngobrol sebentar?', 'Kopi lagi kapan?'] : ['Udah sampai rumah?', 'Cerita lagi ya?', 'Aku di sini.'];
  return head() + card('phrase', 'Kalimat yang paling sering terulang', 'Satu kalimat kecil yang cuma kalian mengerti.', `<div class="chip-list">${suggestions.map(text => `<button class="chip" type="button" data-suggest="phrase" data-value="${safe(text)}">${safe(text)}</button>`).join('')}</div><div class="mini-divider"></div>${field('Kalimat kalian', 'phrase', { placeholder: 'Tulis versi kalian sendiri', max: 80 })}`, true)
    + card('littleThings', 'The little things', 'Tiga kebiasaan kecil yang bikin dia terasa spesial.', `${[0, 1, 2].map(index => field(`Hal kecil ${index + 1}`, `littleThings.${index}`, { placeholder: 'Contoh: chat random di tengah hari', max: 100 })).join('')}`)
    + card('message', 'Pesan terakhir', 'Boleh singkat. Tulis seperti kamu sedang bicara langsung dengannya.', `<div class="chip-list"><button class="chip" type="button" data-message-template="soft">Contoh yang hangat</button><button class="chip" type="button" data-message-template="playful">Contoh yang santai</button></div><div class="mini-divider"></div>${field('Pesanmu', 'message', { type: 'textarea', rows: 7, max: 430, wordLimit: 55, placeholder: 'Tahun ini jadi lebih berarti karena…', hint: 'Maksimal 55 kata agar signature tetap terlihat.' })}<p class="helper-note">Contoh hanya untuk memulai. Kamu bisa mengubah semua kata sebelum gift dibagikan.</p>`)
    + card(null, 'Vibe cerita kalian', 'Satu kata yang muncul di ringkasan akhir.', `${field('Vibe', 'topGenre', { placeholder: 'Soft love songs', max: 45 })}`, false, false, 'summary');
}
function mediaStep() {
  const tracks = (draft.musicTracks || []).map((track, index) => `<div class="repeat-item"><div class="repeat-title"><span>${index === 0 ? 'OUR SONG · ' : `TRACK ${index + 1} · `}${safe(track.title)}</span><button class="mini-button" type="button" data-remove-track="${index}">Hapus</button></div><p class="muted">${safe(track.artist)}${index === 0 ? ' · lagu pertama tampil di ringkasan' : ''}</p></div>`).join('');
  const videos = (draft.videos || []).map((video, index) => `<div class="repeat-item"><div class="repeat-title"><span>VIDEO ${index + 1}</span><button class="mini-button" type="button" data-remove-video="${index}">Hapus</button></div><div class="video-item"><img class="video-poster" src="${safe(materialize(video.poster || draft.cover))}" alt="Poster video ${index + 1}"><div><strong>${safe(video.title)}</strong><p class="muted">${video.src?.startsWith('local-media:') ? 'Video kamu tersimpan di browser ini.' : 'Video contoh. Ganti dengan videomu.'}</p>${upload('Ganti video ini', 'video-replace', 'MP4 · 15 detik · 20 MB', false, String(index))}</div></div><div class="grid-two">${field('Judul video', `videos.${index}.title`, { placeholder: 'That sunset' })}${field('Caption singkat', `videos.${index}.caption`, { placeholder: 'Kenangan kecil kita', max: 130 })}</div></div>`).join('');
  return head() + card('video', 'Moving memories · Video', 'Video akan berjalan otomatis saat section ini dibuka. Maksimal 3 klip, 15 detik dan 20 MB per klip.', `${draft.videos.length < 3 ? upload('Upload video MP4', 'video', 'Maksimal 3 video · masing-masing 15 detik / 20 MB') : '<p class="helper-note">Sudah ada 3 video. Hapus atau ganti salah satunya untuk memakai videomu.</p>'}${videos}<p class="helper-note">Video contoh tetap tampil sampai kamu mengganti atau menghapusnya.</p>`, true)
    + card('soundtrack', 'Soundtrack of our year', 'Lagu pertama adalah Our Song. Cari lagu dari katalog dan dengarkan sebelum memilih.', `${tracks}<div class="small-heading">Katalog lagu</div><input id="music-search" class="input" type="search" placeholder="Cari judul atau penyanyi…" aria-label="Cari lagu"><div id="music-results" class="music-results"></div><div class="mini-divider"></div>${upload('Upload lagumu sendiri', 'music', 'MP3 atau M4A · maksimal 10 MB')}`);
}
function renderMusicResults(query = '') {
  const results = $('#music-results'); if (!results) return;
  const term = query.trim().toLocaleLowerCase();
  const matches = musicCatalog.filter(track => `${track.title} ${track.artist}`.toLocaleLowerCase().includes(term)).slice(0, 16);
  results.innerHTML = matches.length ? matches.map(track => `<div class="music-result"><img src="${safe(track.coverUrl)}" alt="" loading="lazy"><div><strong>${safe(track.title)}</strong><small>${safe(track.artist)}</small></div><button type="button" class="mini-button" data-preview-song="${safe(track.id)}" aria-label="Dengarkan ${safe(track.title)}">${sampleAudio.src === track.audioUrl && !sampleAudio.paused ? 'Ⅱ' : '▶'}</button><button type="button" class="mini-button" data-add-song="${safe(track.id)}" ${draft.musicTracks.some(item => item.url === track.audioUrl) ? 'disabled' : ''}>Pilih</button></div>`).join('') : '<p class="muted">Lagu tidak ditemukan.</p>';
}
function reviewStep() {
  const active = activeScenes(draft).length;
  const warning = !draft.from.trim() || !draft.to.trim() || !draft.cover || !active;
  return head() + `<div class="review-card"><strong>${active} scenes ready to replay.</strong><p>${safe(draft.from)} → ${safe(draft.to)} · ${relationshipDays(draft).toLocaleString('id-ID')} hari · ${relationshipMinutes(draft).toLocaleString('id-ID')} menit</p></div><div class="review-actions"><button type="button" class="button-primary" data-full-preview>▶ Preview seluruh gift</button><button type="button" class="button-secondary" data-save-now>Simpan draft</button>${studioAccess ? `<button type="button" class="button-primary" data-publish-gift>${draft.publishedUrl ? 'Perbarui gift ↗' : 'Terbitkan gift ↗'}</button>` : ''}</div>${warning ? '<p class="review-note">Isi nama, foto sampul, dan aktifkan minimal satu scene sebelum nanti dipublikasikan.</p>' : ''}<section class="form-card"><div class="card-head"><div><span class="card-number">MAKE IT YOURS</span><h3>Pilih scene yang tampil</h3><p>Matikan apa pun yang terasa tidak cocok. Isinya tetap tersimpan.</p></div></div><div class="scene-list">${SCENES.map(scene => sceneRow(scene.id)).join('')}</div></section>${studioAccess ? '' : '<p class="review-note">Ini preview lokal. Link publik tersedia lewat Magic Studio Link setelah pesanan dan Worker terhubung.</p>'}`;
}
function finishStep() {
  const published = /^https:\/\//.test(draft.publishedUrl || '');
  return head() + `<section class="finish-card" data-card-key="finish"><div class="finish-art"><span class="finish-vinyl">u<span>↗</span></span><div class="finish-wave"></div></div><span class="finish-kicker">YOUR REPLAY IS ${published ? 'READY' : 'ALMOST READY'}</span><h3>${safe(draft.to || 'Cerita kalian')},<br>this one's for you.</h3><p>${published ? 'Gift kamu siap dibagikan. Buka untuk melihat hasilnya dari awal.' : 'Preview lengkapnya sudah bisa kamu lihat. Link dan QR untuk dibagikan muncul setelah gift diterbitkan.'}</p><div class="finish-actions"><button type="button" class="button-primary" data-full-preview>▶ Preview full gift</button>${studioAccess ? `<button type="button" class="button-primary" data-publish-gift>${published ? 'Perbarui gift ↗' : 'Terbitkan gift ↗'}</button>` : '<button type="button" class="button-secondary" data-save-now>Simpan draft</button>'}</div></section>
    <section class="finish-share" aria-label="Kartu gift untuk dibagikan"><div class="share-heading"><div><span class="small-heading">YOUR SHARE CARD</span><h3>Satu kartu untuk cerita kalian.</h3><p>Foto sampul, QR, dan link gift dalam satu gambar siap kirim.</p></div><span class="share-format">4:5 · PNG</span></div><canvas id="share-card-canvas" width="1080" height="1350" role="img" aria-label="Preview kartu Us, Replayed dengan foto sampul, QR dan link gift"></canvas><div id="gift-qr" class="qr-source" aria-hidden="true"></div><button type="button" class="button-primary share-download" data-download-card ${published ? '' : 'disabled'}>↓ Download kartu PNG</button><div class="finish-link"><span class="small-heading">LINK GIFT KAMU</span>${published ? `<input class="input" readonly value="${safe(draft.publishedUrl)}" aria-label="Link gift"><div class="finish-actions"><button type="button" class="button-secondary" data-copy-gift>Salin link</button><button type="button" class="button-secondary" data-open-gift>Buka gift ↗</button></div>` : '<div class="link-placeholder">Link muncul setelah dipublikasikan</div><button type="button" class="button-secondary" disabled>Salin link</button>'}<p>Foto pada preview WhatsApp mengikuti sampul gift yang diterbitkan.</p></div></section>`;
}
function drawCover(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const sw = width / scale, sh = height / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, width, height);
}
function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let line = '', lines = 0;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++; line = word;
      if (lines >= maxLines - 1) break;
    } else line = next;
  }
  if (line) ctx.fillText(line, x, y + lines * lineHeight, maxWidth);
}
async function loadCardImage(source) {
  if (!source) return null;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = source;
  try { await image.decode(); return image; } catch { return null; }
}
async function renderShareCard() {
  const canvas = $('#share-card-canvas');
  if (!canvas) return false;
  const ctx = canvas.getContext('2d');
  const publishedUrl = /^https:\/\//.test(draft.publishedUrl || '') ? draft.publishedUrl : '';
  const [cover] = await Promise.all([loadCardImage(materialize(draft.cover)), document.fonts.ready]);
  if (!canvas.isConnected) return false;
  const qr = publishedUrl ? $('#gift-qr canvas') : null;
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, '#272042'); gradient.addColorStop(.48, '#0d1320'); gradient.addColorStop(1, '#0b1015');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = '#c6ff79'; ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) { ctx.globalAlpha = .14 - i * .017; ctx.beginPath(); ctx.ellipse(960, 125, 310 + i * 62, 205 + i * 52, -.3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#c6ff79'; ctx.font = '72px ReplayDisplay'; ctx.fillText('us, replayed.', 64, 92);
  ctx.fillStyle = '#9cf0e4'; ctx.font = '700 26px ReplayText'; ctx.fillText('YOUR STORY · YOUR REPLAY', 66, 126);
  ctx.textAlign = 'right'; ctx.fillStyle = '#f7f5f1'; ctx.font = '700 27px ReplayText'; ctx.fillText(String(draft.year || new Date().getFullYear()), 1014, 94); ctx.textAlign = 'left';
  ctx.save(); ctx.beginPath(); ctx.roundRect(56, 174, 968, 620, 38); ctx.clip();
  ctx.fillStyle = '#253245'; ctx.fillRect(56, 174, 968, 620);
  if (cover) drawCover(ctx, cover, 56, 174, 968, 620);
  const shade = ctx.createLinearGradient(0, 360, 0, 805); shade.addColorStop(0, '#080c1300'); shade.addColorStop(1, '#080c13e8');
  ctx.fillStyle = shade; ctx.fillRect(56, 174, 968, 620); ctx.restore();
  ctx.fillStyle = '#c6ff79'; ctx.font = '700 26px ReplayText'; ctx.fillText('MADE JUST FOR YOU', 91, 673);
  ctx.fillStyle = '#fff'; ctx.font = '64px ReplayDisplay'; drawWrappedText(ctx, `${draft.to || 'Cerita kalian'}, this one's for you.`, 90, 743, 910, 64);
  ctx.fillStyle = '#9cf0e4'; ctx.font = '700 26px ReplayText'; ctx.fillText('SCAN THE CODE. PLAY IT BACK.', 67, 858);
  ctx.fillStyle = '#151d28'; ctx.beginPath(); ctx.roundRect(56, 882, 968, 386, 38); ctx.fill();
  ctx.strokeStyle = '#c6ff7955'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c6ff79'; ctx.beginPath(); ctx.roundRect(86, 923, 268, 268, 28); ctx.fill();
  if (qr) ctx.drawImage(qr, 108, 945, 224, 224);
  else { ctx.fillStyle = '#192126'; ctx.font = '96px ReplayDisplay'; ctx.fillText('u↗', 145, 1090); }
  ctx.fillStyle = '#9cf0e4'; ctx.font = '700 25px ReplayText'; ctx.fillText(publishedUrl ? 'OPEN YOUR REPLAY' : 'READY TO SHARE SOON', 391, 962);
  ctx.fillStyle = '#fff'; ctx.font = '51px ReplayDisplay'; drawWrappedText(ctx, draft.to || 'Our replay', 390, 1032, 578, 54);
  const url = publishedUrl ? new URL(publishedUrl) : null;
  ctx.fillStyle = '#c6ff79'; ctx.font = '700 25px ReplayText';
  ctx.fillText(url?.hostname || 'Link muncul setelah publish', 391, 1125, 585);
  if (url) { ctx.fillStyle = '#c5cad3'; ctx.font = '25px ReplayText'; ctx.fillText(url.pathname, 391, 1163, 585); }
  ctx.fillStyle = '#929da7'; ctx.font = '700 23px ReplayText'; ctx.fillText(`FROM ${draft.from || 'SOMEONE SPECIAL'}`, 88, 1230, 880);
  ctx.fillStyle = '#858d9b'; ctx.font = '700 22px ReplayText'; ctx.fillText('US, REPLAYED · A STORY WORTH REPLAYING', 67, 1322);
  return Boolean(publishedUrl && cover && qr);
}
function render() {
  const previousScroll = window.scrollY;
  const openCards = new Set([...document.querySelectorAll('#editor-content details.form-card[open]')].map(card => card.dataset.cardKey));
  const anchor = [...document.querySelectorAll('#editor-content > .form-card')].find(card => {
    const rect = card.getBoundingClientRect();
    return rect.bottom > 90 && rect.top < innerHeight - 80;
  });
  const anchorKey = anchor?.dataset.cardKey;
  const anchorTop = anchor?.getBoundingClientRect().top;
  $('#steps').innerHTML = STEPS.map(([name], index) => `<button type="button" class="step-tab ${index === step ? 'active' : index < step ? 'done' : ''}" data-step="${index}" ${index === step ? 'aria-current="step"' : ''}><span>${index < step ? '✓' : String(index + 1).padStart(2, '0')}</span>${name}</button>`).join('');
  $('#editor-content').innerHTML = [aboutStep, momentsStep, storyStep, mediaStep, reviewStep, finishStep][step]();
  for (const card of document.querySelectorAll('#editor-content details.form-card')) if (openCards.has(card.dataset.cardKey)) card.open = true;
  if (step === 5) {
    if (/^https:\/\//.test(draft.publishedUrl || '') && window.QRCode) new window.QRCode($('#gift-qr'), { text: draft.publishedUrl, width: 224, height: 224, colorDark: '#192126', colorLight: '#c6ff79', correctLevel: window.QRCode.CorrectLevel.H });
    renderShareCard().then(ready => { if ($('#share-card-canvas')) $('[data-download-card]').disabled = !ready; });
  }
  if (step === 3) renderMusicResults();
  $('#back-step').disabled = step === 0;
  $('#next-step').hidden = step === STEPS.length - 1;
  $('#step-count').textContent = `${step + 1} dari ${STEPS.length}`;
  const activeTab = $('#steps .active');
  if (activeTab) $('#steps').scrollLeft = activeTab.offsetLeft - ($('#steps').clientWidth - activeTab.clientWidth) / 2;
  $('#scene-total').textContent = `${activeScenes(draft).length} SCENES`;
  updatePreviewContext();
  $('.studio-footnote').textContent = studioAccess
    ? 'Perubahan tersimpan di Worker. Simpan alamat lengkap Studio ini untuk membuka gift lagi kapan pun.'
    : 'Ini draft demo di browser. Link dan QR gift tersedia setelah kamu membuka Magic Studio Link.';
  const nextAnchor = [...document.querySelectorAll('#editor-content > .form-card')].find(card => card.dataset.cardKey === anchorKey);
  if (nextAnchor && Number.isFinite(anchorTop)) window.scrollBy(0, nextAnchor.getBoundingClientRect().top - anchorTop);
  else window.scrollTo(0, previousScroll);
}
function goStep(index) { step = Math.max(0, Math.min(STEPS.length - 1, index)); selectedScene = STEP_PREVIEW[step]; selectedCardKey = STEP_CARD[step]; $('#upload-feedback').hidden = true; sampleAudio.pause(); render(); sendPreview(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function toggleScene(id, checked) {
  draft.enabledScenes[id] = checked;
  if (!activeScenes(draft).length) { draft.enabledScenes[id] = true; $('#save-status').textContent = 'Minimal satu scene harus tampil'; render(); return; }
  queueSave(); queuePreview(); render();
}
async function imageData(file) {
  if (!file.type.startsWith('image/')) throw Error('Pilih file gambar.');
  if (file.size > 15 * 1024 * 1024) throw Error('Foto maksimal 15 MB.');
  let bitmap, temporaryUrl;
  if ('createImageBitmap' in window) bitmap = await createImageBitmap(file);
  else {
    temporaryUrl = URL.createObjectURL(file);
    bitmap = new Image(); bitmap.src = temporaryUrl;
    await bitmap.decode();
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.(); if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
  return canvas.toDataURL('image/jpeg', .82);
}
async function posterFromVideo(file) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.muted = true; video.preload = 'metadata'; video.src = url;
  try {
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (video.duration > 15.05) throw Error('Video maksimal 15 detik.');
    video.currentTime = Math.min(.1, video.duration / 2);
    await new Promise((resolve, reject) => { video.onseeked = resolve; video.onerror = reject; });
    const canvas = document.createElement('canvas'); canvas.width = 360; canvas.height = 640;
    const context = canvas.getContext('2d');
    const scale = Math.max(360 / video.videoWidth, 640 / video.videoHeight);
    context.drawImage(video, (360 - video.videoWidth * scale) / 2, (640 - video.videoHeight * scale) / 2, video.videoWidth * scale, video.videoHeight * scale);
    return canvas.toDataURL('image/jpeg', .72);
  } finally { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
}
async function storeMedia(file) {
  if (studioAccess) return uploadRemote(file);
  const id = crypto.randomUUID();
  await dbPut('media', id, { id, blob: file });
  localMedia.set(id, file);
  mediaUrls.set(id, URL.createObjectURL(file));
  return reference(id);
}
async function handleUpload(input) {
  const files = [...input.files]; if (!files.length) return;
  const kind = input.dataset.upload;
  $('#upload-feedback').hidden = true;
  $('#save-status').textContent = 'Menyiapkan media…';
  try {
    if (kind === 'cover') set('cover', await storeImage(files[0]));
    if (kind === 'section-photo') set(input.dataset.uploadTarget, await storeImage(files[0]));
    if (kind === 'photos') {
      for (const file of files.slice(0, Math.max(0, 12 - draft.photos.length))) draft.photos.push(await storeImage(file));
      queueSave(); queuePreview();
    }
    if (kind === 'music') {
      const file = files[0];
      if (file.size > 10 * 1024 * 1024 || !(/audio\/mpeg|audio\/mp4/.test(file.type) || /\.(mp3|m4a)$/i.test(file.name))) throw Error('Pilih MP3/M4A maksimal 10 MB.');
      const url = await storeMedia(file);
      draft.musicTracks.push({ title: file.name.replace(/\.[^.]+$/, ''), artist: 'Lagu pilihanmu', url, cover: draft.cover });
      queueSave(); queuePreview();
    }
    if (kind === 'video' || kind === 'video-replace') {
      const file = files[0];
      if (file.size > 20 * 1024 * 1024 || !(/video\/mp4/.test(file.type) || /\.mp4$/i.test(file.name))) throw Error('Pilih MP4 maksimal 20 MB.');
      if (kind === 'video' && draft.videos.length >= 3) throw Error('Maksimal tiga video.');
      const poster = await storePoster(await posterFromVideo(file));
      const src = await storeMedia(file);
      const index = Number(input.dataset.uploadTarget);
      const previous = kind === 'video-replace' ? draft.videos[index] : null;
      const item = { src, poster, title: previous?.title || file.name.replace(/\.[^.]+$/, ''), caption: previous?.caption || 'Momen yang ingin kita ulang.', hasAudio: true };
      if (kind === 'video-replace' && previous) draft.videos[index] = item;
      else draft.videos.push(item);
      queueSave(); queuePreview();
    }
    render();
  } catch (error) {
    const message = error.message || 'Media belum bisa ditambahkan.';
    $('#save-status').textContent = message;
    $('#upload-feedback').textContent = message;
    $('#upload-feedback').hidden = false;
    input.value = '';
  }
}
function openScenePreview(id) {
  const modal = $('#preview-modal');
  modal.hidden = false; document.body.style.overflow = 'hidden';
  $('#modal-title').textContent = sceneName(id);
  $('#modal-status').textContent = sceneStatus(id) === 'AKTIF DI GIFT' ? 'Ini yang akan terlihat di gift' : 'Contoh saja · bagian ini belum tampil di gift';
  const iframe = $('#full-preview');
  iframe.onload = () => {
    iframe.contentWindow?.postMessage({ type: 'us-replayed:preview', config: previewConfig(id) }, location.origin);
    iframe.contentWindow?.postMessage({ type: 'us-replayed:focus', scene: id }, location.origin);
  };
  iframe.src = `./index.html?studio-preview=1&t=${Date.now()}`;
}
function openFullPreview() {
  const modal = $('#preview-modal');
  modal.hidden = false; document.body.style.overflow = 'hidden';
  $('#modal-title').textContent = 'Preview seluruh gift';
  $('#modal-status').textContent = 'Dari opening sampai ending';
  const iframe = $('#full-preview');
  iframe.onload = () => { iframe.contentWindow?.postMessage({ type: 'us-replayed:preview-full', config: materialize(draft) }, location.origin); };
  iframe.src = `./index.html?studio-full=1&t=${Date.now()}`;
}
function closeFullPreview() { $('#preview-modal').hidden = true; document.body.style.overflow = ''; $('#full-preview').src = 'about:blank'; }
document.addEventListener('input', event => {
  if (event.target.id === 'music-search') { renderMusicResults(event.target.value); return; }
  const path = event.target.dataset.path;
  if (path && event.target.type !== 'date') {
    const limit = Number(event.target.dataset.wordLimit || 0);
    if (limit) {
      const matches = [...event.target.value.matchAll(/\S+/g)];
      if (matches.length > limit) {
        const last = matches[limit - 1];
        event.target.value = event.target.value.slice(0, last.index + last[0].length);
      }
      event.target.closest('.field')?.querySelector('.word-counter')?.replaceChildren(document.createTextNode(`${event.target.value.trim().match(/\S+/g)?.length || 0}/${limit} kata`));
    }
    set(path, event.target.value);
  }
});
document.addEventListener('focusin', event => {
  const card = event.target.closest('.scene-row,[data-preview-id]');
  const id = card?.dataset.previewId;
  if (id && (id !== selectedScene || card.dataset.cardKey !== selectedCardKey)) selectScene(id, false, card.dataset.cardKey);
});
document.addEventListener('change', event => {
  const target = event.target;
  if (target.dataset.sceneToggle) { toggleScene(target.dataset.sceneToggle, target.checked); return; }
  if (target.dataset.accessToggle !== undefined) { draft.access.enabled = target.checked; queueSave(); queuePreview(); render(); return; }
  if (target.name === 'mode') {
    const previous = fixtures[draft.mode].sectionCopy;
    const selected = fixtures[target.value].sectionCopy;
    for (const id of ['year', 'phrase', 'person']) {
      for (const key of Object.keys(selected[id])) {
        if (draft.sectionCopy[id]?.[key] === previous[id]?.[key]) draft.sectionCopy[id][key] = selected[id][key];
      }
    }
    draft.mode = target.value;
    queueSave(); queuePreview(); render(); return;
  }
  if (target.dataset.photoTarget) {
    if (target.value === 'custom') return;
    const photos = [draft.cover, ...(draft.photos || [])].filter(Boolean);
    set(target.dataset.photoTarget, photos[Number(target.value)] || draft.cover); return;
  }
  if (target.dataset.path) { set(target.dataset.path, target.value); return; }
  if (target.dataset.upload) handleUpload(target);
});
document.addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return;
  const deleteKind = Object.keys(button.dataset).find(key => key.startsWith('remove'));
  if (deleteKind && button.dataset.confirmed !== 'true') {
    pendingDelete = button;
    const names = { removePhoto: 'foto', removePlace: 'tempat', removeMoment: 'momen', removeTrack: 'lagu', removeVideo: 'video' };
    $('#delete-title').textContent = `Hapus ${names[deleteKind] || 'bagian'} ini?`;
    $('#delete-dialog').showModal();
    return;
  }
  if (deleteKind) delete button.dataset.confirmed;
  if (button.dataset.previewScene) { event.preventDefault(); selectScene(button.dataset.previewScene, true, button.closest('[data-card-key]')?.dataset.cardKey); return; }
  if (button.dataset.jumpVideo !== undefined) { goStep(3); return; }
  if (button.dataset.step !== undefined) { goStep(Number(button.dataset.step)); return; }
  if (button.dataset.addPlace !== undefined) { draft.topPlaces.push({ name: '', image: draft.photos[0] || draft.cover }); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removePlace !== undefined) { draft.topPlaces.splice(Number(button.dataset.removePlace), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.addMoment !== undefined) { draft.moments.push({ title: '', note: '', image: draft.photos[0] || draft.cover }); draft.timelinePeriods.push(''); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeMoment !== undefined) { const index = Number(button.dataset.removeMoment); draft.moments.splice(index, 1); draft.timelinePeriods.splice(index, 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removePhoto !== undefined) { draft.photos.splice(Number(button.dataset.removePhoto), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeTrack !== undefined) { draft.musicTracks.splice(Number(button.dataset.removeTrack), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeVideo !== undefined) { draft.videos.splice(Number(button.dataset.removeVideo), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.addPreset !== undefined) {
    const available = base.musicTracks.filter(item => !draft.musicTracks.some(track => track.url === item.url));
    const track = available[Number(button.dataset.addPreset)]; if (track) draft.musicTracks.push(structuredClone(track));
    queueSave(); queuePreview(); render(); return;
  }
  if (button.dataset.previewSong !== undefined) {
    const track = musicCatalog.find(item => item.id === button.dataset.previewSong);
    if (!track) return;
    if (sampleAudio.src === track.audioUrl && !sampleAudio.paused) sampleAudio.pause();
    else { sampleAudio.src = track.audioUrl; sampleAudio.play().catch(() => { $('#upload-feedback').textContent = 'Lagu belum bisa diputar. Coba lagu lain.'; $('#upload-feedback').hidden = false; }); }
    renderMusicResults($('#music-search')?.value); return;
  }
  if (button.dataset.addSong !== undefined) {
    const track = musicCatalog.find(item => item.id === button.dataset.addSong);
    if (track && !draft.musicTracks.some(item => item.url === track.audioUrl)) {
      const localCover = base.musicTracks.find(item => item.url === track.audioUrl)?.cover;
      draft.musicTracks.push({ title: track.title, artist: track.artist, url: track.audioUrl, cover: localCover || track.coverUrl });
      queueSave(); queuePreview(); render();
    }
    return;
  }
  if (button.dataset.suggest) { set(button.dataset.suggest, button.dataset.value); render(); return; }
  if (button.dataset.messageTemplate) {
    const text = button.dataset.messageTemplate === 'soft' ? `Dari semua hal yang terjadi tahun ini, kenal kamu adalah salah satu yang paling ingin aku simpan. Terima kasih sudah hadir, bahkan di hari-hari yang biasa saja. Semoga kita punya lebih banyak cerita untuk diulang nanti.` : `Kalau tahun ini playlist, kamu pasti lagu yang paling sering aku putar. Makasih sudah bikin hari biasa jadi sedikit lebih seru. Tahun depan kita bikin cerita baru lagi, ya?`;
    set('message', text); render(); return;
  }
  if (button.dataset.fullPreview !== undefined) { openFullPreview(); return; }
  if (button.dataset.publishGift !== undefined && studioAccess) {
    button.disabled = true;
    $('#upload-feedback').hidden = true;
    try {
      if (!(await saveNow())) throw Error('Draft belum berhasil disimpan. Coba lagi.');
      const snapshot = structuredClone(draft);
      delete snapshot.publishedUrl;
      const result = await studioRequest('/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot) });
      draft.publishedUrl = result.url;
      goStep(5);
    } catch (error) {
      $('#upload-feedback').textContent = error.message || 'Gift belum dapat diterbitkan.';
      $('#upload-feedback').hidden = false;
      button.disabled = false;
    }
    return;
  }
  if (button.dataset.copyGift !== undefined && draft.publishedUrl) { navigator.clipboard.writeText(draft.publishedUrl).then(() => { button.textContent = 'Tersalin ✓'; }); return; }
  if (button.dataset.openGift !== undefined && draft.publishedUrl) { window.open(draft.publishedUrl, '_blank', 'noopener'); return; }
  if (button.dataset.downloadCard !== undefined && draft.publishedUrl) {
    button.disabled = true;
    try {
      if (!(await renderShareCard())) throw Error('Foto sampul atau QR belum dapat dimuat. Coba buka ulang langkah ini.');
      const canvas = $('#share-card-canvas');
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw Error('Kartu belum dapat dibuat. Coba lagi.');
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `us-replayed-${(draft.to || 'gift').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gift'}.png`;
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) { $('#upload-feedback').textContent = error.message; $('#upload-feedback').hidden = false; }
    finally { button.disabled = false; }
    return;
  }
  if (button.dataset.saveNow !== undefined) saveNow();
});
$('#back-step').addEventListener('click', () => goStep(step - 1));
$('#next-step').addEventListener('click', () => goStep(step + 1));
$('#open-full-preview').addEventListener('click', openFullPreview);
$('#mobile-preview').addEventListener('click', () => openScenePreview(selectedScene));
$('#close-preview').addEventListener('click', closeFullPreview);
$('#cancel-delete').addEventListener('click', () => { $('#delete-dialog').close(); pendingDelete = null; });
$('#confirm-delete').addEventListener('click', () => {
  const target = pendingDelete;
  $('#delete-dialog').close(); pendingDelete = null;
  if (target) { target.dataset.confirmed = 'true'; target.click(); }
});
$('#delete-dialog').addEventListener('close', () => { pendingDelete = null; });
sampleAudio.addEventListener('pause', () => renderMusicResults($('#music-search')?.value));
sampleAudio.addEventListener('ended', () => renderMusicResults($('#music-search')?.value));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#preview-modal').hidden) closeFullPreview(); });
const previewPhone = $('.phone');
const previewFrame = $('#live-preview');
function sizePreviewPhone() {
  previewFrame.style.transform = `scale(${previewPhone.clientWidth / 390})`;
}
new ResizeObserver(sizePreviewPhone).observe(previewPhone);
sizePreviewPhone();
async function initialize() {
  const fragment = new URLSearchParams(location.hash.slice(1)).get('edit');
  if (/^(?:replay|auto)-[a-f0-9]{16}\.[a-f0-9]{64}$/.test(fragment || '')) {
    const [id, token] = fragment.split('.');
    studioAccess = { id, token };
    sessionStorage.setItem('us-replayed-access', JSON.stringify(studioAccess));
  } else {
    try { studioAccess = JSON.parse(sessionStorage.getItem('us-replayed-access') || 'null'); } catch { studioAccess = null; }
  }
  if (studioAccess && !/^(?:replay|auto)-[a-f0-9]{16}\.[a-f0-9]{64}$/.test(`${studioAccess.id}.${studioAccess.token}`)) studioAccess = null;
  try {
    database = await openDatabase();
    const saved = await dbGet('drafts', DRAFT_KEY);
    const localDraft = !studioAccess && saved?.schemaVersion === base.schemaVersion && !saved.publishedUrl && !/^https:\/\/(?:api-us\.for-you-always\.my\.id|us-replayed-api\.aldoramadhan16\.workers\.dev)\/media\//.test(saved.cover || '');
    if (localDraft) draft = saved;
    draft.asOf = '';
    draft.year = new Date().getFullYear();
    draft.timelinePeriods ||= draft.moments.map(moment => moment.date ? new Date(`${moment.date}T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : '');
    draft.moments.forEach(moment => { delete moment.date; });
    for (const entry of await dbAll('media')) {
      localMedia.set(entry.id, entry.blob);
      mediaUrls.set(entry.id, URL.createObjectURL(entry.blob));
    }
    $('#save-status').textContent = localDraft ? 'Draft sebelumnya dimuat' : 'Siap untuk cerita kalian';
  } catch { $('#save-status').textContent = 'Penyimpanan browser tidak tersedia'; }
  if (studioAccess) {
    try {
      const remote = await studioRequest('');
      if (remote.draft) draft = remote.draft;
      draft.publishedUrl = remote.publishedUrl || '';
      draft.asOf = '';
      draft.year = new Date().getFullYear();
      draft.timelinePeriods ||= draft.moments.map(moment => moment.date ? new Date(`${moment.date}T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : '');
      draft.moments.forEach(moment => { delete moment.date; });
      $('#save-status').textContent = 'Studio gift terhubung';
    } catch (error) { $('#save-status').textContent = error.message || 'Studio belum terhubung'; }
  }
  render(); queuePreview();
  try {
    const response = await fetch('./assets/data/music.json');
    if (response.ok) musicCatalog = await response.json();
    if (step === 3) renderMusicResults($('#music-search')?.value);
  } catch { /* Uploaded songs remain available when the catalog is offline. */ }
}
initialize();
