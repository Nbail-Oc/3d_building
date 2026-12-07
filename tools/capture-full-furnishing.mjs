import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const out = path.resolve('../floor-shell/furnishing/renders/full');
const plan = JSON.parse(await fs.readFile('public/floor/plan.json', 'utf8'));
const catalog = JSON.parse(await fs.readFile('../floor-shell/furnishing/furniture_catalog.json', 'utf8'));
const placements = plan.furniture.placements;
const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
const missing = [];
try {
  const page = await browser.newPage({ viewport: { width: 850, height: 570 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(origin);
  const canvas = page.locator('#scene[data-ready=true]');
  await canvas.waitFor({ timeout: 60000 });
  const stats = await page.evaluate(() => ({
    collision: window.__floorViewer.collision,
    draws: window.__floorViewer.furnitureBatches,
    rooms: window.__floorViewer.rooms,
  }));
  assert(stats.draws.drawCallsSaved > 0, 'Furniture meshes were not instanced');
  assert.equal(stats.collision.furniture, placements.filter(item => item.collision === 'box').length);
  const lighting = page.locator('#lighting');
  const softDay = page.waitForResponse(response => response.url().endsWith('/furnished/iDay.webp'), { timeout: 5000 }).catch(() => {});
  await lighting.selectOption('iDay');
  await softDay;
  await page.waitForTimeout(500);
  const hide = await page.addStyleTag({ content: '#walk-hud,#menu-tools,#tooltip{visibility:hidden}' });
  const shot = name => canvas.screenshot({ path: path.join(out, name + '.png') });
  await shot('overview');
  const enter = async id => {
    await page.locator('.room-button[data-room-id="' + id + '"]').evaluate(button => button.click());
    await page.waitForFunction(id => window.__floorViewer.mode === 'walk' &&
      window.__floorViewer.currentRoom === id && window.__floorViewer.grounded, id, { timeout: 15000 });
  };
  const back = async () => {
    await page.locator('#back').evaluate(button => button.click());
    await page.waitForFunction(() => window.__floorViewer.mode === 'menu');
    await page.waitForTimeout(100);
  };
  const moveCamera = async view => {
    const frame = await page.evaluate(view => {
      const viewer = window.__floorViewer;
      viewer.reviewCamera(view);
      return viewer.renderCount;
    }, view);
    await page.waitForFunction(frame => window.__floorViewer.renderCount > frame, frame, { timeout: 12000 });
  };
  const pilot = plan.furniture.preview_room;
  await enter(pilot);
  const bed = placements.find(item => item.room_id === pilot && item.id.endsWith('--bed'));
  const [bedX, bedY] = bed.position_m;
  const feet = () => page.evaluate(() => window.__floorViewer.feet);
  const contact = () => page.evaluate(() => window.__floorViewer.contacts.wallContacts);
  const start = await feet();
  const initialContact = await contact();
  await page.evaluate(([x, y]) => window.__floorViewer.aim(x, 1.65, -y), [bedX, bedY]);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(count => window.__floorViewer.contacts.wallContacts > count + 15, initialContact);
  await page.keyboard.up('KeyW');
  const stop = await feet();
  const [width, depth] = catalog.assets[bed.model_id].normalized.dimensions_m;
  const radians = bed.rotation_degrees * Math.PI / 180;
  const dx = stop[0] - bedX, dy = -stop[2] - bedY;
  assert(Math.abs(dx * Math.cos(radians) + dy * Math.sin(radians)) > width / 2 ||
    Math.abs(-dx * Math.sin(radians) + dy * Math.cos(radians)) > depth / 2, 'Player entered bed footprint');
  await back();
  for (const room of stats.rooms) {
    if (process.env.ROOM_FILTER && !room.id.includes(process.env.ROOM_FILTER)) continue;
    if (!room.spawn) { missing.push(room.id); continue; }
    await enter(room.id);
    const items = placements.filter(item => item.room_id === room.id);
    const [sx, sh, sz] = room.spawn;
    const [cx, cy, cz] = room.center;
    const visibleItems = items.filter(item => Math.hypot(item.position_m[0] - sx, item.position_m[1] + sz) > .65);
    if (visibleItems.length) {
      const [tx, ty] = visibleItems.reduce(([x,y], item) => [x + item.position_m[0], y + item.position_m[1]], [0, 0])
        .map(value => value / visibleItems.length);
      await moveCamera({ eye: [sx, -sz, sh + 1.6], target: [tx, ty, .92], lens: 17 });
    }
    await shot(room.id + '-eye');
    await page.evaluate(() => window.__floorViewer.reviewCeiling(false));
    const [min, max] = room.bounds;
    const span = Math.max(max[0] - min[0], max[2] - min[2]);
    await moveCamera({ eye: [cx, -cz, cy + span * 1.7 + 1.7], target: [cx, -cz, cy], lens: 42, up: [0, 0, -1] });
    await shot(room.id + '-top');
    await page.evaluate(() => window.__floorViewer.reviewCeiling(true));
    await back();
    console.log(room.id);
  }
  await enter(pilot);
  const view = JSON.parse(await fs.readFile('quality-review/cameras.json', 'utf8')).bedroom;
  for (const [profile, name] of [['iDaylight','directional'], ['iEvening','evening']]) {
    const loaded = page.waitForResponse(response => response.url().endsWith('/furnished/' + profile + '.webp'), { timeout: 3000 }).catch(() => {});
    await lighting.selectOption(profile);
    await loaded;
    await moveCamera({ ...view, target: [view.target[0] + .05, view.target[1] + .43, 1.12] });
    await page.waitForTimeout(500);
    await shot('approved-bedroom-' + name);
  }
  const frameRate = await page.evaluate(async () => {
    const viewer = window.__floorViewer;
    const start = performance.now();
    for (let i = 0; i < 50; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      viewer.benchmarkFrame(i);
    }
    viewer.endBenchmark();
    return 50000 / (performance.now() - start);
  });
  await hide.evaluate(style => style.remove());
  await canvas.screenshot({ path: path.join(out, 'approved-bedroom-evening-viewer.png') });
  await back();
  await fs.writeFile(path.join(out, 'browser-check.json'), JSON.stringify({
    collision: stats.collision, instancing: stats.draws, rooms: stats.rooms.length, missing,
    bed_stop: stop, start, headless_fps: frameRate, errors,
  }, null, 2) + '\n');
  assert.deepEqual(missing, [], 'Some rooms have no collision-safe spawn');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
