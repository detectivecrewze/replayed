import { activeScenes, fixtures, getMusicTracks, relationshipDays, relationshipMinutes, sortedMoments } from './model.js';

const W = 360, H = 640;
const $ = selector => document.querySelector(selector);
const story = $('#story'), audio = $('#audio');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let config = structuredClone(fixtures[new URLSearchParams(location.search).get('mode') === 'crush' ? 'crush' : 'couple']);
let scenes = activeScenes(config), current = 0, trackIndex = 0, motionTime = 0, lastPaint = 0, raf = 0, toastTimer = 0, videoGeneration = 0;
let resumeMusicOnVisible = false;
let analyser = null, frequencies = null, audioEnergy = 0;
const selection = new Map();
const images = new Map();
const colors = { black: '#080911', white: '#f8f6f2', lime: '#c6ff79', coral: '#ff837a', violet: '#aa96ff', cyan: '#86f7ed', pink: '#ff9fc9' };
let grainTile = null;
const titleMotion = new WeakMap();
const titleStyles = {
  intro: 'pop', year: 'rise', gallery: 'wipe', place: 'rise', topPlaces: 'slide',
  moments: 'wipe', galleryTwo: 'slide', video: 'rise', photo: 'pop', phrase: 'words',
  littleThings: 'wipe', timeline: 'rise', soundtrack: 'slide', person: 'pop',
  message: 'words', summary: 'wipe', outro: 'pop',
};
const reveal = (time, delay = 0, duration = 560) => {
  if (reduceMotion || !Number.isFinite(time)) return 1;
  const progress = Math.min(1, Math.max(0, (time - delay) / duration));
  return progress * progress * (3 - 2 * progress);
};
function revealBlock(ctx, time, delay, draw, movement = 13) {
  const progress = reveal(time, delay, 510);
  if (!progress) return;
  ctx.save(); ctx.globalAlpha *= progress; ctx.translate(0, (1 - progress) * movement);
  draw(); ctx.restore();
}
const currentTrack = () => getMusicTracks(config)[trackIndex];
function copyText(cfg, section, key) {
  return String(cfg.sectionCopy?.[section]?.[key] ?? fixtures[cfg.mode === 'crush' ? 'crush' : 'couple'].sectionCopy?.[section]?.[key] ?? '').replace(/\{(year|to|from|startDate)\}/g, (_, field) => String(cfg[field] ?? ''));
}

function loadImage(src) {
  if (!src) return;
  if (!images.has(src)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    img.onload = () => paintNear();
    img.onerror = () => paintNear();
    images.set(src, img);
  }
  return images.get(src);
}

