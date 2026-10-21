import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const forbidden = [];

function walk(directory) {
  for (const name of readdirSync(directory)) {
    const full = join(directory, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full);
      continue;
    }
    if (/\.(?:js|js\.map|d\.ts|d\.ts\.map)$/.test(name)) forbidden.push(relative(root, full));
  }
}

walk(join(root, 'src'));
for (const extra of ['demo/main.js']) {
  try {
    if (statSync(join(root, extra)).isFile()) forbidden.push(extra);
  } catch {}
}

if (forbidden.length) {
  console.error('Generated artifacts must not exist in the TypeScript source tree:');
  for (const file of forbidden.sort()) console.error(`- ${file}`);
  process.exit(1);
}

console.log('Source integrity: PASS');
