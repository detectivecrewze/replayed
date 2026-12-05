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
    assert.equal(await page.locator('.step-tab').count(), 5);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `horizontal overflow at ${width}`);
    await page.screenshot({ path: new URL(`studio-about-${width}.png`, captures).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true });
    assert.equal(await page.locator('#preview-current').textContent(), 'Opening · Foto sampul');
    assert.equal(await page.locator('.form-card.is-editing').count(), 1);
    if (width !== 1440) assert.equal(await page.locator('#mobile-preview').isVisible(), false);
    await page.locator('[data-path="to"]').fill('Luna');
    await page.waitForTimeout(700);
    const live = page.frameLocator('#live-preview');
    if (width === 1440) {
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
    if (width === 1440) {
      await page.locator('[data-path="favoritePlace.name"]').focus();
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getState().current === 'place');
      assert.equal(await page.locator('#preview-current').textContent(), 'Our favorite place');
      assert.equal(await page.locator('.form-card.is-editing').count(), 1);
      await page.locator('[data-scene-card="moments"]').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('.preview-pane').isVisible(), true);
      assert.ok((await page.locator('.preview-pane').boundingBox()).y < 2);
    } else {
      await page.locator('[data-scene-card="place"] [data-preview-scene]').click();
      await page.waitForFunction(() => document.querySelector('#full-preview')?.contentWindow?.UsReplayed?.getState().current === 'place');
      assert.equal(await page.locator('#modal-title').textContent(), 'Our favorite place');
      await page.waitForFunction(() => { const frame = document.querySelector('#full-preview')?.contentWindow; const story = frame?.document.querySelector('#story'); return story && Math.abs(story.scrollTop - 3 * story.clientHeight) < 5; });
      if (width === 390) await page.screenshot({ path: new URL('studio-place-popup-390.png', captures).pathname.replace(/^\/([A-Z]:)/, '$1') });
      await page.locator('#close-preview').click();
    }
    if (width === 1440) {
      await page.locator('[data-upload="photos"]').setInputFiles(new URL('../assets/memory-03.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await page.waitForFunction(() => document.querySelectorAll('.media-thumb').length === 9);
      await page.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().photos.length === 9);
      assert.equal(await page.evaluate(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().photos.length), 9);
    }
    await page.screenshot({ path: new URL(`studio-moments-${width}.png`, captures).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true });
    await page.locator('[data-step="4"]').click();
    assert.equal(await page.locator('.scene-row').count(), 17);
    await page.locator('[data-full-preview]').click();
    assert.equal(await page.locator('#preview-modal').isVisible(), true);
    await page.waitForFunction(() => document.querySelector('#full-preview')?.contentWindow?.UsReplayed?.getConfig().to === 'Luna');
    assert.equal(await page.frameLocator('#full-preview').locator('#opening').isVisible(), true);
    await page.locator('#close-preview').click();
    assert.equal(await page.locator('#preview-modal').isVisible(), false);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Studio browser review passed: desktop, 390px, 320px; live preview, toggle, draft reload, full preview.');
} finally { await browser.close(); }
