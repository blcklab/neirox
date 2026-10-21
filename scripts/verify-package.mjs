import { existsSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const required = new Set();

const expectedRepositoryUrl = 'https://github.com/blcklab/neirox';
const repositoryUrl = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
if (repositoryUrl !== expectedRepositoryUrl) {
  console.error(`Package verification failed. repository.url must be ${expectedRepositoryUrl}; received ${String(repositoryUrl ?? '')}`);
  process.exit(1);
}

const publishedEntries = Array.isArray(pkg.files) ? pkg.files : [];
const forbiddenPublishedEntries = ['docs', '.internal', '.github', 'src', 'test', 'demo'];
for (const entry of publishedEntries) {
  const normalized = String(entry).replace(/^\.\//, '').replace(/\/$/, '');
  if (forbiddenPublishedEntries.some((forbidden) => normalized === forbidden || normalized.startsWith(`${forbidden}/`))) {
    console.error(`Package verification failed. Repository-only path is listed for publication: ${entry}`);
    process.exit(1);
  }
}


for (const field of ['main', 'module', 'types']) {
  if (typeof pkg[field] === 'string') required.add(pkg[field]);
}

function collect(value) {
  if (typeof value === 'string') {
    required.add(value);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const nested of Object.values(value)) collect(nested);
}

collect(pkg.exports);
for (const sideEffect of pkg.sideEffects ?? []) {
  if (typeof sideEffect === 'string' && !sideEffect.includes('*')) required.add(sideEffect);
}

const missing = [...required]
  .filter((file) => file.startsWith('./dist/'))
  .filter((file) => !existsSync(new URL(`../${file.slice(2)}`, import.meta.url)));

if (missing.length) {
  console.error('Package verification failed. Missing published files:');
  for (const file of missing) console.error(`- ${file}`);
  process.exit(1);
}

const cjsUiEntries = [
  'dist/cjs/index.js',
  'dist/cjs/ui/index.js',
  'dist/cjs/embed/index.js'
];
for (const file of cjsUiEntries) {
  if (!existsSync(file)) continue;
  const source = readFileSync(file, 'utf8');
  if (/require\(["']@blcklab\/sumijs(?:\/|["'])/.test(source)) {
    console.error(`Package verification failed. CommonJS entry still requires external SumiJS: ${file}`);
    process.exit(1);
  }
}

const semverLike = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
if (typeof pkg.version !== 'string' || !semverLike.test(pkg.version)) {
  console.error(`Package verification failed. Invalid package version: ${String(pkg.version)}`);
  process.exit(1);
}

console.log(`Package exports verified: ${required.size} declared files/targets`);
console.log(`Package repository verified: ${expectedRepositoryUrl}`);
console.log(`Package version verified: ${pkg.version}`);
