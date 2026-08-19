import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('dist/styles', { recursive: true });
cpSync('src/styles/player.css', 'dist/styles/player.css');
writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
