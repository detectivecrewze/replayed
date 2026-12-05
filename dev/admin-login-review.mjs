import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

if (!process.env.PLAYWRIGHT_MODULE || !process.env.CHROME_EXECUTABLE) throw Error('Playwright environment is required.');
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const line = (await readFile(new URL('../.env.admin', import.meta.url), 'utf8')).split(/\r?\n/).find(value => value.startsWith('US_REPLAYED_DASHBOARD_PASSWORD='));
if (!line) throw Error('Dashboard password file is missing.');
const password = line.slice('US_REPLAYED_DASHBOARD_PASSWORD='.length).trim();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await context.newPage();
  await page.goto(process.env.ADMIN_URL || 'http://localhost:3137/admin.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#admin-password').fill(password);
  await page.locator('#login-form button').click();
  await page.locator('.gift-row').first().waitFor();
  assert.equal(await page.locator('#login-panel').isVisible(), false);
  const tabPromise = context.waitForEvent('page');
  await page.locator('.gift-row [data-studio]').first().click();
  const studio = await tabPromise;
  await studio.waitForFunction(() => document.querySelector('#save-status')?.textContent === 'Studio gift terhubung');
  assert.equal(new URL(studio.url()).hash, '');
  await context.close();
  console.log('Admin login review passed: authenticated list and Studio access.');
} finally { await browser.close(); }
