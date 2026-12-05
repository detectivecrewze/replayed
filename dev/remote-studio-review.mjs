import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

if (!process.env.PLAYWRIGHT_MODULE || !process.env.CHROME_EXECUTABLE) throw Error('Playwright environment is required.');
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const line = (await readFile(new URL('../.env.smoke', import.meta.url), 'utf8')).trim();
const magic = new URL(line.slice('STUDIO_URL='.length));
const id = magic.hash.match(/(?:replay|auto)-[a-f0-9]{16}/)?.[0];
const api = 'https://us-replayed-api.aldoramadhan16.workers.dev';
const site = (process.env.STUDIO_ORIGIN || 'http://localhost:3137').replace(/\/$/, '');
const publicSite = (process.env.PUBLIC_SITE_ORIGIN || 'https://us.for-you-always.my.id').replace(/\/$/, '');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try { await page.goto(`${site}/studio.html?api=${encodeURIComponent(api)}${magic.hash}`, { waitUntil: 'domcontentloaded', timeout: 15000 }); }
  catch (error) { throw Error(`Studio navigation failed: ${error.message}`); }
  await page.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Studio gift terhubung');
  assert.equal(await page.locator('[data-path="to"]').inputValue(), 'Preview QA');
  assert.equal(new URL(page.url()).hash, magic.hash);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Studio gift terhubung');
  assert.equal(await page.locator('[data-path="to"]').inputValue(), 'Preview QA');
  assert.equal(new URL(page.url()).hash, magic.hash);
  await page.locator('[data-step="5"]').click();
  assert.equal(await page.locator('.finish-link input').inputValue(), `${publicSite}/${id}`);
  assert.ok(await page.locator('#gift-qr img').count() > 0);
  await page.locator('[data-download-card]:not([disabled])').waitFor({ timeout: 5000 }).catch(async error => {
    const state = await page.evaluate(() => ({ qrPresent: !!document.querySelector('#gift-qr canvas'), feedback: document.querySelector('#upload-feedback')?.textContent }));
    throw Error(`Card download unavailable: ${JSON.stringify(state)}. ${error.message}`);
  });
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-download-card]').click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /^us-replayed-.*\.png$/);
  const image = await readFile(await download.path());
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(image.readUInt32BE(16), 1080);
  assert.equal(image.readUInt32BE(20), 1350);
  if (process.env.CARD_CAPTURE) await writeFile(process.env.CARD_CAPTURE, image);
  await page.locator('[data-full-preview]').click();
  await page.waitForFunction(() => document.querySelector('#full-preview')?.contentWindow?.UsReplayed?.getConfig().to === 'Preview QA');
  await page.locator('#close-preview').click();
  assert.deepEqual(errors, []);
  await page.close();
  const publicPage = await browser.newPage();
  await publicPage.goto(`${site}/?gift=${id}&api=${encodeURIComponent(api)}`, { waitUntil: 'domcontentloaded' });
  await publicPage.waitForFunction(() => window.UsReplayed?.getConfig().to === 'Preview QA');
  await publicPage.close();
  if (site.startsWith('https://')) {
    const sharedPage = await browser.newPage();
    await sharedPage.goto(`${site}/${id}`, { waitUntil: 'domcontentloaded' });
    await sharedPage.waitForFunction(() => window.UsReplayed?.getConfig().to === 'Preview QA');
    assert.equal(new URL(sharedPage.url()).searchParams.get('gift'), id);
    await sharedPage.close();
  }
  console.log('Remote Studio review passed: magic link, published QR/link, full preview, recipient gift.');
} finally { await browser.close(); }
