import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

if (!process.env.PLAYWRIGHT_MODULE || !process.env.CHROME_EXECUTABLE) throw Error('Playwright environment is required.');
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
const captures = new URL('../captures/', import.meta.url);
await mkdir(captures, { recursive: true });
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:3140/admin', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#total-count')?.textContent !== '—');
    assert.equal(await page.locator('#login-panel').isVisible(), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: new URL(`admin-${width}.png`, captures).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true });
    if (width === 1440 && process.env.ADMIN_REVIEW_CREATE_DELETE === '1') {
      assert.equal(await page.locator('#from,#to,#create-form input').count(), 0);
      await page.locator('#create-form button[type="submit"]').click();
      await page.locator('#new-link code').waitFor();
      const studioUrl = await page.locator('#new-link code').textContent();
      const id = studioUrl.match(/auto-[a-f0-9]{16}/)?.[0];
      assert.ok(id);
      const token = new URL(studioUrl).hash.split('.')[1];
      const newTabPromise = context.waitForEvent('page');
      await page.locator('#open-new-studio').click();
      const studio = await newTabPromise;
      await studio.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Studio gift terhubung');
      assert.equal(await studio.locator('[data-path="from"]').inputValue(), '');
      assert.equal(await studio.locator('[data-path="to"]').inputValue(), '');
      await studio.close();
      await page.locator(`[data-delete-gift="${id}"]`).click();
      assert.equal(await page.locator('#delete-gift-dialog').isVisible(), true);
      await page.locator('#cancel-delete-gift').click();
      assert.equal(await page.locator(`[data-delete-gift="${id}"]`).count(), 1);
      await page.locator(`[data-delete-gift="${id}"]`).click();
      await page.locator('#confirm-delete-gift').click();
      await page.waitForFunction(giftId => !document.querySelector(`[data-delete-gift="${giftId}"]`), id);
      const denied = await page.request.get(`https://api-us.for-you-always.my.id/studio/${id}`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(denied.status(), 401);
      console.log('Admin QA passed: one-click auto ID, empty Studio, confirmed KV deletion.');
    }
    if (width === 1440 && process.env.ADMIN_REVIEW_CREATE === '1') {
      await page.locator('#create-form button[type="submit"]').click();
      await page.locator('#new-link code').waitFor();
      const customerLink = await page.locator('#new-link code').textContent();
      const id = customerLink.match(/auto-[a-f0-9]{16}/)?.[0];
      assert.ok(id);
      assert.match(customerLink, /^https:\/\/us\.for-you-always\.my\.id\/studio#edit=/);
      const newTabPromise = context.waitForEvent('page');
      await page.locator('#open-new-studio').click();
      const studio = await newTabPromise;
      await studio.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Studio gift terhubung');
      assert.equal(await studio.locator('[data-path="to"]').inputValue(), '');
      await studio.locator('[data-path="from"]').fill('Admin QA');
      await studio.locator('[data-path="to"]').fill('Local Upload QA');
      await studio.locator('[data-upload="cover"]').setInputFiles(new URL('../assets/memory-01.webp', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
      await studio.waitForFunction(() => document.querySelector('#live-preview')?.contentWindow?.UsReplayed?.getConfig().cover.startsWith('https://'));
      await studio.locator('[data-step="4"]').click();
      await studio.locator('[data-publish-gift]').first().click();
      await studio.locator('.finish-link input').waitFor();
      const giftUrl = await studio.locator('.finish-link input').inputValue();
      assert.equal(giftUrl, `https://us.for-you-always.my.id/${id}`);
      const share = await page.request.get(giftUrl);
      assert.equal(share.status(), 200);
      assert.match(await share.text(), /Local Upload QA — Us, Replayed/);
      console.log(`Admin QA created and published ${id} in real KV/R2.`);
      await studio.close();
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('Admin dashboard review passed: desktop and mobile; real KV list.');
} finally { await browser.close(); }
