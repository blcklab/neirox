import { build } from 'esbuild';

await build({
  entryPoints: {
    'index': 'src/index.ts',
    'core/index': 'src/core/index.ts',
    'ui/index': 'src/ui/index.ts',
    'embed/index': 'src/embed/index.ts',
    'sources/index': 'src/sources/index.ts'
  },
  outdir: 'dist/cjs',
  bundle: true,
  format: 'cjs',
  platform: 'neutral',
  target: 'es2020',
  sourcemap: true,
  treeShaking: true,
  logLevel: 'info'
});
