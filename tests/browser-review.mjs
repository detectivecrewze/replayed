import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

if (!process.env.PLAYWRIGHT_MODULE || !process.env.CHROME_EXECUTABLE) {
  console.log('Optional browser review: set PLAYWRIGHT_MODULE and CHROME_EXECUTABLE.');
  process.exit(0);
}
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
const capture = new URL('../captures/', import.meta.url);
await mkdir(capture, { recursive: true });
const errors = [];
const viewports = process.env.VIEWPORTS ? process.env.VIEWPORTS.split(',').map(Number) : [1440, 320, 390, 428];
try {
  for (const width of viewports) {
    const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 844 }, acceptDownloads: true });
    page.on('pageerror', error => errors.push(`${width}: ${error.message}`));
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:3137/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.story-section').count(), 17);
    assert.equal(await page.locator('#sound svg').count(), 1);
    assert.equal(await page.locator('.soundtrack-controls').textContent(), '');
    assert.equal(await page.locator('[data-mode]').count(), 0);
    assert.equal(await page.evaluate(() => window.UsReplayed.getState().opening), true);
    await page.screenshot({ path: new URL(`opening-${width}.png`, capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
    await page.click('#start-replay');
    assert.equal(await page.evaluate(() => window.UsReplayed.getState().passwordGate), true);
    assert.equal(await page.locator('#gift-hint').textContent(), 'Makanan kesukaan aku?');
    if (width === 390) await page.screenshot({ path: new URL('password-gate-390.png', capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
    await page.fill('#gift-password', 'wrong');
    await page.click('.password-unlock');
    assert.equal(await page.evaluate(() => window.UsReplayed.getState().opening), true);
    await page.fill('#gift-password', '123');
    await page.click('.password-unlock');
    assert.equal(await page.evaluate(() => window.UsReplayed.getState().opening), false);
    if (width === 390) {
      await page.waitForTimeout(420);
      await page.screenshot({ path: new URL('story-intro-entering-390.png', capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
    }
    if (width === 390) await page.waitForFunction(() => { const audio = document.querySelector('#audio'); return audio.readyState >= 2 && audio.currentTime > .5; }, null, { timeout: 15000 });
    assert.equal(await page.locator('#track-info').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}`);
    for (const [index, id] of [[0, 'intro'], [1, 'year'], [2, 'gallery'], [3, 'place'], [4, 'topPlaces'], [5, 'moments'], [6, 'galleryTwo'], [7, 'video'], [8, 'photo'], [9, 'phrase'], [10, 'littleThings'], [11, 'timeline'], [12, 'soundtrack'], [13, 'person'], [14, 'message'], [15, 'summary'], [16, 'outro']]) {
      await page.evaluate(i => { document.querySelectorAll('.story-section')[i].scrollIntoView({ behavior: 'instant' }); }, index);
      await page.waitForTimeout(320);
      assert.equal(await page.evaluate(() => window.UsReplayed.getState().current), id);
      const canvas = page.locator(`.story-section[data-scene="${id}"] canvas`);
      const ink = await canvas.evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 400) if (d[j] + d[j + 1] + d[j + 2] > 65) n++; return n; });
      assert.ok(ink > 100, `${id} blank at ${width}`);
      if (width === 390) await page.screenshot({ path: new URL(`story-${id}-${width}.png`, capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
      if (width === 390 && ['intro', 'gallery', 'soundtrack', 'summary'].includes(id)) {
        await page.waitForTimeout(1400);
        await page.screenshot({ path: new URL(`story-${id}-revealed-${width}.png`, capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
      }
      if (width === 1440 && ['intro', 'gallery', 'topPlaces', 'video', 'soundtrack', 'summary'].includes(id)) await page.screenshot({ path: new URL(`story-${id}-${width}.png`, capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
      if (width === 390 && id === 'gallery') {
        await page.click('.story-section[data-scene="gallery"] canvas', { position: { x: 180, y: 250 } });
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().mediaSelection.gallery), 1);
      }
      if (width === 390 && id === 'video') {
        await page.waitForFunction(() => { const v = document.querySelector('.scene-video'); return !v.paused && v.readyState >= 2; });
        assert.equal(await page.locator('[data-video-action="play"]').count(), 0);
        await page.screenshot({ path: new URL('story-video-playing-390.png', capture).pathname.replace(/^\/([A-Z]:)/, '$1') });
        const videoDownload = page.waitForEvent('download');
        await page.click('#share');
        assert.ok((await videoDownload).suggestedFilename().endsWith('.png'));
        await page.click('[data-video-action="next"]');
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().mediaSelection.video), 1);
        await page.waitForFunction(() => { const v = document.querySelector('.scene-video'); return !v.paused && v.dataset.clipIndex === '1'; });
      }
      if (width === 390 && id === 'photo') {
        await page.waitForTimeout(500);
        assert.equal(await page.evaluate(() => document.querySelector('.scene-video').getAttribute('src')), null);
        assert.doesNotMatch(await page.locator('#toast').textContent(), /Video (belum|gagal)/i);
      }
      if (width === 390 && id === 'soundtrack') {
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().trackTitle), 'About You');
        await page.click('[data-music-action="next"]');
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().trackTitle), 'Ivy');
        await page.waitForFunction(() => { const audio = document.querySelector('#audio'); return audio.readyState >= 2 && audio.currentTime > .5; }, null, { timeout: 15000 });
        await page.click('[data-music-action="previous"]');
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().trackTitle), 'About You');
        await page.click('[data-music-action="previous"]');
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().trackTitle), 'Everything u are');
        await page.waitForFunction(() => { const audio = document.querySelector('#audio'); return audio.readyState >= 2 && audio.currentTime > .5; }, null, { timeout: 15000 });
        await page.click('[data-music-action="next"]');
        assert.equal(await page.evaluate(() => window.UsReplayed.getState().trackTitle), 'About You');
      }
    }
    await page.evaluate(() => document.querySelector('.story-section').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(220);
    const download = page.waitForEvent('download');
    await page.click('#share');
    const sharedFile = await download;
    assert.ok(sharedFile.suggestedFilename().endsWith('.png'));
    const png = await readFile(await sharedFile.path());
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1920);
    if (width === 390) await writeFile(new URL('share-intro-390.png', capture), png);
    await page.goto(`${process.env.PREVIEW_URL || 'http://127.0.0.1:3137/'}?mode=crush`, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('.story-section').count(), 17);
    assert.equal(await page.evaluate(() => window.UsReplayed.getConfig().mode), 'crush');
    await page.evaluate(() => { const c = window.UsReplayed.getConfig(); c.enabledScenes.topPlaces = false; window.UsReplayed.load(c); });
    assert.equal(await page.locator('.story-section').count(), 16);
    assert.equal(await page.locator('.story-section[data-scene="place"]').count(), 1);
    assert.equal(await page.locator('.story-section[data-scene="topPlaces"]').count(), 0);
    await page.evaluate(() => { const c = window.UsReplayed.getConfig(); c.enabledScenes = Object.fromEntries(Object.keys(c.enabledScenes).map(k => [k, k === 'place'])); window.UsReplayed.load(c); });
    assert.equal(await page.locator('.story-section').count(), 1);
    await page.evaluate(() => { const c = window.UsReplayed.getConfig(); c.access.enabled = false; window.UsReplayed.load(c); });
    await page.click('#start-replay');
    assert.equal(await page.evaluate(() => window.UsReplayed.getState().opening), false);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ viewports, sections: 17, sharePng: true, errors }, null, 2));
} finally { await browser.close(); }
