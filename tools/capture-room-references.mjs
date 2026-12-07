import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const output = resolve('panorama-work');
const plan = JSON.parse(await readFile('public/floor/plan.json', 'utf8'));
const catalog = JSON.parse(await readFile('../floor-shell/furnishing/furniture_catalog.json', 'utf8'));
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
const directions = [['north', 0, 1], ['east', 1, 0], ['south', 0, -1], ['west', -1, 0]];
const design = {
  bedroom: 'Upholstered bed, low oak nightstands, integrated wardrobe, layered linen and muted wool. Keep the entry and balcony route clear.',
  living: 'Tailored sofa, appropriately scaled coffee table, low oak console, warm wool rug and restrained artwork. Keep the balcony and circulation clear.',
  dining: 'Oak dining table, upholstered dining chairs and a soft pendant. Preserve the routes around and beyond the table.',
  kitchen: 'Integrated appliances, slim profile oak cabinetry, honed ivory mineral worktop and under-cabinet lighting. Keep all counter and appliance access clear.',
  toilet: 'Existing sanitary fixtures, warm ivory porcelain, brushed brass fittings, mirror and neatly folded towels. Preserve fixture and shower clearances.',
  balcony: 'Outdoor-grade finishes, small lounge seating or a compact side table only where the footprint allows. Preserve railings, drainage and access.',
  circulation: 'Keep the entire walking route clear. Use wall-mounted art or discreet wall lighting when there is room.',
  passage: 'Keep the full common walking route, apartment entries and fire access clear. Use durable warm mineral finishes and understated lighting.',
  lift: 'Durable mineral flooring, brushed metal, clear doorways and unobstructed access.',
  stairs: 'Keep the full landing and stair route unobstructed. Retain handrails, edges and opening locations.',
};
const origin = process.env.VIEWER_URL || 'http://127.0.0.1:5176';
try {
  const page = await browser.newPage({viewport: {width: 896, height: 896}, reducedMotion: 'reduce'});
  await page.goto(origin);
  const canvas = page.locator('#scene[data-ready=true]');
  await canvas.waitFor({timeout: 90000});
  const {rooms, openings} = await page.evaluate(() => ({
    rooms: window.__floorViewer.rooms,
    openings: window.__floorViewer.openingPositions,
  }));
  assert(rooms.length && rooms.every(room => room.spawn));
  const metadata = rooms.map(room => {
    const [x, y, z] = room.spawn;
    const origin = [x, y + 1.635, z];
    const openingsForRoom = openings.filter(opening => opening.connects?.includes(room.id));
    const furniture = plan.furniture.placements.filter(item => item.room_id === room.id).map(item => ({
      id: item.id, dimensions: catalog.assets[item.model_id]?.normalized?.dimensions_m,
      position: item.position_m, rotation: item.rotation_degrees,
    }));
    const dimensionText = room.bounds[1].map((value, index) => (value - room.bounds[0][index]).toFixed(4));
    const prompt = [
      'Photorealistic architectural visualization, one seamless 360° × 180° equirectangular image, 2:1, 4096 × 2048.',
      `Space: ${room.name} (${room.id}), ${room.kind}, ${room.dimensions}, interior floor area ${room.area.toFixed(3)} m². Model floor spans X=${dimensionText[0]} m and Z=${dimensionText[2]} m; use the supplied footprint for shaped rooms. Nominal clear height for enclosed rooms: ${plan.meta.clear_height.value} m.`,
      `Exact footprint vertices in Three.js metres (X, Y, Z): ${JSON.stringify(room.polygon)}.`,
      `Fixed eye point in the same coordinate system: ${origin.join(', ')}. Keep the horizon at mid-height, north at horizontal center, east at 75%, south at the wrap seam, and west at 25%. Include the true zenith and nadir.`,
      'Images 1–4 are rough architectural references from that same eye point, facing north, east, south and west respectively. Preserve wall lengths and angles, ceiling level, posts, glazing, sills, doors, openings, and visible connections in every direction.',
      `Measured model openings (positions are at each opening's sill): ${JSON.stringify(openingsForRoom)}.`,
      `Furniture layout already checked against the floor plan: ${JSON.stringify(furniture)}.`,
      design[room.kind] || 'Use durable architectural finishes and maintain the entire access route.',
      'Use a consistent warm contemporary palette of matte warm-white plaster, smoked oak, brushed bronze, honed ivory stone, muted olive and oatmeal textiles. Evening daylight and warm interior fixtures, soft physically plausible shadowing and subtle real material texture. Keep the floor and ceiling continuous across the wrap. No people, watermarks, lettering, extra openings, floor-plan changes, collages or image borders.',
    ].join('\n\n');
    return {...room, origin, openings: openingsForRoom, furniture, prompt};
  });
  await mkdir(output, {recursive: true});
  await writeFile(join(output, 'rooms.json'), JSON.stringify(metadata, null, 2) + '\n');
  const pilot = 'unit-01--living';
  metadata.sort((a, b) => Number(b.id === pilot) - Number(a.id === pilot));
  await page.addStyleTag({content: `.topbar,.sidebar,.walk-hud,.view-index,#fade{display:none!important}
    #layout{height:100dvh;display:block}.viewport{width:100vw;height:100dvh}`});
  for (const room of process.env.PANORAMA_METADATA_ONLY === '1' ? [] : metadata) {
    if (process.env.ROOM_FILTER && !room.id.includes(process.env.ROOM_FILTER)) continue;
    const dir = join(output, room.id);
    await mkdir(dir, {recursive: true});
    await writeFile(join(dir, 'prompt.txt'), room.prompt + '\n');
    await page.locator(`.room-button[data-room-id="${room.id}"]`).evaluate(button => button.click());
    await page.waitForFunction(id => window.__floorViewer.currentRoom === id, room.id);
    const [x, height, z] = room.origin;
    for (const [name, dx, dy] of directions) {
      const frame = await page.evaluate(({eye, target}) => {
        const viewer = window.__floorViewer;
        viewer.reviewCamera({eye, target, lens: 17});
        return viewer.renderCount;
      }, {eye: [x, -z, height], target: [x + dx, -z + dy, height]});
      await page.waitForFunction(frame => window.__floorViewer.renderCount > frame, frame);
      await canvas.screenshot({path: join(dir, name + '.png')});
    }
    if (process.env.PANORAMA_CUBE === '1') {
      for (const [name, target, up] of [
        ['up', [x,-z,height+1], [0,0,1]],
        ['down', [x,-z,height-1], [0,0,-1]],
      ]) {
        const frame = await page.evaluate(view => {
          window.__floorViewer.reviewCamera(view);
          return window.__floorViewer.renderCount;
        }, {eye:[x,-z,height], target, up, lens:17});
        await page.waitForFunction(frame => window.__floorViewer.renderCount > frame, frame);
        await canvas.screenshot({path: join(dir, name + '.png')});
      }
    }
    await page.locator('#back').evaluate(button => button.click());
    await page.waitForFunction(() => window.__floorViewer.mode === 'menu');
    console.log(room.id);
  }
} finally {
  await browser.close();
}
