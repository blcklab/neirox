import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    emptyOutDir: false,
    target: 'es2020',
    minify: 'esbuild',
    lib: {
      entry: resolve(__dirname, 'embed/neirox.embed.ts'),
      name: 'neiroX',
      formats: ['iife'],
      fileName: () => 'neirox.embed.min.js'
    }
  }
});
