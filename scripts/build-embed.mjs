import { spawnSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { resolve } from 'node:path';

try {
  const { build } = await import('vite');
  await build({ configFile: resolve('vite.embed.config.ts') });
  cpSync('dist/neirox.embed.min.js', 'dist/neirox.embed.js');
  console.log('standalone embed bundle: Vite IIFE build');
} catch (error) {
  const missingVite = error && typeof error === 'object' && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND';
  if (!missingVite) throw error;
  console.warn('Vite is unavailable; using the deterministic fallback IIFE bundler.');
  const result = spawnSync(process.execPath, ['scripts/build-embed-fallback.mjs'], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
