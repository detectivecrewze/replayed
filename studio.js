import { SCENES, activeScenes, escapeHtml, fixtures, relationshipDays, relationshipMinutes } from './model.js';

const $ = selector => document.querySelector(selector);
const STEPS = [
  ['About Us', 'Mulai dari kalian', 'Nama, tanggal, dan satu foto untuk membuka cerita.'],
  ['Moments & Places', 'Momen yang ingin diulang', 'Tambahkan foto, tempat, dan hingga tiga momen. Isi yang kamu punya saja.'],
  ['Story Details', 'Yang paling terasa seperti kalian', 'Beberapa kalimat pendek sudah cukup. Pilih contoh jika bingung.'],
  ['Music & Video', 'Beri ceritanya suara', 'Pilih lagu dan video. Semua boleh dilewati jika tidak ingin dipakai.'],
  ['Preview & Publish', 'Lihat cerita lengkapmu', 'Cek hasilnya dari awal sampai akhir sebelum dibagikan.'],
];
const STEP_PREVIEW = ['opening', 'gallery', 'phrase', 'soundtrack', 'summary'];
const STEP_CARD = ['Cerita tentang siapa?', 'gallery', 'phrase', 'soundtrack', 'summary'];
const DRAFT_KEY = 'customer-preview-v1';
const base = structuredClone(fixtures[new URLSearchParams(location.search).get('mode') === 'crush' ? 'crush' : 'couple']);
let draft = structuredClone(base), step = 0, database, saveTimer, previewTimer, previewReady = false;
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
  if (path === 'asOf') draft.year = Number(value.slice(0, 4)) || draft.year;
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
    await dbPut('drafts', DRAFT_KEY, structuredClone(draft));
    $('#save-status').textContent = 'Draft tersimpan di browser ini';
  } catch {
    $('#save-status').textContent = 'Belum tersimpan. Cek ruang penyimpanan.';
  }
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
  const { type = 'text', placeholder = '', hint = '', max = 140, rows = 3 } = options;
  const value = safe(at(path));
  const control = type === 'textarea'
    ? `<textarea class="textarea" data-path="${path}" maxlength="${max}" rows="${rows}" placeholder="${safe(placeholder)}">${value}</textarea>`
    : `<input class="input" data-path="${path}" type="${type}" value="${value}" ${type === 'text' ? `maxlength="${max}"` : ''} placeholder="${safe(placeholder)}">`;
  return `<label class="field"><span class="field-title">${label}</span>${control}${hint ? `<small class="field-hint">${hint}</small>` : ''}</label>`;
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
  return `<div class="step-head"><span class="step-eyebrow">STEP ${String(step + 1).padStart(2, '0')} / 05</span><h2>${STEPS[step][1]}</h2><p>${STEPS[step][2]}</p></div>`;
}
function upload(label, kind, sub, multiple = false) {
  const accept = kind === 'video' ? 'video/mp4' : kind === 'music' ? 'audio/mpeg,audio/mp4,.mp3,.m4a' : 'image/*';
  return `<label class="upload-zone"><input data-upload="${kind}" type="file" accept="${accept}" ${multiple ? 'multiple' : ''}><span class="upload-icon">＋</span><span><strong>${label}</strong><small>${sub}</small></span></label>`;
}
function imageSelect(label, path) {
  const photos = [draft.cover, ...(draft.photos || [])].filter(Boolean);
  const selected = at(path);
  return `<label class="field"><span class="field-title">${label}</span><select class="select" data-photo-target="${path}">${photos.map((src, index) => `<option value="${index}" ${selected === src ? 'selected' : ''}>${index === 0 ? 'Foto sampul' : `Foto ${index}`}</option>`).join('')}</select></label>`;
}
function mediaGrid() {
  return `<div class="media-grid">${(draft.photos || []).map((src, index) => `<div class="media-thumb"><img src="${safe(materialize(src))}" alt="Foto ${index + 1}"><span>${String(index + 1).padStart(2, '0')}</span><button type="button" data-remove-photo="${index}" aria-label="Hapus foto ${index + 1}">×</button></div>`).join('')}</div>`;
}
function aboutStep() {
  const modeChoices = ['couple', 'crush'].map(mode => `<label class="choice"><input type="radio" name="mode" value="${mode}" ${draft.mode === mode ? 'checked' : ''}><span>${mode === 'couple' ? '♥ Couple' : '✳ Crush'}</span></label>`).join('');
  return head() + card(null, 'Cerita tentang siapa?', 'Cukup isi nama dan kapan kalian mulai dekat. Ini yang muncul di awal gift.', `<div class="field"><span class="field-title">Hubungan kalian</span><div class="choice-row">${modeChoices}</div></div><div class="grid-two">${field('Nama kamu', 'from', { placeholder: 'Contoh: Arga', max: 35 })}${field('Nama dia', 'to', { placeholder: 'Contoh: Nara', max: 35 })}</div><div class="grid-two">${field('Mulai dekat sejak', 'startDate', { type: 'date', hint: 'Untuk hitung hari & menit bersama.' })}${field('Tanggal gift ini', 'asOf', { type: 'date', hint: 'Bisa dipilih sesuai momenmu.' })}</div>`, true)
    + card(null, 'Foto sampul', 'Satu foto utama yang pertama dilihat penerima.', `${upload('Pilih foto sampul', 'cover', 'JPG, PNG, atau WebP. Foto otomatis diperkecil agar ringan.')}<div class="media-grid"><div class="media-thumb"><img src="${safe(materialize(draft.cover))}" alt="Foto sampul saat ini"><span>COVER</span></div></div><div class="mini-divider"></div>${field('Judul opening', 'sectionCopy.opening.title', { placeholder: "{to}, this one's for you.", hint: 'Gunakan {to} untuk otomatis menulis nama penerima.' })}${field('Kalimat singkat di cover', 'sectionCopy.opening.hint', { placeholder: 'A little bit of us…' })}`)
    + card(null, 'Kunci cerita? Opsional.', 'Kalau ingin lebih personal, aktifkan password. Demo bisa tetap dibuka tanpa kunci.', `<label class="switch"><input type="checkbox" data-access-toggle ${draft.access.enabled ? 'checked' : ''}><span class="switch-track"></span><span>Gunakan password</span></label><div class="access-fields" ${draft.access.enabled ? '' : 'hidden'}><div class="mini-divider"></div>${field('Password', 'access.password', { placeholder: 'Tulis kata yang kalian ingat' })}${field('Hint untuk penerima', 'access.hint', { placeholder: 'Contoh: Makanan kesukaan aku?' })}</div>`)
    + card(null, 'Scene pembuka & penutup', 'Ini dibuat otomatis. Buka hanya jika kamu ingin mengatur section.', `<div class="scene-list">${['intro', 'year', 'person', 'summary', 'outro'].map(sceneRow).join('')}</div>`, false, true);
}
function momentsStep() {
  const places = (draft.topPlaces || []).map((place, index) => `<div class="repeat-item"><div class="repeat-title"><span>TOP PLACE ${index + 1}</span><button class="mini-button" type="button" data-remove-place="${index}">Hapus</button></div>${field('Nama tempat', `topPlaces.${index}.name`, { placeholder: 'Contoh: Kedai kopi kita' })}${imageSelect('Pilih foto', `topPlaces.${index}.image`)}</div>`).join('');
  const moments = (draft.moments || []).map((moment, index) => `<div class="repeat-item"><div class="repeat-title"><span>MOMENT ${index + 1}</span><button class="mini-button" type="button" data-remove-moment="${index}">Hapus</button></div><div class="grid-two">${field('Judul', `moments.${index}.title`, { placeholder: 'Our first coffee' })}${field('Tanggal', `moments.${index}.date`, { type: 'date' })}</div>${field('Cerita satu kalimat', `moments.${index}.note`, { placeholder: 'Kenapa hari itu spesial?', max: 180 })}${imageSelect('Pilih foto', `moments.${index}.image`)}</div>`).join('');
  return head() + card('gallery', 'Camera roll kalian', 'Masukkan beberapa foto. Delapan foto akan membuat galeri terasa penuh.', `${upload('Tambahkan foto', 'photos', 'Bisa pilih banyak sekaligus · maksimal 12 foto', true)}${mediaGrid()}<p class="helper-note">Tip: foto candid dan tempat favorit akan membuat recap terasa lebih personal.</p>`, true)
    + card('place', 'Our favorite place', 'Satu tempat yang selalu terasa seperti kalian.', `${field('Nama tempat', 'favoritePlace.name', { placeholder: 'Our sunrise spot' })}<div class="grid-two">${field('Kota / lokasi', 'favoritePlace.city', { placeholder: 'Bromo, Jawa Timur' })}${imageSelect('Foto tempat', 'favoritePlace.image')}</div>${field('Kenapa tempat ini?', 'favoritePlace.note', { type: 'textarea', placeholder: 'Satu kalimat saja cukup.', max: 220 })}`)
    + card('topPlaces', 'Top places', 'Opsional · reveal card untuk tempat favorit lain.', `${places}<button type="button" class="mini-button" data-add-place ${draft.topPlaces.length >= 5 ? 'disabled' : ''}>＋ Tambah tempat</button>`, false, true)
    + card('moments', 'Greatest hits', 'Tiga momen paling berkesan. Tanggalnya menyusun timeline otomatis.', `${moments}<button type="button" class="mini-button" data-add-moment ${draft.moments.length >= 3 ? 'disabled' : ''}>＋ Tambah momen</button>`)
    + card('galleryTwo', 'Galeri kedua', 'Komposisi lain dari foto yang sama. Tidak perlu upload ulang.', '<p class="muted">Foto dari Camera Roll akan ditampilkan dengan animasi berbeda.</p>', false, true)
    + card('photo', 'Foto favorit', 'Pilih satu foto yang ingin kamu beri kalimat khusus.', `${imageSelect('Foto pilihan', 'favoritePhoto.image')}${field('Kalimat di bawah foto', 'favoritePhoto.caption', { type: 'textarea', placeholder: 'Kenapa foto ini spesial?', max: 180 })}`, false, true)
    + card('timeline', 'Our timeline', 'Tanggal dari Greatest Hits diurutkan otomatis.', '<p class="muted">Tidak ada form tambahan. Kami susun dari momen yang sudah kamu isi.</p>', false, true);
}
function storyStep() {
  const suggestions = draft.mode === 'crush' ? ['Besok ketemu lagi?', 'Kita ngobrol sebentar?', 'Kopi lagi kapan?'] : ['Udah sampai rumah?', 'Cerita lagi ya?', 'Aku di sini.'];
  return head() + card('phrase', 'Kalimat yang paling sering terulang', 'Satu kalimat kecil yang cuma kalian mengerti.', `<div class="chip-list">${suggestions.map(text => `<button class="chip" type="button" data-suggest="phrase" data-value="${safe(text)}">${safe(text)}</button>`).join('')}</div><div class="mini-divider"></div>${field('Kalimat kalian', 'phrase', { placeholder: 'Tulis versi kalian sendiri', max: 80 })}`, true)
    + card('littleThings', 'The little things', 'Tiga kebiasaan kecil yang bikin dia terasa spesial.', `${[0, 1, 2].map(index => field(`Hal kecil ${index + 1}`, `littleThings.${index}`, { placeholder: 'Contoh: chat random di tengah hari', max: 100 })).join('')}`)
    + card('message', 'Pesan terakhir', 'Boleh singkat. Tulis seperti kamu sedang bicara langsung dengannya.', `<div class="chip-list"><button class="chip" type="button" data-message-template="soft">Contoh yang hangat</button><button class="chip" type="button" data-message-template="playful">Contoh yang santai</button></div><div class="mini-divider"></div>${field('Pesanmu', 'message', { type: 'textarea', rows: 7, max: 1000, placeholder: 'Tahun ini jadi lebih berarti karena…' })}<p class="helper-note">Contoh hanya untuk memulai. Kamu bisa mengubah semua kata sebelum gift dibagikan.</p>`)
    + card(null, 'Vibe cerita kalian', 'Satu kata yang muncul di ringkasan akhir.', `${field('Vibe', 'topGenre', { placeholder: 'Soft love songs', max: 45 })}`, false, false, 'summary');
}
function mediaStep() {
  const tracks = (draft.musicTracks || []).map((track, index) => `<div class="repeat-item"><div class="repeat-title"><span>${index === 0 ? 'OUR SONG · ' : `TRACK ${index + 1} · `}${safe(track.title)}</span><button class="mini-button" type="button" data-remove-track="${index}">Hapus</button></div><p class="muted">${safe(track.artist)}${index === 0 ? ' · lagu pertama tampil di ringkasan' : ''}</p></div>`).join('');
  const presetTracks = base.musicTracks.filter(item => !(draft.musicTracks || []).some(track => track.url === item.url));
  const videos = (draft.videos || []).map((video, index) => `<div class="repeat-item"><div class="repeat-title"><span>VIDEO ${index + 1}</span><button class="mini-button" type="button" data-remove-video="${index}">Hapus</button></div><div class="grid-two">${field('Judul video', `videos.${index}.title`, { placeholder: 'That sunset' })}${field('Caption singkat', `videos.${index}.caption`, { placeholder: 'Kenangan kecil kita', max: 130 })}</div><p class="muted">${video.src?.startsWith('local-media:') ? 'Video pilihanmu tersimpan di browser ini.' : 'Video contoh. Upload milikmu untuk mengganti.'}</p></div>`).join('');
  return head() + card('soundtrack', 'Soundtrack of our year', 'Lagu pertama adalah Our Song. Tambahkan lagu lain agar tombol next dan previous berfungsi.', `${tracks}<div class="small-heading">Lagu bawaan</div><div class="chip-list">${presetTracks.map((track, index) => `<button type="button" class="chip" data-add-preset="${index}">${safe(track.title)} · ${safe(track.artist)}</button>`).join('') || '<span class="muted">Semua lagu bawaan sudah dipilih.</span>'}</div><div class="mini-divider"></div>${upload('Upload lagumu sendiri', 'music', 'MP3 atau M4A · maksimal 10 MB')}`)
    + card('video', 'Moving memories', 'Maksimal tiga video pendek. Video akan berjalan otomatis saat scene ini dibuka.', `${videos}${draft.videos.length < 3 ? upload('Tambahkan video MP4', 'video', 'Maksimal 15 detik dan 20 MB') : '<p class="muted">Tiga video sudah dipilih.</p>'}<p class="helper-note">Format iPhone HEVC/MOV belum didukung. Pilih MP4 H.264 agar bisa diputar di banyak perangkat.</p>`);
}
function reviewStep() {
  const active = activeScenes(draft).length;
  const warning = !draft.from.trim() || !draft.to.trim() || !draft.cover || !active;
  return head() + `<div class="review-card"><strong>${active} scenes ready to replay.</strong><p>${safe(draft.from)} → ${safe(draft.to)} · ${relationshipDays(draft).toLocaleString('id-ID')} hari · ${relationshipMinutes(draft).toLocaleString('id-ID')} menit</p></div><div class="review-actions"><button type="button" class="button-primary" data-full-preview>▶ Preview seluruh gift</button><button type="button" class="button-secondary" data-save-now>Simpan draft</button></div>${warning ? '<p class="review-note">Isi nama, foto sampul, dan aktifkan minimal satu scene sebelum nanti dipublikasikan.</p>' : ''}<section class="form-card"><div class="card-head"><div><span class="card-number">MAKE IT YOURS</span><h3>Pilih scene yang tampil</h3><p>Matikan apa pun yang terasa tidak cocok. Isinya tetap tersimpan.</p></div></div><div class="scene-list">${SCENES.map(scene => sceneRow(scene.id)).join('')}</div></section><p class="review-note">Studio ini masih tahap visual dan preview lokal. Draft hanya tersimpan di browser ini; link gift publik dan tombol publish akan aktif setelah Worker, KV, dan penyimpanan media terhubung.</p>`;
}
function render() {
  $('#steps').innerHTML = STEPS.map(([name], index) => `<button type="button" class="step-tab ${index === step ? 'active' : index < step ? 'done' : ''}" data-step="${index}" ${index === step ? 'aria-current="step"' : ''}><span>${index < step ? '✓' : String(index + 1).padStart(2, '0')}</span>${name}</button>`).join('');
  $('#editor-content').innerHTML = [aboutStep, momentsStep, storyStep, mediaStep, reviewStep][step]();
  $('#back-step').disabled = step === 0;
  $('#next-step').hidden = step === STEPS.length - 1;
  $('#step-count').textContent = `${step + 1} dari ${STEPS.length}`;
  $('#steps .active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#scene-total').textContent = `${activeScenes(draft).length} SCENES`;
  updatePreviewContext();
}
function goStep(index) { step = Math.max(0, Math.min(STEPS.length - 1, index)); selectedScene = STEP_PREVIEW[step]; selectedCardKey = STEP_CARD[step]; render(); sendPreview(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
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
  const id = crypto.randomUUID();
  await dbPut('media', id, { id, blob: file });
  localMedia.set(id, file);
  mediaUrls.set(id, URL.createObjectURL(file));
  return reference(id);
}
async function handleUpload(input) {
  const files = [...input.files]; if (!files.length) return;
  const kind = input.dataset.upload;
  $('#save-status').textContent = 'Menyiapkan media…';
  try {
    if (kind === 'cover') set('cover', await imageData(files[0]));
    if (kind === 'photos') {
      for (const file of files.slice(0, Math.max(0, 12 - draft.photos.length))) draft.photos.push(await imageData(file));
      queueSave(); queuePreview();
    }
    if (kind === 'music') {
      const file = files[0];
      if (file.size > 10 * 1024 * 1024 || !(/audio\/mpeg|audio\/mp4/.test(file.type) || /\.(mp3|m4a)$/i.test(file.name))) throw Error('Pilih MP3/M4A maksimal 10 MB.');
      const url = await storeMedia(file);
      draft.musicTracks.push({ title: file.name.replace(/\.[^.]+$/, ''), artist: 'Lagu pilihanmu', url, cover: draft.cover });
      queueSave(); queuePreview();
    }
    if (kind === 'video') {
      const file = files[0];
      if (file.size > 20 * 1024 * 1024 || !(/video\/mp4/.test(file.type) || /\.mp4$/i.test(file.name))) throw Error('Pilih MP4 maksimal 20 MB.');
      if (draft.videos.length >= 3) throw Error('Maksimal tiga video.');
      const poster = await posterFromVideo(file);
      const src = await storeMedia(file);
      draft.videos.push({ src, poster, title: file.name.replace(/\.[^.]+$/, ''), caption: 'Momen yang ingin kita ulang.', hasAudio: true });
      queueSave(); queuePreview();
    }
    render();
  } catch (error) { $('#save-status').textContent = error.message || 'Media belum bisa ditambahkan.'; }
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
  const path = event.target.dataset.path;
  if (path && event.target.type !== 'date') set(path, event.target.value);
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
    const photos = [draft.cover, ...(draft.photos || [])].filter(Boolean);
    set(target.dataset.photoTarget, photos[Number(target.value)] || draft.cover); return;
  }
  if (target.dataset.path) { set(target.dataset.path, target.value); if (target.dataset.path === 'asOf') render(); return; }
  if (target.dataset.upload) handleUpload(target);
});
document.addEventListener('click', event => {
  const button = event.target.closest('button'); if (!button) return;
  if (button.dataset.previewScene) { event.preventDefault(); selectScene(button.dataset.previewScene, true, button.closest('[data-card-key]')?.dataset.cardKey); return; }
  if (button.dataset.step !== undefined) { goStep(Number(button.dataset.step)); return; }
  if (button.dataset.addPlace !== undefined) { draft.topPlaces.push({ name: '', image: draft.photos[0] || draft.cover }); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removePlace !== undefined) { draft.topPlaces.splice(Number(button.dataset.removePlace), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.addMoment !== undefined) { draft.moments.push({ date: draft.asOf, title: '', note: '', image: draft.photos[0] || draft.cover }); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeMoment !== undefined) { draft.moments.splice(Number(button.dataset.removeMoment), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removePhoto !== undefined) { draft.photos.splice(Number(button.dataset.removePhoto), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeTrack !== undefined) { draft.musicTracks.splice(Number(button.dataset.removeTrack), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.removeVideo !== undefined) { draft.videos.splice(Number(button.dataset.removeVideo), 1); queueSave(); queuePreview(); render(); return; }
  if (button.dataset.addPreset !== undefined) {
    const available = base.musicTracks.filter(item => !draft.musicTracks.some(track => track.url === item.url));
    const track = available[Number(button.dataset.addPreset)]; if (track) draft.musicTracks.push(structuredClone(track));
    queueSave(); queuePreview(); render(); return;
  }
  if (button.dataset.suggest) { set(button.dataset.suggest, button.dataset.value); render(); return; }
  if (button.dataset.messageTemplate) {
    const text = button.dataset.messageTemplate === 'soft' ? `Dari semua hal yang terjadi tahun ini, kenal kamu adalah salah satu yang paling ingin aku simpan. Terima kasih sudah hadir, bahkan di hari-hari yang biasa saja. Semoga kita punya lebih banyak cerita untuk diulang nanti.` : `Kalau tahun ini playlist, kamu pasti lagu yang paling sering aku putar. Makasih sudah bikin hari biasa jadi sedikit lebih seru. Tahun depan kita bikin cerita baru lagi, ya?`;
    set('message', text); render(); return;
  }
  if (button.dataset.fullPreview !== undefined) { openFullPreview(); return; }
  if (button.dataset.saveNow !== undefined) saveNow();
});
$('#back-step').addEventListener('click', () => goStep(step - 1));
$('#next-step').addEventListener('click', () => goStep(step + 1));
$('#open-full-preview').addEventListener('click', openFullPreview);
$('#mobile-preview').addEventListener('click', () => openScenePreview(selectedScene));
$('#close-preview').addEventListener('click', closeFullPreview);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#preview-modal').hidden) closeFullPreview(); });
async function initialize() {
  try {
    database = await openDatabase();
    const saved = await dbGet('drafts', DRAFT_KEY);
    if (saved?.schemaVersion === base.schemaVersion) draft = saved;
    for (const entry of await dbAll('media')) {
      localMedia.set(entry.id, entry.blob);
      mediaUrls.set(entry.id, URL.createObjectURL(entry.blob));
    }
    $('#save-status').textContent = saved ? 'Draft sebelumnya dimuat' : 'Siap untuk cerita kalian';
  } catch { $('#save-status').textContent = 'Penyimpanan browser tidak tersedia'; }
  render(); queuePreview();
}
initialize();
