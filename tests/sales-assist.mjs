import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { APARTMENT_RECORDS, getApartment } from '../src/aurelia/data/floorAvailability.js';
import { DEFAULT_FILTERS, estimateLoan, findApartments } from '../src/aurelia/data/residenceTools.js';

const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
assert.equal(new Set(APARTMENT_RECORDS.map(unit => unit.id)).size, APARTMENT_RECORDS.length);
assert.equal(Math.round(estimateLoan(8500000, 20, 8.5, 20).monthly), 59012);
assert.equal(estimateLoan(1200000, 0, 0, 10).monthly, 10000);
assert.equal(estimateLoan(1200000, 100, 8.5, 10).monthly, 0);
const matching = findApartments({ ...DEFAULT_FILTERS, bhk: '2', tower: 'tower-b', maxPrice: '220' });
assert(matching.length > 0 && matching.every(unit =>
  unit.bedrooms === 2 && unit.towerId === 'tower-b' && unit.status === 'available' && unit.price <= 22000000));
const staticPage = await readFile(new URL('../dist/residences/tower-a-unit-1201/index.html', import.meta.url), 'utf8');
assert.match(staticPage, /og:title" content="Unit 1201 · Tower A/);

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/?skipIntro=1`);
  const dock = page.getByRole('navigation', { name: 'Residence navigation' });
  await dock.waitFor();
  assert.equal(await page.locator('.navbar, .availability-dock').count(), 0);
  assert.equal(await dock.getByRole('button').count(), 5);
  const availability = dock.getByRole('switch', { name: 'Availability' });
  await availability.click();
  assert.equal(await availability.getAttribute('aria-checked'), 'true');
  await page.locator('.floor-overlay__svg.is-availability-visible').waitFor({ state: 'attached' });
  await availability.click();
  assert.equal(await availability.getAttribute('aria-checked'), 'false');
  await page.getByRole('button', { name: 'Inquire', exact: true }).click();
  await page.getByText('Private Enquiry', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Dismiss notice' }).click();
  await page.screenshot({ path: 'test-results/landing-dock.png' });
  await dock.getByRole('button', { name: 'Find a Home' }).click();
  const dialog = page.getByRole('dialog', { name: 'Find your home' });
  await dialog.getByLabel('Maximum budget (₹ lakh)').fill('10');
  await dialog.getByText(/No residences match/).waitFor();
  await dialog.getByRole('button', { name: 'Reset' }).click();
  await dialog.getByLabel('Bedrooms').selectOption('2');
  await dialog.getByLabel('Tower', { exact: true }).selectOption('tower-b');
  await dialog.getByLabel('Maximum budget (₹ lakh)').fill('220');
  const results = dialog.locator('.sa-result');
  assert.equal(await results.count(), Math.min(matching.length, 12));
  for (const result of await results.all()) assert.match(await result.innerText(), /Tower B/);
  await page.screenshot({ path: 'test-results/sales-finder.png' });
  for (let index = 0; index < 3; index++) {
    await results.nth(index).getByRole('button', { name: /Compare unit/ }).click();
  }
  assert(await results.nth(3).getByRole('button', { name: /Compare unit/ }).isDisabled());
  await results.first().getByRole('button', { name: /Save unit/ }).click();
  await dialog.getByRole('button', { name: 'Compare (3)', exact: true }).click();
  assert.equal(await page.locator('.sa-table thead th').count(), 4);
  await page.getByRole('button', { name: 'Saved (1)' }).click();
  assert.equal(await page.locator('.sa-result').count(), 1);
  await page.getByRole('button', { name: 'Estimate EMI' }).click();
  const home = matching[0];
  const initialEmi = await page.locator('.sa-loan strong').innerText();
  await page.getByRole('slider', { name: /Down payment/ }).focus();
  await page.keyboard.press('End');
  assert.notEqual(await page.locator('.sa-loan strong').innerText(), initialEmi);
  await page.getByRole('button', { name: 'Saved (1)' }).click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const share = await page.getByLabel('Residence link').inputValue();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await page.getByText('Link copied.').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), share);
  await page.goto(share);
  const selected = getApartment(home.id);
  const card = page.locator(`[data-unit-id="${selected.id}"]`);
  await card.locator('[aria-expanded=true]').waitFor();
  const walkthrough = page.waitForURL(/floor-explorer\.html\?.*fromUnit=/);
  await card.getByRole('button', { name: 'View in 3D' }).click();
  await walkthrough;
  assert(page.url().includes(`fromUnit=${selected.id}`));
  await page.goto(`${origin}/?skipIntro=1`);
  await page.locator('#top').getByRole('button', { name: 'Find a home' }).click();
  await page.getByRole('button', { name: 'Saved (1)' }).click();
  assert.equal(await page.locator('.sa-result').count(), 1);
  await page.getByRole('button', { name: 'Find a home', exact: true }).last().click();
  await page.getByRole('button', { name: 'Highlight matches on towers' }).click();
  await page.locator('.floor-mask-path.is-match').first().waitFor({ state: 'attached' });
  assert.deepEqual(errors, []);

  const mobile = await browser.newPage({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
  await mobile.goto(`${origin}/?skipIntro=1`);
  const mobileDock = mobile.getByRole('navigation', { name: 'Residence navigation' });
  await mobileDock.waitFor();
  for (const viewport of [{ width: 320, height: 640 }, { width: 720, height: 393 }, { width: 393, height: 720 }]) {
    await mobile.setViewportSize(viewport);
    const bounds = await mobileDock.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height);
    assert(await mobileDock.evaluate(element => element.scrollWidth <= element.clientWidth));
  }
  await mobile.screenshot({ path: 'test-results/landing-dock-mobile.png' });
  await mobileDock.getByRole('button', { name: 'Find a Home' }).tap();
  await mobile.getByRole('dialog', { name: 'Find your home' }).waitFor();
  assert(await mobile.locator('.sa-dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.equal(await mobile.getByLabel('Bedrooms').isVisible(), false);
  await mobile.getByRole('button', { name: 'Filter homes' }).tap();
  await mobile.getByLabel('Bedrooms').selectOption('3');
  await mobile.getByRole('button', { name: 'Hide filters' }).tap();
  await mobile.screenshot({ path: 'test-results/sales-mobile.png' });
  await mobile.getByRole('button', { name: 'Close residence tools' }).tap();
  await mobileDock.getByRole('button', { name: 'Residence', exact: true }).tap();
  await mobile.getByRole('button', { name: 'Find a home' }).tap();
  await mobile.getByRole('dialog', { name: 'Find your home' }).waitFor();
  console.log('Inventory, filtering, comparison, persistence, EMI, links, tower highlights and mobile navigation passed.');
} finally {
  await browser.close();
}
