import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || /Using the existing Unit 1 bake|Unit 1 lighting switch failed/.test(message.text())) {
      failures.push(message.text());
    }
  });
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  const lighting = page.locator('#room-lighting');
  const location = page.locator('#location');
  const open = id => page.goto(`${origin}/floor-explorer.html?room=${id}`, { waitUntil: 'domcontentloaded' });
  const walk = page.locator('#mode-walk');
  await open('unit-01--living');
  await lighting.waitFor({ state: 'visible', timeout: 60000 });
  assert.equal(await location.innerText(), 'Living');
  assert.equal(await lighting.textContent(), 'Normal');
  await page.locator('#walk-stats').click();
  await page.waitForFunction(() => document.querySelector('#viewer-stats').textContent.includes('triangles'));
  await page.locator('#walk-stats').click();
  await page.screenshot({ path: 'test-results/unit-01-normal.png' });
  await lighting.click();
  await page.waitForFunction(() => document.querySelector('#room-lighting').getAttribute('aria-pressed') === 'true');
  await page.screenshot({ path: 'test-results/unit-01-vibrant.png' });
  assert(requests.some(url => url.endsWith('/unit-01-lighting/vibrant-living-reflection.exr')));
  await page.locator('#mode-tour').click();
  await lighting.waitFor({ state: 'hidden' });
  await walk.click();
  await lighting.waitFor({ state: 'visible' });
  assert.equal(await lighting.textContent(), 'Vibrant');

  const roomNames = ['dining', 'kitchen', 'circulation', 'bedroom-primary', 'bedroom-inner', 'bedroom-outer',
    'toilet-primary', 'toilet-common', 'toilet-upper', 'balcony-living', 'balcony-kitchen'];
  for (const room of roomNames) {
    const probe = page.waitForResponse(response =>
      response.url().endsWith(`/unit-01-lighting/vibrant-${room}-reflection.exr`) && response.ok());
    await page.locator('#walk-location').selectOption(`unit-01--${room}`);
    await probe;
    await lighting.waitFor({ state: 'visible' });
    if (['kitchen', 'bedroom-primary', 'toilet-common', 'balcony-living'].includes(room)) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `test-results/unit-01-${room}.png` });
    } else await page.waitForTimeout(150);
  }
  assert(requests.some(url => url.endsWith('/styled-baked/unit-02.glb')));
  await page.locator('#back').click();
  await page.locator('#walk-hud').waitFor({ state: 'hidden' });
  await page.locator('#overview-stats').click();
  await page.waitForFunction(() => !document.querySelector('#viewer-stats').hidden);
  await page.locator('#overview-stats').click();

  requests.length = 0;
  await open('unit-02--living');
  await page.locator('#walk-hud').waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#location').textContent === 'Living');
  assert.equal(await location.innerText(), 'Living');
  assert.equal(await lighting.isVisible(), false);
  assert(requests.some(url => url.endsWith('/styled-detail/unit-02.glb')));
  assert(!requests.some(url => url.includes('/unit-01-lighting/')));
  requests.length = 0;
  await page.goto(`${origin}/floor-explorer.html?pano=unit-01--living`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#mode-tour').getAttribute('aria-pressed') === 'true');
  assert.equal(await lighting.isVisible(), false);
  assert(!requests.some(url => url.includes('/unit-01-lighting/')));
  assert.deepEqual(failures, []);

  const mobile = await browser.newPage({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
  await mobile.goto(`${origin}/floor-explorer.html?room=unit-01--living`, { waitUntil: 'domcontentloaded' });
  const mobileLighting = mobile.locator('#room-lighting');
  await mobileLighting.waitFor({ state: 'visible', timeout: 60000 });
  await mobileLighting.tap();
  await mobile.waitForFunction(() => document.querySelector('#room-lighting').getAttribute('aria-pressed') === 'true');
  await mobile.setViewportSize({ width: 750, height: 393 });
  await mobileLighting.tap();
  await mobile.waitForFunction(() => document.querySelector('#room-lighting').getAttribute('aria-pressed') === 'false');
  console.log('Unit 1 lighting, room changes, 360° return, and mobile toggle passed.');
} finally {
  await browser.close();
}
