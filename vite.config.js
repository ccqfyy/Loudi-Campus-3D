import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          // Geometry merging and spatial indexing are also used by weapons.
          // Keep both with the campus data to avoid a cyclic chunk dependency.
          if (id.includes('/src/world/') || id.endsWith('/src/rendering/merge.js') ||
              id.endsWith('/src/systems/spatial.js')) return 'campus';
          if (id.endsWith('/src/gameplay/weapons.js')) return 'weapons';
        },
      },
    },
  },
});
