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

  console.error(
    'Vite is required to build the standalone neiroX embed because UI dependencies such as SumiJS must be bundled for classic <script> usage. Run npm install before npm run build.'
  );
  process.exit(1);
}
