import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  const publicDir = path.resolve(__dirname, 'public');
  const hasUnitFloorMasks = fs.existsSync(path.join(publicDir, 'assets', 'masks', 'unit-floor-masks.svg'));
  const availableUnitPlans = ['2bhk', '3bhk', '4bhk', '2bhk-study'].filter(
    key => fs.existsSync(path.join(publicDir, 'assets', 'images', 'unit-plans', `${key}.png`))
  );

  return {
    base: './',
    plugins: [react()],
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
