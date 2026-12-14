import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
const circulation = 'unit-01--circulation';
const kitchen = 'unit-01--kitchen';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const path = `${origin}/floor-explorer.html?pano=${circulation}`;
const waitRoom = (page, id) => page.waitForFunction(room => window.__floorViewer?.photoRoom === room,
  id, { timeout: 45000 });
const waitPreview = (page, id) => page.waitForFunction(room => {
  const preview = window.__floorViewer.nextScenePreview;
  return preview?.id === room && preview.imageReady;
}, id, { timeout: 5000 });
const rooms = page => page.getByRole('navigation', { name: 'Tour rooms' });
const aim = (page, yaw, pitch) => page.evaluate(async ([yaw, pitch]) => {
  const y = yaw * Math.PI / 180;
  const p = pitch * Math.PI / 180;
  window.__floorViewer.reviewCamera({ eye: [0, 0, 0], lens: 18,
    target: [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)] });
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}, [yaw, pitch]);

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(path);
  await waitRoom(page, circulation);
  const strip = rooms(page);
  assert.equal(await strip.getByRole('button').count(), 12);
  assert.equal(await strip.getByRole('button', { name: 'Circulation' }).getAttribute('aria-current'), 'true');
  await page.waitForFunction(() => document.querySelector('#tour-destinations [aria-current] img')?.naturalWidth === 208);
  await aim(page, 101, -10);
  await page.screenshot({ path: 'test-results/tour-hotspots.png' });
  await aim(page, 108.62, -19.42);
  const canvas = await page.locator('#scene').boundingBox();
  const centerX = canvas.x + canvas.width / 2;
  const centerY = canvas.y + canvas.height / 2;
  await page.mouse.move(centerX, centerY);
  await waitPreview(page, kitchen);
  await page.screenshot({ path: 'test-results/tour-next-scene.png' });
  await page.mouse.move(centerX, centerY - 160);
  await page.waitForFunction(() => !window.__floorViewer.nextScenePreview);
  await page.mouse.click(centerX, centerY);
  await waitRoom(page, kitchen);
  assert.equal(await strip.getByRole('button', { name: 'Kitchen', exact: true }).getAttribute('aria-current'), 'true');

  await strip.getByRole('button', { name: 'Circulation' }).click();
  await waitRoom(page, circulation);
  await page.locator('#mode-vr').click();
  await page.waitForFunction(() => window.__floorViewer.vrMode === 'cardboard');
  assert.equal(await strip.isVisible(), false);
  await aim(page, 108.62, -19.42);
  await waitPreview(page, kitchen);
  await aim(page, 45, -10);
  await page.waitForFunction(() => !window.__floorViewer.nextScenePreview);
  await aim(page, 108.62, -19.42);
  await waitPreview(page, kitchen);
  await page.screenshot({ path: 'test-results/tour-vr-hotspots.png' });
  await waitRoom(page, kitchen);
  assert.deepEqual(errors, []);

  const mobile = await browser.newPage({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
  await mobile.goto(path);
  await waitRoom(mobile, circulation);
  const mobileStrip = rooms(mobile);
  for (const viewport of [{ width: 393, height: 851 }, { width: 851, height: 393 }]) {
    await mobile.setViewportSize(viewport);
    assert(await mobileStrip.evaluate(element => element.scrollWidth > element.clientWidth));
    const bounds = await mobileStrip.boundingBox();
    assert(bounds.x >= 8 && bounds.x + bounds.width <= viewport.width - 8);
  }
  await mobile.setViewportSize({ width: 393, height: 851 });
  const touch = await mobile.context().newCDPSession(mobile);
  const bounds = await mobileStrip.boundingBox();
  const y = bounds.y + 26;
  await mobileStrip.evaluate(element => { element.scrollLeft = 0; });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 260, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 170, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 65, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobile.waitForFunction(() => document.querySelector('#tour-destinations').scrollLeft > 10);
  await mobileStrip.getByRole('button', { name: 'Kitchen', exact: true }).tap();
  await waitRoom(mobile, kitchen);
  await mobile.screenshot({ path: 'test-results/tour-rooms-mobile.png' });
  console.log('Next-scene hover and gaze previews, hotspot navigation, and mobile room selection passed.');
} finally {
  await browser.close();
}
