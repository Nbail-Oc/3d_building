import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import { describe, formatRoomArea } from '../src/plan.js';

assert.match(describe({ unit: '01', kind: 'living', area: 18.39, dimensions: '3.35 × 5.49 m' }), /198 sq ft carpet/);
assert.match(formatRoomArea({ unit: '01', kind: 'balcony', area: 4.95 }), /53 sq ft floor area/);
assert.equal(formatRoomArea({ area: 0 }), '');

const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(`${origin}/floor-explorer.html?unit=01`);
  await page.locator('#scene[data-ready=true]').waitFor({ timeout: 45000 });
  const scene = page.locator('#scene');
  const pose = () => page.evaluate(() => window.__floorViewer.menuPose);
  const distance = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));
  const pan = page.getByRole('button', { name: 'Pan view' });
  await pan.click();
  assert.equal(await pan.getAttribute('aria-pressed'), 'true');
  const bounds = await scene.boundingBox();
  await page.mouse.move(bounds.x + bounds.width * .32, bounds.y + bounds.height * .47);
  const start = await pose();
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .43, bounds.y + bounds.height * .52, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const dragged = await pose();
  assert(distance(dragged.target, start.target) > .1);
  assert(distance(dragged.camera.map((value, index) => value - dragged.target[index]),
    start.camera.map((value, index) => value - start.target[index])) < .02);
  await scene.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  assert(distance((await pose()).target, dragged.target) > .02);
  await pan.click();
  assert.equal(await pan.getAttribute('aria-pressed'), 'false');
  const beforeOrbit = await pose();
  await page.mouse.move(bounds.x + bounds.width * .36, bounds.y + bounds.height * .43);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .41, bounds.y + bounds.height * .43, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(230);
  const orbited = await pose();
  assert(distance(orbited.target, beforeOrbit.target) < .02);
  assert(distance(orbited.camera, beforeOrbit.camera) > .1);
  await page.getByRole('button', { name: 'Reset camera' }).click();
  await page.screenshot({ path: 'test-results/explorer-pan-and-labels.png' });

  const labels = page.getByRole('button', { name: 'Labels', exact: true });
  await labels.click();
  const living = page.locator('.room-button[data-room-id="unit-01--living"]');
  assert.match(await living.innerText(), /198 sq ft carpet/);
  await living.click();
  const location = page.locator('#room-location');
  await page.waitForFunction(() => document.querySelector('#location').textContent === 'Living');
  assert.equal(await location.isVisible(), false);
  await labels.click();
  await location.waitFor();
  assert.match(await location.innerText(), /11'0" X 18'0".*198 sq ft carpet/);
  assert.equal(await page.locator('#walk-label').count(), 0);
  await page.screenshot({ path: 'test-results/explorer-room-details.png' });

  const mobile = await browser.newPage({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
  await mobile.goto(`${origin}/floor-explorer.html?unit=01`);
  await mobile.locator('#scene[data-ready=true]').waitFor({ timeout: 45000 });
  await mobile.getByRole('button', { name: 'Pan view' }).tap();
  const input = await mobile.context().newCDPSession(mobile);
  const mobileBounds = await mobile.locator('#scene').boundingBox();
  const x = mobileBounds.x + mobileBounds.width * .45;
  const y = mobileBounds.y + mobileBounds.height * .55;
  const before = await mobile.evaluate(() => window.__floorViewer.menuPose.target);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 60, y: y + 21 }] });
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobile.waitForTimeout(250);
  assert(distance(await mobile.evaluate(() => window.__floorViewer.menuPose.target), before) > .04);
  console.log('Trackpad drag, keyboard pan, touch pan, label continuity, and measured floor area passed.');
} finally {
  await browser.close();
}
