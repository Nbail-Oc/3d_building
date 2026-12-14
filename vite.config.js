import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { APARTMENT_RECORDS } from './src/aurelia/data/floorAvailability.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function residencePages() {
  return {
    name: 'residence-social-pages',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const landing = bundle['index.html']?.source;
      if (!landing) return;
      const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || '3d-building-eight.vercel.app';
      const origin = `https://${host}`;
      for (const unit of APARTMENT_RECORDS) {
        const title = `Unit ${unit.displayUnitNumber} · ${unit.tower} | Aurelia Residences`;
        const description = `${unit.configuration} · ${unit.carpetAreaSqFt} sq ft carpet · Floor ${unit.floorNumber} · Kharghar, Navi Mumbai. Illustrative residence.`;
        const url = `${origin}/residences/${unit.id}/`;
        const preview = `${origin}/assets/images/aurelia-final-frame.png`;
        const html = String(landing).replace('<head>', `<head>
    <base href="../../" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Aurelia Residences" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${preview}" />
    <meta name="twitter:card" content="summary_large_image" />`)
          .replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
        const output = path.resolve(dir, 'residences', unit.id);
        fs.mkdirSync(output, { recursive: true });
        fs.writeFileSync(path.join(output, 'index.html'), html);
      }
    },
  };
}

export default defineConfig(() => {
  const publicDir = path.resolve(__dirname, 'public');
  const hasUnitFloorMasks = fs.existsSync(path.join(publicDir, 'assets', 'masks', 'unit-floor-masks.svg'));
  const availableUnitPlans = ['2bhk', '3bhk', '4bhk', '2bhk-study'].filter(
    key => fs.existsSync(path.join(publicDir, 'assets', 'images', 'unit-plans', `${key}.png`))
  );

  return {
    base: './',
    plugins: [react(), residencePages()],
    define: {
      __HAS_UNIT_FLOOR_MASKS__: JSON.stringify(hasUnitFloorMasks),
      __AVAILABLE_UNIT_PLANS__: JSON.stringify(availableUnitPlans),
    },
    build: {
      reportCompressedSize: false,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          explorer: path.resolve(__dirname, 'floor-explorer.html'),
        },
      },
    },
  };
});