function fill(ctx, color, x = 0, y = 0, w = W, h = H) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function round(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
function line(ctx, text, x, y, size = 20, color = colors.white, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px ReplayText, Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(String(text), x, y);
}
function wrapped(ctx, text, x, y, width, size, leading, color = colors.white, weight = 600, maxLines = 20) {
  ctx.font = `${weight} ${size}px ReplayText, Arial, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  let count = 0;
  for (const paragraph of String(text || '').split('\n')) {
    const words = paragraph.split(/\s+/);
    let row = '';
    for (const word of words) {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > width) {
        ctx.fillText(row, x, y); y += leading; count++; if (count >= maxLines) return y;
        row = word;
      } else row = next;
    }
    if (row) { ctx.fillText(row, x, y); y += leading; count++; if (count >= maxLines) return y; }
    else y += leading / 2;
  }
  return y;
}
function wrappedLineCount(ctx, text, width, size, weight = 700, maxLines = 3) {
  ctx.font = `${weight} ${size}px ReplayText, Arial, sans-serif`;
  let lines = 0;
  for (const paragraph of String(text || '').split('\n')) {
    let row = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > width) { lines++; row = word; }
      else row = next;
      if (lines >= maxLines) return maxLines;
    }
    if (row) lines++;
    if (lines >= maxLines) return maxLines;
  }
  return Math.max(1, lines);
}
function fittedParagraph(ctx, text, x, y, width, height, maximumSize, minimumSize, color = colors.white, weight = 600) {
  const makeLines = size => {
    ctx.font = `${weight} ${size}px ReplayText, Arial, sans-serif`;
    const lines = [];
    for (const paragraph of String(text || '').split('\n')) {
      if (!paragraph.trim()) { lines.push(''); continue; }
      let row = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        const next = row ? `${row} ${word}` : word;
        if (row && ctx.measureText(next).width > width) { lines.push(row); row = word; }
        else row = next;
      }
      if (row) lines.push(row);
    }
    return lines;
  };
  let size = maximumSize, lines, leading;
  for (; size >= minimumSize; size--) {
    leading = Math.ceil(size * 1.44);
    lines = makeLines(size);
    if (lines.length * leading <= height) break;
  }
  size = Math.max(minimumSize, size);
  leading = Math.ceil(size * 1.44);
  lines = makeLines(size);
  const limit = Math.max(1, Math.floor(height / leading));
  if (lines.length > limit) {
    lines = lines.slice(0, limit);
    let last = lines.at(-1).trimEnd();
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    lines[limit - 1] = `${last}…`;
  }
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  lines.forEach((row, index) => ctx.fillText(row, x, y + index * leading));
}
function photo(ctx, src, x, y, w, h, radius = 0, alpha = 1) {
  const img = loadImage(src);
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
  fill(ctx, '#282830', x, y, w, h);
  if (img?.complete && img.naturalWidth) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  ctx.restore();
}
function gradient(ctx, a, b) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, a); g.addColorStop(1, b); fill(ctx, g);
}
function blob(ctx, x, y, r, color, time, phase = 0) {
  ctx.save(); ctx.translate(x + Math.sin(time / 950 + phase) * 12, y + Math.cos(time / 1150 + phase) * 12);
  ctx.scale(1.35, .78); ctx.filter = 'blur(29px)'; ctx.globalAlpha = .48;
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function texture(ctx) {
  if (!grainTile) {
    grainTile = document.createElement('canvas'); grainTile.width = 96; grainTile.height = 96;
    const g = grainTile.getContext('2d'); const pixels = g.createImageData(96, 96);
    let seed = 34121;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const value = seed & 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
      pixels.data[i + 3] = 37;
    }
    g.putImageData(pixels, 0, 0);
  }
  ctx.save(); ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.globalAlpha = .25; ctx.fillRect(0, 0, W, H); ctx.restore();
}
function contour(ctx, time, palette = 'violet', energy = 0) {
  const themes = {
    violet: ['#a694ff', '#7cf5ee', '#c5ff79'],
    lime: ['#baff75', '#79f8e7', '#aa96ff'],
    coral: ['#ff9381', '#b494ff', '#81f4e4'],
    pink: ['#ff90bd', '#a895ff', '#86f7ed'],
  };
  const hues = themes[palette] || themes.violet;
  const travel = Math.sin(time / 1700) * 18;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 3; band++) {
    const y = [105, 349, 626][band];
    for (let i = 0; i < 7; i++) {
      const dy = i * 11 + travel * (band === 1 ? -.7 : 1) + energy * 22;
      const g = ctx.createLinearGradient(-70, y, 420, y + 120);
      g.addColorStop(0, hues[(band + 1) % 3]); g.addColorStop(.52, hues[band]); g.addColorStop(1, hues[(band + 2) % 3]);
      ctx.beginPath();
      ctx.moveTo(-100, y + dy + band * 7);
      ctx.bezierCurveTo(30, y - 70 + dy, 115, y + 105 + dy, 230, y + 15 + dy);
      ctx.bezierCurveTo(305, y - 46 + dy, 395, y + 35 + dy, 470, y - 60 + dy);
      ctx.lineWidth = i === 2 ? 10 : i === 3 ? 5 : 2;
      ctx.strokeStyle = g; ctx.globalAlpha = i === 2 ? .36 : .15;
      ctx.shadowBlur = i === 2 ? 24 : 7; ctx.shadowColor = hues[band]; ctx.stroke();
    }
  }
  ctx.restore();
}
function atmosphere(ctx, time, theme = 'violet') {
  fill(ctx, colors.black);
  const pairs = { violet: [colors.violet, colors.cyan], lime: [colors.lime, colors.cyan], coral: [colors.coral, colors.violet], pink: [colors.pink, colors.coral] };
  const [a, b] = pairs[theme] || pairs.violet;
  blob(ctx, -15, 75, 94, a, time, 0);
  blob(ctx, 390, 470, 105, b, time, 2);
  contour(ctx, time, theme, audioEnergy);
  texture(ctx);
}
function label(ctx, text, color = colors.white) {
  const progress = reveal(titleMotion.get(ctx)?.time ?? Infinity, 45, 340);
  ctx.save(); ctx.globalAlpha *= progress; ctx.translate(0, (1 - progress) * 7);
  ctx.font = '800 10px ReplayText, Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const value = String(text).toUpperCase();
  if (color !== colors.black) round(ctx, 18, 76, Math.min(324, ctx.measureText(value).width + 13), 22, 5, 'rgba(4,6,13,.86)');
  ctx.fillStyle = color; ctx.fillText(value, 24, 82);
  ctx.restore();
}
function footer(ctx, config, index, total, sceneId) {
  const ink = sceneId === 'littleThings' ? '#16251d' : colors.white;
  line(ctx, 'US, REPLAYED', 24, 601, 10, ink, 800);
  line(ctx, `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, 336, 601, 10, ink, 800, 'right');
}
function shortText(value, max = 18) { const text = String(value || '—'); return text.length > max ? `${text.slice(0, max - 1)}…` : text; }
function type(ctx, text, x, y, size, color, maxWidth = 312, leading = size * .96) {
  ctx.font = `${size}px ReplayDisplay, Arial Black, Arial, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const rows = [];
  for (const part of String(text).split('\n')) {
    let row = '';
    for (const word of part.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > maxWidth) { rows.push(row); row = word; }
      else row = next;
    }
    if (row) rows.push(row);
  }
  const motion = titleMotion.get(ctx);
  rows.forEach((row, index) => {
    const progress = reveal(motion?.time ?? Infinity, 190 + index * 165, 620);
    if (!progress) return;
    const rowY = y + index * leading;
    ctx.save();
    ctx.globalAlpha *= progress;
    if (motion?.style === 'wipe') {
      ctx.beginPath(); ctx.rect(x - 2, rowY - 3, Math.max(1, ctx.measureText(row).width * progress + 4), leading + 8); ctx.clip();
    } else if (motion?.style === 'slide') ctx.translate((1 - progress) * 31, 0);
    else if (motion?.style === 'pop') {
      ctx.translate(x, rowY); const scale = .86 + progress * .14; ctx.scale(scale, scale); ctx.translate(-x, -rowY);
    } else if (motion?.style !== 'words') ctx.translate(0, (1 - progress) * 22);
    const visible = motion?.style === 'words' && progress < 1
      ? row.split(' ').slice(0, Math.ceil(row.split(' ').length * progress)).join(' ')
      : row;
    ctx.fillText(visible, x, rowY);
    ctx.restore();
  });
  return y + rows.length * leading;
}
function mediaIcon(ctx, action, x, y, size, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24); ctx.fillStyle = color;
  ctx.beginPath();
  if (action === 'previous' || action === 'next') {
    const direction = action === 'next' ? 1 : -1;
    ctx.fillRect(direction * 8 - 1, -8, 2, 16);
    ctx.moveTo(-direction * 5, -8); ctx.lineTo(direction * 7, 0); ctx.lineTo(-direction * 5, 8);
  } else if (action === 'play') {
    ctx.moveTo(-5, -9); ctx.lineTo(9, 0); ctx.lineTo(-5, 9);
  } else {
    ctx.fillRect(-7, -9, 5, 18); ctx.fillRect(2, -9, 5, 18);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function pill(ctx, text, x, y, color = colors.lime) {
  ctx.font = '700 12px Arial, sans-serif';
  const w = Math.min(312, ctx.measureText(text).width + 28);
  round(ctx, x, y, w, 28, 14, color);
  line(ctx, text, x + 14, y + 7, 12, colors.black, 700);
}
function frame(ctx, src, x, y, w, h, angle = 0, tint = colors.white, time = 0) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2 + Math.sin(time / 850 + x) * 3); ctx.rotate(angle); ctx.translate(-w / 2, -h / 2);
  round(ctx, -5, -5, w + 10, h + 10, 5, tint); photo(ctx, src, 0, 0, w, h, 2);
  ctx.restore();
}
function gallery(ctx, config, time, second = false) {
  atmosphere(ctx, time, second ? 'coral' : 'violet');
  const sources = config.photos?.length ? config.photos : [config.cover];
  const selected = selection.get(second ? 'galleryTwo' : 'gallery') || 0;
  if (!second) {
    // The dense camera roll becomes a single hero photo instead of six static polaroids.
    ctx.save(); ctx.globalAlpha = .48;
    for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
      const i = row * 5 + col;
      const travel = Math.sin(time / 1000 + row * .9 + col * .5) * 6;
      const x = -25 + col * 84 + (row % 2 ? 18 : 0);
      const y = 65 + row * 83 + travel;
      photo(ctx, sources[i % sources.length], x, y, 78, 78, 3);
    }
    ctx.restore();
    const shade = ctx.createLinearGradient(0, 120, 0, 555);
    shade.addColorStop(0, 'rgba(0,0,0,.35)'); shade.addColorStop(.48, 'rgba(0,0,0,.13)'); shade.addColorStop(1, 'rgba(0,0,0,.86)'); fill(ctx, shade, 0, 110, W, 455);
    const arrive = reduceMotion ? 1 : 1 - Math.exp(-time / 480);
    const size = 195 + arrive * 24;
    ctx.save(); ctx.translate(180, 296); ctx.rotate(Math.sin(time / 1400) * .035);
    ctx.shadowBlur = 34; ctx.shadowColor = '#000';
    round(ctx, -size / 2 - 5, -139, size + 10, 284, 7, '#f8f4ef');
    photo(ctx, sources[selected % sources.length], -size / 2, -134, size, 274, 4);
    ctx.restore();
    label(ctx, copyText(config, 'gallery', 'label'));
    type(ctx, copyText(config, 'gallery', 'title'), 22, 461, 43, colors.white);
    round(ctx, 20, 552, 240, 27, 13, 'rgba(4,7,14,.9)');
    line(ctx, `${selected + 1} / ${sources.length}  ·  ${copyText(config, 'gallery', 'hint')}`, 32, 558, 11, colors.white, 900);
  } else {
    // A sideways ribbon of memories has a different visual rhythm from the grid.
    const positions = [[-45, 163, 155, 205], [74, 100, 155, 210], [241, 128, 150, 210], [-57, 390, 154, 190], [99, 357, 170, 220], [259, 379, 151, 191]];
    positions.forEach(([x, y, w, h], i) => {
      ctx.save(); ctx.translate(Math.sin(time / 1250 + i) * 5, Math.cos(time / 1050 + i) * 10);
      ctx.rotate((i % 2 ? 1 : -1) * .07);
      photo(ctx, sources[(selected + i + 2) % sources.length], x, y, w, h, 8);
      ctx.restore();
    });
    const shade = ctx.createLinearGradient(0, 300, 0, 570);
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.84)'); fill(ctx, shade, 0, 300, W, 270);
    label(ctx, copyText(config, 'galleryTwo', 'label'));
    type(ctx, copyText(config, 'galleryTwo', 'title'), 23, 438, 40, colors.white);
    round(ctx, 20, 548, 254, 27, 13, 'rgba(4,7,14,.9)');
    line(ctx, `${selected + 1} / ${sources.length}  ·  ${copyText(config, 'galleryTwo', 'hint')}`, 32, 554, 11, colors.white, 900);
  }
}

function renderScene(ctx, scene, cfg, time, index, total) {
  const t = reduceMotion ? 0 : time;
  titleMotion.set(ctx, { time: reduceMotion ? Infinity : time, style: titleStyles[scene.id] || 'rise' });
  const photos = cfg.photos?.length ? cfg.photos : [cfg.cover];
  switch (scene.id) {
    case 'intro': {
      atmosphere(ctx, t, 'lime');
      ctx.save(); ctx.translate(180, 278); ctx.rotate(Math.sin(t / 1800) * .045);
      for (let i = 4; i >= 0; i--) {
        ctx.save(); ctx.rotate((i - 2) * .09); ctx.globalAlpha = .18 + (4 - i) * .12;
        round(ctx, -112, -137, 224, 274, 12, i % 2 ? colors.cyan : colors.violet); ctx.restore();
      }
      photo(ctx, cfg.cover, -107, -132, 214, 264, 10);
      ctx.restore();
      label(ctx, copyText(cfg, 'intro', 'label'));
      type(ctx, copyText(cfg, 'intro', 'title'), 22, 430, 68, colors.lime, 320, 59);
      revealBlock(ctx, t, 670, () => line(ctx, `${cfg.from}  +  ${cfg.to}`, 24, 566, 13, colors.white, 700));
      break;
    }
    case 'year': {
      atmosphere(ctx, t, 'coral');
      label(ctx, copyText(cfg, 'year', 'label'));
      const days = relationshipDays(cfg), revealed = reduceMotion ? days : Math.round(days * Math.min(1, t / 1300));
      ctx.save(); ctx.translate(189, 292); ctx.rotate(t / 17000); ctx.strokeStyle = colors.coral;
      for (let i = 0; i < 5; i++) { ctx.globalAlpha = .35 - i * .055; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 150 + i * 17, 112 + i * 17, .35, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      line(ctx, String(revealed), 180, 209, 136, colors.coral, 900, 'center');
      type(ctx, copyText(cfg, 'year', 'title'), 25, 378, 44, colors.white, 312, 44);
      revealBlock(ctx, t, 650, () => line(ctx, copyText(cfg, 'year', 'caption'), 25, 461, 14, colors.white, 500));
      revealBlock(ctx, t, 860, () => pill(ctx, copyText(cfg, 'year', 'since'), 25, 528, colors.coral));
      break;
    }
    case 'gallery': gallery(ctx, cfg, t); break;
    case 'place': {
      photo(ctx, cfg.favoritePlace?.image || cfg.cover, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, 100, 0, H); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.47, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.97)'); fill(ctx, g);
      ctx.save(); ctx.translate(217, 215); ctx.rotate(t / 18000);
      for (let i = 0; i < 6; i++) { ctx.strokeStyle = i % 2 ? colors.lime : colors.cyan; ctx.globalAlpha = .58 - i * .07; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 84 + i * 15, 72 + i * 16, .3 + i * .07, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      label(ctx, copyText(cfg, 'place', 'label'));
      type(ctx, cfg.favoritePlace?.name || copyText(cfg, 'place', 'fallbackTitle'), 25, 391, 43, colors.white, 308, 44);
      revealBlock(ctx, t, 690, () => line(ctx, cfg.favoritePlace?.city || '', 25, 494, 15, colors.lime, 700));
      revealBlock(ctx, t, 860, () => fittedParagraph(ctx, cfg.favoritePlace?.note || '', 25, 521, 295, 54, 13, 12, colors.white, 500));
      break;
    }
    case 'topPlaces': {
      atmosphere(ctx, t, 'violet');
      label(ctx, copyText(cfg, 'topPlaces', 'label'));
      type(ctx, copyText(cfg, 'topPlaces', 'title'), 23, 112, 39, colors.white, 315, 37);
      const places = (cfg.topPlaces || []).slice(0, 5);
      const card = ctx.createLinearGradient(25, 195, 335, 559);
      card.addColorStop(0, '#5b48a7'); card.addColorStop(.48, '#2d2460'); card.addColorStop(1, '#141323');
      round(ctx, 22, 196, 316, 367, 17, card);
      ctx.save(); ctx.strokeStyle = 'rgba(245,241,255,.32)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(22.5, 196.5, 315, 366, 17); ctx.stroke(); ctx.restore();
      const spots = [[39, 216, 108], [201, 230, 92], [52, 310, 66], [146, 307, 66], [244, 309, 66]];
      places.forEach((place, i) => {
        const [x, y, size] = spots[i];
        const progress = reduceMotion ? 1 : Math.min(1, Math.max(0, (t - i * 120) / 430));
        ctx.save(); ctx.globalAlpha = .22 + progress * .78;
        const offset = (1 - progress) * 28;
        ctx.shadowBlur = 17; ctx.shadowColor = 'rgba(0,0,0,.42)';
        round(ctx, x - 3, y + offset - 3, size + 6, size + 6, (size + 6) / 2, i === 0 ? colors.lime : '#d5c7ff');
        ctx.shadowBlur = 0;
        photo(ctx, place.image || cfg.cover, x, y + offset, size, size, size / 2);
        ctx.restore();
      });
      places.forEach((place, i) => {
        const progress = reduceMotion ? 1 : Math.min(1, Math.max(0, (t - 420 - i * 95) / 310));
        ctx.save(); ctx.globalAlpha = .72 + progress * .28;
        const y = 394 + i * 31 + (1 - progress) * 8;
        line(ctx, String(i + 1).padStart(2, '0'), 57, y, 13, i === 0 ? colors.lime : '#c3b6f9', 700);
        line(ctx, shortText(place.name, 25), 100, y - 2, i === 0 ? 19 : 16, colors.white, i === 0 ? 900 : 700);
        ctx.restore();
      });
      break;
    }
    case 'moments': {
      atmosphere(ctx, t, 'lime');
      label(ctx, copyText(cfg, 'moments', 'label'));
      const list = sortedMoments(cfg).slice(0, 3);
      if (!list.length) { type(ctx, copyText(cfg, 'moments', 'empty'), 25, 280, 46, colors.white); break; }
      const chosen = selection.get('moments') || 0;
      const moment = list[chosen % list.length];
      for (let i = 2; i >= 1; i--) { ctx.save(); ctx.translate(180, 300); ctx.rotate(i * .10); round(ctx, -144, -142, 288, 314, 13, i === 1 ? colors.cyan : colors.violet); ctx.restore(); }
      photo(ctx, moment.image || cfg.cover, 25, 142, 310, 305, 13);
      const shade = ctx.createLinearGradient(0, 270, 0, 448); shade.addColorStop(0, 'transparent'); shade.addColorStop(1, '#000d'); fill(ctx, shade, 25, 270, 310, 178);
      line(ctx, `0${chosen + 1} / 0${list.length}`, 42, 355, 14, colors.lime, 800);
      type(ctx, moment.title, 42, 377, 30, colors.white, 265, 30);
      round(ctx, 18, 465, 324, 18 + wrappedLineCount(ctx, moment.note, 294, 15) * 20, 13, 'rgba(4,7,14,.91)');
      revealBlock(ctx, t, 640, () => wrapped(ctx, moment.note, 31, 477, 294, 15, 20, colors.white, 700, 3));
      round(ctx, 23, 548, 221, 27, 13, 'rgba(4,7,14,.9)');
      line(ctx, `${chosen + 1} / ${list.length}  ·  ${copyText(cfg, 'moments', 'hint')}`, 36, 554, 11, colors.white, 900);
      break;
    }
    case 'galleryTwo': gallery(ctx, cfg, t, true); break;
    case 'video': {
      atmosphere(ctx, t, 'coral');
      const clips = (cfg.videos || []).slice(0, 3);
      const clipIndex = (selection.get('video') || 0) % clips.length;
      const clip = clips[clipIndex];
      label(ctx, copyText(cfg, 'video', 'label'));
      round(ctx, 64, 111, 232, 402, 16, colors.cyan);
      photo(ctx, clip.poster || cfg.cover, 72, 120, 216, 384, 10);
      const video = story.querySelector('.story-section[data-scene="video"] video');
      if (video?.readyState >= 2 && video.currentSrc && video.dataset.clipIndex === String(clipIndex)) {
        try {
          ctx.save(); ctx.beginPath(); ctx.roundRect(72, 120, 216, 384, 10); ctx.clip();
          const scale = Math.max(216 / video.videoWidth, 384 / video.videoHeight);
          const w = video.videoWidth * scale, h = video.videoHeight * scale;
          ctx.drawImage(video, 72 + (216 - w) / 2, 120 + (384 - h) / 2, w, h); ctx.restore();
        } catch { ctx.restore(); }
      }
      const shade = ctx.createLinearGradient(0, 363, 0, 505); shade.addColorStop(0, 'transparent'); shade.addColorStop(1, '#000d'); fill(ctx, shade, 72, 363, 216, 142);
      line(ctx, `CLIP ${clipIndex + 1} OF ${clips.length} · ${copyText(cfg, 'video', clip.src?.includes('/demo-memory') ? 'demoBadge' : 'customerBadge')}`, 84, 400, 9, colors.white, 800);
      revealBlock(ctx, t, 390, () => wrapped(ctx, clip.title || copyText(cfg, 'video', 'fallbackTitle'), 84, 423, 190, 23, 25, colors.white, 800, 2));
      revealBlock(ctx, t, 750, () => wrapped(ctx, clip.caption || copyText(cfg, 'video', 'fallbackCaption'), 25, 551, 303, 13, 17, colors.white, 700, 2));
      break;
    }
    case 'photo': {
      atmosphere(ctx, t, 'pink');
      label(ctx, copyText(cfg, 'photo', 'label'));
      frame(ctx, cfg.favoritePhoto?.image || photos.at(-1), 41, 151, 278, 320, -.045, colors.white, t);
      type(ctx, copyText(cfg, 'photo', 'title'), 25, 493, 49, colors.pink);
      revealBlock(ctx, t, 700, () => wrapped(ctx, cfg.favoritePhoto?.caption || '', 25, 552, 307, 13, 17, colors.white, 500, 2));
      break;
    }
    case 'phrase': {
      atmosphere(ctx, t, 'violet');
      label(ctx, copyText(cfg, 'phrase', 'label'));
      for (let i = 0; i < 25; i++) {
        const height = 22 + (Math.sin(t / 250 + i * .58) + 1) * (18 + audioEnergy * 14);
        round(ctx, 23 + i * 13, 253 - height / 2, 5, height, 3, i % 2 ? colors.violet : colors.cyan);
      }
      type(ctx, `“${cfg.phrase}”`, 25, 335, 48, colors.white, 307, 49);
      revealBlock(ctx, t, 830, () => line(ctx, copyText(cfg, 'phrase', 'caption'), 25, 521, 14, colors.violet, 700));
      break;
    }
    case 'littleThings': {
      gradient(ctx, '#e5fa82', '#9ed4be');
      label(ctx, copyText(cfg, 'littleThings', 'label'), colors.black);
      type(ctx, copyText(cfg, 'littleThings', 'title'), 24, 134, 42, colors.black);
      round(ctx, 23, 302, 314, 275, 10, '#f5f5ea');
      line(ctx, copyText(cfg, 'littleThings', 'receipt'), 39, 321, 10, '#3c4932', 800);
      ctx.setLineDash([3, 5]); ctx.strokeStyle = '#63715a'; ctx.beginPath(); ctx.moveTo(39, 347); ctx.lineTo(321, 347); ctx.stroke(); ctx.setLineDash([]);
      (cfg.littleThings || []).slice(0, 3).forEach((thing, i) => {
        revealBlock(ctx, t, 520 + i * 180, () => {
          line(ctx, `0${i + 1}`, 39, 374 + i * 62, 14, '#536a41', 900);
          wrapped(ctx, thing, 73, 371 + i * 62, 236, 18, 20, colors.black, 700, 2);
        });
      });
      break;
    }
    case 'timeline': {
      atmosphere(ctx, t, 'coral');
      label(ctx, copyText(cfg, 'timeline', 'label'));
      type(ctx, copyText(cfg, 'timeline', 'title'), 24, 132, 42, colors.white);
      const items = sortedMoments(cfg).slice(0, 3);
      ctx.strokeStyle = colors.coral; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(43, 284); ctx.bezierCurveTo(59, 343, 23, 448, 43, 546); ctx.stroke();
      items.forEach((m, i) => {
        const y = 276 + i * 102;
        revealBlock(ctx, t, 500 + i * 180, () => {
          round(ctx, 37, y + 10, 13, 13, 7, colors.coral);
          photo(ctx, m.image || cfg.cover, 61, y, 76, 76, 7);
          line(ctx, (cfg.timelinePeriods?.[i] || (m.date ? new Date(`${m.date}T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : `MOMENT ${String(i + 1).padStart(2, '0')}`)).toUpperCase(), 149, y + 3, 10, colors.coral, 800);
          wrapped(ctx, m.title, 149, y + 24, 185, 17, 19, colors.white, 800, 2);
        });
      });
      break;
    }
    case 'soundtrack': {
      const track = currentTrack();
      atmosphere(ctx, t, 'lime');
      label(ctx, copyText(cfg, 'soundtrack', 'label'));
      ctx.save(); ctx.translate(180, 293);
      for (let i = 5; i >= 0; i--) {
        ctx.strokeStyle = i % 2 ? colors.cyan : colors.lime; ctx.globalAlpha = .17 + audioEnergy * .18;
        ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 137 + i * (7 + audioEnergy * 2), 137 + i * (7 + audioEnergy * 2), 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      ctx.save(); ctx.translate(180, 293); ctx.rotate(t / 15000); ctx.fillStyle = '#171717'; ctx.beginPath(); ctx.arc(0, 0, 132, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 7; i++) { ctx.strokeStyle = `rgba(255,255,255,${.05 + i * .009})`; ctx.beginPath(); ctx.arc(0, 0, 57 + i * 10, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.clip(); photo(ctx, track?.cover || cfg.cover, -68, -68, 136, 136); ctx.restore();
      type(ctx, track?.title || copyText(cfg, 'soundtrack', 'fallbackTitle'), 24, 435, 38, colors.lime);
      revealBlock(ctx, t, 670, () => {
        line(ctx, track?.artist || copyText(cfg, 'soundtrack', 'fallbackArtist'), 25, 518, 14, colors.white, 600);
        line(ctx, `${getMusicTracks(cfg).length ? trackIndex + 1 : 0} / ${getMusicTracks(cfg).length}`, 336, 520, 11, colors.white, 800, 'right');
      });
      round(ctx, 98, 550, 164, 49, 25, 'rgba(4,7,14,.92)');
      mediaIcon(ctx, 'previous', 122, 574, 21, colors.white);
      round(ctx, 156, 552, 48, 45, 24, colors.lime);
      mediaIcon(ctx, audio.paused ? 'play' : 'pause', 180, 574, 20, colors.black);
      mediaIcon(ctx, 'next', 238, 574, 21, colors.white);
      break;
    }
    case 'person': {
      atmosphere(ctx, t, 'pink');
      label(ctx, copyText(cfg, 'person', 'label'));
      const shine = ctx.createLinearGradient(40, 155, 315, 480);
      shine.addColorStop(0, colors.cyan); shine.addColorStop(.45, colors.violet); shine.addColorStop(1, colors.pink);
      ctx.save(); ctx.translate(180, 320); ctx.rotate(Math.sin(t / 2000) * .055); ctx.translate(-180, -320);
      round(ctx, 39, 147, 282, 363, 15, shine);
      photo(ctx, cfg.cover, 46, 155, 268, 274, 11);
      fill(ctx, 'rgba(8,9,17,.86)', 46, 416, 268, 86);
      line(ctx, copyText(cfg, 'person', 'badge'), 60, 438, 10, colors.cyan, 800);
      type(ctx, `${cfg.to}.`, 59, 452, 42, colors.white, 235, 40);
      ctx.restore();
      revealBlock(ctx, t, 760, () => line(ctx, copyText(cfg, 'person', 'caption'), 39, 535, 15, colors.white, 600));
      break;
    }
    case 'message': {
      gradient(ctx, '#251942', '#0b0a10');
      blob(ctx, 310, 330, 100, colors.violet, t);
      label(ctx, copyText(cfg, 'message', 'label'));
      type(ctx, copyText(cfg, 'message', 'salutation'), 24, 144, 45, colors.pink);
      revealBlock(ctx, t, 580, () => fittedParagraph(ctx, cfg.message, 26, 239, 306, 278, 20, 15, colors.white, 600));
      revealBlock(ctx, t, 1050, () => line(ctx, copyText(cfg, 'message', 'signoff'), 25, 547, 18, colors.pink, 700));
      break;
    }
    case 'summary': {
      atmosphere(ctx, t, 'pink');
      label(ctx, copyText(cfg, 'summary', 'label'));
      ctx.save(); ctx.translate(180, 198); ctx.rotate(Math.sin(t / 1500) * .035); ctx.translate(-180, -198);
      round(ctx, 81, 103, 198, 192, 11, colors.pink);
      photo(ctx, cfg.cover, 86, 108, 188, 182, 7);
      ctx.restore();
      type(ctx, copyText(cfg, 'summary', 'title'), 22, 306, 39, colors.white, 318, 38);
      round(ctx, 19, 399, 322, 185, 14, 'rgba(4,7,14,.95)');
      const mainSong = getMusicTracks(cfg)[0];
      const facts = [
        [copyText(cfg, 'summary', 'song'), mainSong?.title || cfg.music?.title], [copyText(cfg, 'summary', 'place'), cfg.favoritePlace?.name],
        [copyText(cfg, 'summary', 'moment'), sortedMoments(cfg)[0]?.title], [copyText(cfg, 'summary', 'days'), String(relationshipDays(cfg))],
        [copyText(cfg, 'summary', 'minutes'), relationshipMinutes(cfg).toLocaleString('en-US')], [copyText(cfg, 'summary', 'vibe'), cfg.topGenre],
      ];
      facts.forEach(([heading, value], i) => {
        const x = i % 2 ? 188 : 35, y = 414 + Math.floor(i / 2) * 53;
        revealBlock(ctx, t, 590 + Math.floor(i / 2) * 150 + (i % 2) * 70, () => {
          line(ctx, heading, x, y, 9, i % 2 ? colors.cyan : colors.pink, 900);
          line(ctx, shortText(value, 17), x, y + 16, 14, colors.white, 800);
        }, 9);
      });
      break;
    }
    case 'outro': {
      atmosphere(ctx, t, 'lime');
      frame(ctx, cfg.cover, 101, 136, 159, 180, -.07, colors.white, t);
      label(ctx, copyText(cfg, 'outro', 'label'));
      type(ctx, copyText(cfg, 'outro', 'title'), 22, 372, 57, colors.lime, 320, 55);
      revealBlock(ctx, t, 750, () => line(ctx, `${cfg.from}  +  ${cfg.to}`, 25, 534, 15, colors.white, 700));
      break;
    }
    default: atmosphere(ctx, t);
  }
  footer(ctx, cfg, index, total, scene.id);
}

function setupCanvas(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  return ctx;
}
function paintIndex(index) {
  const section = story.children[index];
  if (!section) return;
  const canvas = section.querySelector('canvas');
  renderScene(canvas.getContext('2d'), scenes[index], config, motionTime, index, scenes.length);
}
function paintNear() {
  for (const index of [current - 1, current, current + 1]) {
    paintIndex(index);
  }
}
function paintVisible() { paintIndex(current); }
function videoElement() { return story.querySelector('.story-section[data-scene="video"] video'); }
function stopVideo() {
  videoGeneration++;
  const video = videoElement();
  if (!video) return;
  video.pause(); video.classList.remove('is-visible');
  video.removeAttribute('src'); video.removeAttribute('data-clip-index');
  video.load();
}
function updateVideoControls() {
  const clips = (config.videos || []).slice(0, 3), video = videoElement();
  if (!video) return;
  const index = (selection.get('video') || 0) % clips.length;
  const clip = clips[index];
  const section = video.closest('.story-section');
  section.querySelector('.video-copy-label').textContent = `CLIP ${index + 1} OF ${clips.length} · ${copyText(config, 'video', clip?.src?.includes('/demo-memory') ? 'demoBadge' : 'customerBadge')}`;
  section.querySelector('.video-copy-title').textContent = clip?.title || copyText(config, 'video', 'fallbackTitle');
  section.querySelectorAll('[data-video-action="previous"],[data-video-action="next"]').forEach(button => { button.disabled = clips.length < 2; });
}
async function playVideo() {
  const video = videoElement(), clips = (config.videos || []).slice(0, 3);
  if (!video || !clips.length) return;
  const index = (selection.get('video') || 0) % clips.length;
  const generation = ++videoGeneration;
  if (video.dataset.clipIndex !== String(index)) {
    video.src = clips[index].src; video.dataset.clipIndex = String(index);
    video.load();
  }
  video.muted = true;
  if (video.ended) video.currentTime = 0;
  try {
    await video.play();
    if (generation === videoGeneration && scenes[current]?.id === 'video') video.classList.add('is-visible');
  } catch (error) {
    if (generation === videoGeneration) video.classList.remove('is-visible');
    if (error?.name !== 'AbortError' && generation === videoGeneration && scenes[current]?.id === 'video') toast('Video belum dapat diputar. Lanjutkan ceritanya dengan panah di samping.');
  }
  updateVideoControls();
}
function handleVideoAction(action) {
  const video = videoElement(), clips = (config.videos || []).slice(0, 3);
  if (!video || !clips.length) return;
  stopVideo();
  const index = selection.get('video') || 0;
  selection.set('video', (index + (action === 'next' ? 1 : -1) + clips.length) % clips.length);
  paintIndex(scenes.findIndex(scene => scene.id === 'video'));
  updateVideoControls();
  playVideo();
}
function updateMusicControls() {
  const playing = !audio.paused;
  $('#sound').setAttribute('aria-pressed', String(playing));
  $('#sound').setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
  const button = story.querySelector('[data-music-action="toggle"]');
  if (button) button.setAttribute('aria-label', playing ? 'Jeda musik' : 'Putar musik');
  const index = scenes.findIndex(scene => scene.id === 'soundtrack');
  if (index >= 0) paintIndex(index);
}
async function setMusicPlaying(playing) {
  if (!playing) { audio.pause(); updateMusicControls(); return; }
  if (!getMusicTracks(config).length) return;
  try {
    if (!analyser && new URL(audio.src, location.href).origin === location.origin && (window.AudioContext || window.webkitAudioContext)) {
      const context = new (window.AudioContext || window.webkitAudioContext)();
      const source = context.createMediaElementSource(audio);
      analyser = context.createAnalyser(); analyser.fftSize = 128;
      frequencies = new Uint8Array(analyser.frequencyBinCount);
      source.connect(analyser); analyser.connect(context.destination);
    }
    await audio.play();
  } catch (error) { if (error?.name !== 'AbortError') toast('Musik belum bisa diputar. Cerita tetap bisa dinikmati.'); }
  updateMusicControls();
}
function switchTrack(direction, autoplay = false) {
  const tracks = getMusicTracks(config);
  if (!tracks.length) return;
  const wasPlaying = autoplay || !audio.paused;
  trackIndex = (trackIndex + direction + tracks.length) % tracks.length;
  audio.pause();
  audio.src = tracks[trackIndex].url;
  audio.load();
  updateMusicControls();
  if (wasPlaying) setMusicPlaying(true);
}
function handleMusicAction(action) {
  if (action === 'toggle') { setMusicPlaying(audio.paused); return; }
  switchTrack(action === 'next' ? 1 : -1);
}
function build() {
  stopVideo();
  scenes = activeScenes(config);
  if (!scenes.length) { story.innerHTML = '<p class="empty">Aktifkan minimal satu section untuk melihat gift.</p>'; return; }
  story.innerHTML = scenes.map(scene => {
    const videoControls = scene.id === 'video' ? '<video class="scene-video" playsinline muted preload="none" crossorigin="anonymous"></video><div class="video-copy" aria-hidden="true"><span class="video-copy-label"></span><strong class="video-copy-title"></strong></div><div class="video-tools"><button type="button" data-video-action="previous" aria-label="Video sebelumnya">‹</button><button type="button" data-video-action="next" aria-label="Video berikutnya">›</button></div>' : '';
    const musicControls = scene.id === 'soundtrack' ? '<div class="soundtrack-controls"><button type="button" data-music-action="previous" aria-label="Lagu sebelumnya"></button><button type="button" class="music-play" data-music-action="toggle" aria-label="Putar musik"></button><button type="button" data-music-action="next" aria-label="Lagu berikutnya"></button></div>' : '';
    return `<section class="story-section" data-scene="${scene.id}" aria-label="${scene.label}"><div class="story-frame"><canvas class="story-canvas" aria-hidden="true"></canvas>${videoControls}${musicControls}</div><span class="sr-only">${scene.label}</span></section>`;
  }).join('');
  story.querySelectorAll('canvas').forEach(setupCanvas);
  const paths = new Set([config.cover, config.favoritePlace?.image, config.favoritePhoto?.image, ...(config.photos || []), ...(config.topPlaces || []).map(place => place.image), ...(config.moments || []).map(m => m.image), ...getMusicTracks(config).map(track => track.cover)]);
  paths.forEach(loadImage);
  selection.clear(); current = 0; trackIndex = 0; motionTime = 0; story.scrollTop = 0;
  const video = videoElement();
  if (video) {
    video.addEventListener('ended', () => {
      if (scenes[current]?.id !== 'video') return;
      const clips = (config.videos || []).slice(0, 3);
      if ((selection.get('video') || 0) < clips.length - 1) handleVideoAction('next');
    });
    video.addEventListener('error', () => {
      video.classList.remove('is-visible'); updateVideoControls();
      if (scenes[current]?.id === 'video' && video.hasAttribute('src')) toast('Video gagal dimuat. Foto preview tetap bisa dilihat.');
    });
    updateVideoControls();
  }
  $('#total-number').textContent = String(scenes.length).padStart(2, '0');
  audio.pause(); audio.src = currentTrack()?.url || '';
  $('#sound').disabled = !getMusicTracks(config).length;
  updateMusicControls();
  $('#opening-cover').src = config.cover || '';
  $('#opening-title').textContent = copyText(config, 'opening', 'title');
  $('#opening-byline').textContent = copyText(config, 'opening', 'byline');
  $('#opening-sticker').textContent = copyText(config, 'opening', 'sticker');
  $('#opening-hint').textContent = copyText(config, 'opening', 'hint');
  $('.opening-year').textContent = config.year;
  $('#gift-hint').textContent = config.access?.hint || '';
  $('#gift-password').value = '';
  $('#password-error').textContent = '';
  $('#password-gate').hidden = true;
  $('#opening').hidden = false;
  document.body.classList.add('opening-active');
  updateChrome(); paintNear();
}
function refreshOpening() {
  $('#opening-cover').src = config.cover || '';
  $('#opening-title').textContent = copyText(config, 'opening', 'title');
  $('#opening-byline').textContent = copyText(config, 'opening', 'byline');
  $('#opening-sticker').textContent = copyText(config, 'opening', 'sticker');
  $('#opening-hint').textContent = copyText(config, 'opening', 'hint');
  $('.opening-year').textContent = config.year;
  $('#gift-hint').textContent = config.access?.hint || '';
}
function loadPreview(next) {
  const wasViewing = $('#opening').hidden;
  const selectedScene = scenes[current]?.id;
  const previousIds = scenes.map(scene => scene.id).join(',');
  const previousTrackUrl = currentTrack()?.url;
  const previousVideoUrl = config.videos?.[selection.get('video') || 0]?.src;
  const wasPlaying = !audio.paused;
  config = structuredClone(next);
  const nextIds = activeScenes(config).map(scene => scene.id).join(',');
  if (previousIds !== nextIds) {
    build();
    if (wasViewing || new URLSearchParams(location.search).has('studio-preview')) {
      $('#opening').hidden = true;
      document.body.classList.remove('opening-active');
      const index = Math.max(0, scenes.findIndex(scene => scene.id === selectedScene));
      story.scrollTop = index * story.clientHeight;
      setCurrent(index);
      if (wasPlaying && getMusicTracks(config).length) setMusicPlaying(true);
    }
    return;
  }
  scenes = activeScenes(config);
  const paths = new Set([config.cover, config.favoritePlace?.image, config.favoritePhoto?.image, ...(config.photos || []), ...(config.topPlaces || []).map(place => place.image), ...(config.moments || []).map(moment => moment.image), ...getMusicTracks(config).map(track => track.cover)]);
  paths.forEach(loadImage);
  if (previousTrackUrl !== currentTrack()?.url) {
    audio.pause(); audio.src = currentTrack()?.url || '';
    if (wasPlaying && audio.src) setMusicPlaying(true);
  }
  $('#sound').disabled = !getMusicTracks(config).length;
  refreshOpening(); updateMusicControls(); paintNear();
  if (scenes[current]?.id === 'video' && wasViewing && previousVideoUrl !== config.videos?.[selection.get('video') || 0]?.src) playVideo();
}
function focusPreviewScene(id) {
  if (id === 'opening') {
    stopVideo(); audio.pause();
    $('#password-gate').hidden = true;
    $('#opening').hidden = false;
    document.body.classList.add('opening-active');
    refreshOpening();
    return;
  }
  const index = scenes.findIndex(scene => scene.id === id);
  if (index < 0) return;
  $('#opening').hidden = true;
  document.body.classList.remove('opening-active');
  story.children[index]?.scrollIntoView({ behavior: 'instant', block: 'start' });
  setCurrent(index);
  motionTime = Math.max(motionTime, 1800);
  updateChrome(); paintNear();
  if (id === 'video' && videoElement()?.paused) playVideo();
}
function updateChrome() {
  $('#current-number').textContent = String(current + 1).padStart(2, '0');
  $('#progress-fill').style.width = `${((current + 1) / scenes.length) * 100}%`;
  $('#next').hidden = current === scenes.length - 1;
}
function setCurrent(index) {
  index = Math.max(0, Math.min(scenes.length - 1, index));
  if (index === current) return;
  const leavingVideo = scenes[current]?.id === 'video' && scenes[index]?.id !== 'video';
  current = index;
  if (leavingVideo) stopVideo();
  motionTime = 0; updateChrome(); paintNear();
  if (scenes[current]?.id === 'video' && !$('#opening').hidden) return;
  if (scenes[current]?.id === 'video') playVideo();
}
function nearestSection() {
  const middle = story.scrollTop + story.clientHeight / 2;
  const index = Math.round((middle - story.clientHeight / 2) / story.clientHeight);
  setCurrent(index);
}
story.addEventListener('scroll', nearestSection, { passive: true });
story.addEventListener('click', event => {
  const section = event.target.closest('.story-section');
  if (!section) return;
  const videoButton = event.target.closest('[data-video-action]');
  if (videoButton) { handleVideoAction(videoButton.dataset.videoAction); return; }
  const musicButton = event.target.closest('[data-music-action]');
  if (musicButton) { handleMusicAction(musicButton.dataset.musicAction); return; }
  const id = section.dataset.scene;
  const length = id === 'moments' ? Math.min(3, sortedMoments(config).length) : config.photos?.length || 1;
  if (!['gallery', 'galleryTwo', 'moments'].includes(id) || !length) return;
  selection.set(id, ((selection.get(id) || 0) + 1) % length);
  paintIndex([...story.children].indexOf(section));
});
window.addEventListener('resize', () => { story.querySelectorAll('canvas').forEach(setupCanvas); paintNear(); });
function tick(now) {
  const minFrame = innerWidth <= 720 ? 1000 / 30 : 1000 / 60;
  const delta = lastPaint ? now - lastPaint : minFrame;
  if (!document.hidden && $('#opening').hidden && !reduceMotion && delta >= minFrame - 2) {
    if (analyser && !audio.paused) {
      analyser.getByteFrequencyData(frequencies);
      audioEnergy = Math.min(1, frequencies.slice(0, 24).reduce((sum, value) => sum + value, 0) / (24 * 160));
    } else audioEnergy *= .9;
    motionTime += Math.min(delta, 64); lastPaint = now; paintVisible();
  }
  raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { resumeMusicOnVisible = !audio.paused; audio.pause(); }
  else if (resumeMusicOnVisible) { resumeMusicOnVisible = false; setMusicPlaying(true); }
});
audio.addEventListener('play', updateMusicControls);
audio.addEventListener('pause', updateMusicControls);
audio.addEventListener('ended', () => switchTrack(1, true));
function unlockReplay() {
  $('#password-gate').hidden = true;
  $('#opening').hidden = true;
  document.body.classList.remove('opening-active');
  motionTime = 0; lastPaint = 0; paintNear();
  if (getMusicTracks(config).length) setMusicPlaying(true);
}
$('#start-replay').addEventListener('click', () => {
  if (config.access?.enabled !== false && config.access?.password) {
    $('#password-gate').hidden = false;
    $('#gift-password').focus();
  } else unlockReplay();
});
$('#password-gate').addEventListener('submit', event => {
  event.preventDefault();
  if ($('#gift-password').value === String(config.access?.password || '')) unlockReplay();
  else {
    $('#password-error').textContent = 'That is not the one. Try the hint below.';
    $('#gift-password').select();
  }
});
$('#gift-password').addEventListener('input', () => { $('#password-error').textContent = ''; });
$('#password-back').addEventListener('click', () => {
  $('#password-gate').hidden = true;
  $('#password-error').textContent = '';
  $('#start-replay').focus();
});
$('#next').addEventListener('click', () => story.children[current + 1]?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' }));
document.addEventListener('keydown', event => {
  if (!$('#opening').hidden) return;
  if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(event.key)) { event.preventDefault(); story.children[Math.min(current + 1, scenes.length - 1)]?.scrollIntoView({ behavior: 'smooth' }); }
  if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(event.key)) { event.preventDefault(); story.children[Math.max(current - 1, 0)]?.scrollIntoView({ behavior: 'smooth' }); }
});
$('#sound').addEventListener('click', () => setMusicPlaying(audio.paused));
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3900); }
async function exportCurrent() {
  const scene = scenes[current]; if (!scene) return;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
  const ctx = canvas.getContext('2d', { alpha: false }); ctx.scale(3, 3);
  renderScene(ctx, scene, config, Math.max(motionTime, 1700), current, scenes.length);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  const name = `us-replayed-${String(current + 1).padStart(2, '0')}-${scene.id}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try { await navigator.share({ files: [file], title: `${config.to}'s ${config.year} Replay` }); return; }
    catch (error) { if (error?.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Gambar section tersimpan. Kamu bisa unggah ke Instagram Story.');
}
$('#share').addEventListener('click', () => exportCurrent().catch(() => toast('Gambar belum siap. Coba lagi setelah foto selesai dimuat.')));
window.UsReplayed = {
  getConfig: () => structuredClone(config),
  getState: () => ({ opening: !$('#opening').hidden, passwordGate: !$('#password-gate').hidden, current: scenes[current]?.id, index: current, activeScenes: scenes.map(scene => scene.id), mediaSelection: Object.fromEntries(selection), trackIndex, trackTitle: currentTrack()?.title, musicPlaying: !audio.paused, videoPlaying: !!videoElement() && !videoElement().paused }),
  load: next => { config = structuredClone(next); build(); },
  updatePreview: loadPreview,
  focusScene: focusPreviewScene,
  shareCurrent: exportCurrent,
};
build(); raf = requestAnimationFrame(tick);
const publicGiftId = new URLSearchParams(location.search).get('gift');
if (/^(?:replay|auto)-[a-f0-9]{16}$/.test(publicGiftId || '')) {
  const apiOrigin = (new URLSearchParams(location.search).get('api') || window.US_REPLAYED_API_ORIGIN || 'https://api-us.for-you-always.my.id').replace(/\/$/, '');
  fetch(`${apiOrigin}/public/${publicGiftId}`).then(response => { if (!response.ok) throw Error('Gift belum tersedia.'); return response.json(); }).then(gift => window.UsReplayed.load(gift)).catch(() => toast('Gift belum dapat dibuka. Coba lagi sebentar.'));
}
document.fonts?.ready.then(paintNear);
if (window.parent !== window && (new URLSearchParams(location.search).has('studio-preview') || new URLSearchParams(location.search).has('studio-full'))) {
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'us-replayed:focus') { focusPreviewScene(event.data.scene); return; }
    if (!['us-replayed:preview', 'us-replayed:preview-full'].includes(event.data?.type)) return;
    if (event.data.type === 'us-replayed:preview-full') {
      config = structuredClone(event.data.config); build(); return;
    }
    loadPreview(event.data.config);
  });
  window.parent.postMessage({ type: 'us-replayed:ready' }, location.origin);
}
