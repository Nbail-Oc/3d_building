import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const firstUnit = 'unit-01--living';
const otherUnit = 'unit-02--living';
const coffeeRoom = 'unit-01--dining';
try {
  const page = await browser.newPage({ ...devices['Pixel 5 landscape'], reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/floor-explorer.html?pano=${firstUnit}`);
  const watch = (expression, argument) => page.waitForFunction(expression, argument, { timeout: 45000 });
  const room = id => watch(id => window.__floorViewer?.photoRoom === id, id);
  const panel = name => watch(name => window.__floorViewer.vrNavigation.page === name, name);
  const aim = async id => {
    await watch(id => window.__floorViewer.aimAtVr(id), id);
    await watch(id => window.__floorViewer.vrNavigation.target === id, id);
  };
  await room(firstUnit);
  await page.locator('#mode-vr').tap();
  await watch(() => window.__floorViewer.vrMode === 'cardboard');

  await page.evaluate(() => window.__floorViewer.aim(0, -.55, -1));
  await page.waitForFunction(() => !window.__floorViewer.vrNavigation.target);
  await page.waitForFunction(() => document.querySelector('#pano-status').hidden);
  await page.screenshot({ path: 'test-results/vr-explore-launcher.png' });
  await aim('explore');
  await panel('menu');
  await page.screenshot({ path: 'test-results/vr-explore.png' });
  await aim('rooms');
  await panel('rooms');
  await page.screenshot({ path: 'test-results/vr-rooms.png' });
  await aim('next');
  await watch(() => window.__floorViewer.vrNavigation.offset === 4);
  await aim('prev');
  await watch(() => window.__floorViewer.vrNavigation.offset === 0);
  await aim(coffeeRoom);
  await room(coffeeRoom);

  await aim('explore');
  await panel('menu');
  await aim('units');
  await panel('units');
  await aim(firstUnit);
  await room(firstUnit);
  await aim('explore');
  await panel('menu');
  await aim('view');
  await watch(() => window.__floorViewer.vrNavigation.walking);
  await watch(() => window.__floorViewer.vrNavigation.destinations.length > 0);
  const before = await page.evaluate(() => ({ feet: window.__floorViewer.feet, ...window.__floorViewer.vrNavigation }));
  const move = before.destinations[0];
  await aim(move);
  await page.screenshot({ path: 'test-results/vr-3d.png' });
  await watch(feet => Math.hypot(...window.__floorViewer.feet.map((value, i) => value - feet[i])) > .4, before.feet);
  const after = await page.evaluate(() => window.__floorViewer.feet);
  assert(before.anchors.some(point => Math.hypot(...after.map((value, i) => value - point[i])) < .04));

  await aim('explore');
  await panel('menu');
  await aim('units');
  await panel('units');
  await page.evaluate(() => window.__floorViewer.aim(0, -1, -1));
  await watch(() => !window.__floorViewer.vrNavigation.target);
  await aim(otherUnit);
  await room(otherUnit);
  assert.equal(await page.evaluate(() => window.__floorViewer.vrNavigation.walking), false);
  await aim('explore');
  await panel('menu');
  await aim('exit');
  await watch(() => window.__floorViewer.vrMode === 'none');
  assert.deepEqual(errors, []);
  console.log('Split-screen gaze menus, room paging, direct unit changes, safe 3D teleport, and VR exit passed.');
} finally {
  await browser.close();
}
