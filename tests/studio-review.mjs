import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

if (!process.env.PLAYWRIGHT_MODULE || !process.env.CHROME_EXECUTABLE) {
  console.log('Optional Studio browser review: set PLAYWRIGHT_MODULE and CHROME_EXECUTABLE.');
  process.exit(0);
}
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
const captures = new URL('../captures/', import.meta.url);
await mkdir(captures, { recursive: true });
const errors = [];
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 844 } });
    page.on('pageerror', error => errors.push(`${width}: ${error.message}`));
    await page.goto(process.env.STUDIO_URL || 'http://127.0.0.1:3137/studio.html', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('#save-status').textContent !== 'Memuat draft…');
    assert.equal(await page.locator('.step-tab').count(), 6);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `horizontal overflow at ${width}`);
    await page.screenshot({ path: new URL(`studio-about-${width}.png`, captures).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true });
    assert.equal(await page.locator('#preview-current').textContent(), 'Opening · Foto sampul');
    assert.equal(await page.locator('.form-card.is-editing').count(), 1);
    if (width !== 1440) assert.equal(await page.locator('#mobile-preview').isVisible(), false);
    await page.locator('[data-path="to"]').fill('Luna');
    if (width === 1440) {
      assert.equal(await page.locator('[data-path="startDate"]').count(), 1);
      assert.match(await page.locator('[data-path="startDate"]').locator('xpath=..').textContent(), /Tanggal jadian/);
      await page.locator('.choice').filter({ hasText: 'Crush' }).click();
      assert.match(await page.locator('[data-path="startDate"]').locator('xpath=..').textContent(), /Pertama dekat sejak/);
      await page.locator('.choice').filter({ hasText: 'Couple' }).click();
    }
    await page.waitForTimeout(700);
    const live = page.frameLocator('#live-preview');
    if (width === 1440) {
      assert.equal(await page.locator('#live-preview').evaluate(frame => frame.offsetWidth), 390);
      const phone = await page.locator('.phone').boundingBox();
      const context = await page.locator('.preview-context').boundingBox();
      assert.ok(phone.y >= context.y + context.height, 'phone preview must not cover its scene label');
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().to === 'Luna');
      assert.equal(await live.locator('#opening-title').textContent(), "Luna, this one's for you.");
      await page.locator('[data-upload="cover"]').setInputFiles(new URL('../assets/memory-02.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().cover.startsWith('data:image/jpeg'));
      await page.locator('details.form-card').filter({ has: page.locator('[data-scene-toggle="year"]') }).locator('summary').click();
      await page.locator('.scene-row').filter({ has: page.locator('[data-scene-toggle="year"]') }).locator('label').click();
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getState().current === 'year');
      assert.match(await page.locator('#preview-state').textContent(), /DIMATIKAN/);
      assert.equal(await page.locator('#scene-total').textContent(), '16 SCENES');
      await page.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Draft tersimpan di browser ini');
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelector('[data-path="to"]')?.value === 'Luna');
      assert.equal(await page.locator('[data-scene-toggle="year"]').first().isChecked(), false);
    }
    await page.locator('[data-step="1"]').click();
    assert.equal(await page.locator('[data-scene-card="gallery"]').count(), 1);
    assert.equal(await page.locator('[data-path^="moments."][data-path$=".date"]').count(), 0);
    if (width === 1440) {
      await page.locator('[data-path="favoritePlace.name"]').focus();
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getState().current === 'place');
      assert.equal(await page.locator('#preview-current').textContent(), 'Our favorite place');
      assert.equal(await page.locator('.form-card.is-editing').count(), 1);
      await page.locator('[data-scene-card="moments"]').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('.preview-pane').isVisible(), true);
      assert.ok(Math.abs((await page.locator('.preview-pane').boundingBox()).y - 78) < 2);
      assert.ok(Math.abs((await page.locator('.studio-header').boundingBox()).y) < 2);
      const momentSwitch = page.locator('[data-scene-card="moments"] .switch').first();
      await momentSwitch.scrollIntoViewIfNeeded();
      const positionBeforeToggle = await page.evaluate(() => scrollY);
      await momentSwitch.click();
      assert.ok(Math.abs((await page.evaluate(() => scrollY)) - positionBeforeToggle) < 12, 'scene toggle must keep the editor at its current position');
      await momentSwitch.click();
    } else {
      await page.locator('[data-scene-card="place"] [data-preview-scene]').click();
      await page.waitForFunction(() => document.querySelector('#full-preview')?.contentWindow?.UsReplayed?.getState().current === 'place');
      assert.equal(await page.locator('#modal-title').textContent(), 'Our favorite place');
      await page.waitForFunction(() => { const frame = document.querySelector('#full-preview')?.contentWindow; const story = frame?.document.querySelector('#story'); return story && Math.abs(story.scrollTop - 3 * story.clientHeight) < 5; });
      if (width === 390) await page.screenshot({ path: new URL('studio-place-popup-390.png', captures).pathname.replace(/^\/([A-Z]:)/, '$1') });
      await page.locator('#close-preview').click();
    }
    if (width === 1440) {
      const topPlaces = page.locator('[data-scene-card="topPlaces"]');
      await topPlaces.locator('summary').click();
      await topPlaces.locator('[data-upload-target="topPlaces.0.image"]').setInputFiles(new URL('../assets/memory-04.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().topPlaces[0].image.startsWith('data:image/jpeg'));
      assert.equal(await topPlaces.getAttribute('open'), '');
      await page.locator('[data-scene-card="place"]').scrollIntoViewIfNeeded();
      const positionBeforeUpload = await page.evaluate(() => scrollY);
      await page.locator('[data-upload="section-photo"][data-upload-target="favoritePlace.image"]').setInputFiles(new URL('../assets/memory-04.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().favoritePlace.image.startsWith('data:image/jpeg'));
      assert.ok(Math.abs((await page.evaluate(() => scrollY)) - positionBeforeUpload) < 12, 'photo upload must keep the editor at its current position');
      assert.equal(await page.locator('[data-photo-target="favoritePlace.image"]').inputValue(), 'custom');
      assert.equal(await page.locator('.media-thumb').count(), 8);
      await page.locator('[data-upload="photos"]').setInputFiles(new URL('../assets/memory-03.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await page.waitForFunction(() => document.querySelectorAll('.media-thumb').length === 9);
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().photos.length === 9);
      assert.equal(await page.evaluate(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().photos.length), 9);
      await page.locator('[data-remove-photo="8"]').click();
      assert.equal(await page.locator('#delete-dialog').isVisible(), true);
      await page.locator('#cancel-delete').click();
      assert.equal(await page.locator('.media-thumb').count(), 9);
      await page.locator('[data-remove-photo="8"]').click();
      await page.locator('#confirm-delete').click();
      assert.equal(await page.locator('.media-thumb').count(), 8);
      await page.locator('[data-scene-card="timeline"] summary').click();
      await page.locator('[data-path="timelinePeriods.0"]').fill('April 2024');
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().timelinePeriods[0] === 'April 2024');
    }
    await page.screenshot({ path: new URL(`studio-moments-${width}.png`, captures).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true });
    if (width === 1440) {
      await page.locator('[data-jump-video]').click();
      assert.equal(await page.locator('[data-upload="video-replace"]').count(), 2);
      await page.locator('#music-search').fill('About You');
      assert.ok(await page.locator('[data-add-song]').count() >= 1);
      assert.ok(await page.locator('[data-preview-song]').count() >= 1);
      await page.screenshot({ path: new URL('studio-music-1440.png', captures).pathname.replace(/^\/([A-Z]:)/, '$1') });
      assert.match(await page.locator('[data-scene-card="video"]').textContent(), /20 MB/);
      await page.locator('[data-upload="video"]').setInputFiles({ name: 'too-large.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(20 * 1024 * 1024 + 1) });
      assert.match(await page.locator('#upload-feedback').textContent(), /20 MB/);
      assert.equal(await page.locator('#upload-feedback').isVisible(), true);
      await page.locator('[data-step="2"]').click();
      await page.locator('[data-path="message"]').fill('Satu cerita yang selalu ingin aku ingat. '.repeat(20));
      assert.ok((await page.locator('[data-path="message"]').inputValue()).trim().split(/\s+/).length <= 55);
      assert.match(await page.locator('.word-counter').textContent(), /55\/55 kata/);
      await page.locator('[data-path="message"]').focus();
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getState().current === 'message');
      await page.screenshot({ path: new URL('studio-message-long-1440.png', captures).pathname.replace(/^\/([A-Z]:)/, '$1') });
    }
    await page.locator('[data-step="4"]').click();
    assert.equal(await page.locator('.scene-row').count(), 17);
    await page.locator('[data-full-preview]').click();
    assert.equal(await page.locator('#preview-modal').isVisible(), true);
    await page.waitForFunction(() => document.querySelector('#full-preview')?.contentWindow?.UsReplayed?.getConfig().to === 'Luna');
    assert.equal(await page.frameLocator('#full-preview').locator('#opening').isVisible(), true);
    await page.locator('#close-preview').click();
    assert.equal(await page.locator('#preview-modal').isVisible(), false);
    await page.locator('[data-step="5"]').click();
    assert.equal(await page.locator('.finish-share').count(), 1);
    assert.equal(await page.locator('.finish-link button').isDisabled(), true);
    if (width === 1440) await page.screenshot({ path: new URL('studio-finish-1440.png', captures).pathname.replace(/^\/([A-Z]:)/, '$1') });
    await page.locator('[data-full-preview]').click();
    assert.equal(await page.locator('#preview-modal').isVisible(), true);
    await page.locator('#close-preview').click();
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Studio browser review passed: desktop, 390px, 320px; live preview, toggle, draft reload, full preview.');
} finally { await browser.close(); }
