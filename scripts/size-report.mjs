import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const coreFiles = [
  'dist/esm/core/index.js',
  'dist/esm/core/player.js',
  'dist/esm/core/queue.js',
  'dist/esm/core/persistence.js',
  'dist/esm/core/media-session.js',
  'dist/esm/utils/emitter.js',
  'dist/esm/utils/clamp.js'
];
const fullFiles = [
  ...coreFiles,
  'dist/esm/index.js',
  'dist/esm/create-player.js',
  'dist/esm/ui/index.js',
  'dist/esm/ui/player-ui.js',
  'dist/esm/ui/auto-mount.js',
  'dist/esm/utils/time.js'
];
const embedModules = [
  ...fullFiles,
  'dist/esm/embed/index.js',
  'dist/esm/embed/config.js',
  'dist/esm/embed/custom-element.js',
  'dist/esm/embed/auto-embed.js'
];

function gzipSize(files) {
  const source = files.map((file) => readFileSync(join(process.cwd(), file), 'utf8')).join('\n');
  return gzipSync(source, { level: 9 }).byteLength;
}
function gzipFile(file) {
  if (!existsSync(file)) return null;
  return gzipSync(readFileSync(file), { level: 9 }).byteLength;
}
function kb(bytes) { return (bytes / 1024).toFixed(2); }

const core = gzipSize(coreFiles);
const full = gzipSize(fullFiles);
const embed = gzipSize(embedModules);
const standalone = gzipFile('dist/neirox.embed.min.js') ?? gzipFile('dist/neirox.embed.js');
console.log(`core emitted modules (combined gzip): ${kb(core)} KB`);
console.log(`full emitted modules (combined gzip): ${kb(full)} KB`);
console.log(`embed emitted modules (combined gzip): ${kb(embed)} KB`);
if (standalone != null) console.log(`standalone embed bundle gzip: ${kb(standalone)} KB`);
console.log('Note: consumer bundlers can tree-shake/minify ESM modules further.');
