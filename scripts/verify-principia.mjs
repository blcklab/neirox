import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const manifest = json('principia.config.json');
const playground = json('.principia/playground.json');
const pkg = json('package.json');
assert.equal(manifest.landing.enabled, true);
assert.equal(manifest.landing.layout, 'minimal');
assert.equal(manifest.landing.default, true);
assert.equal(manifest.playground.manifest, '.principia/playground.json');
for (const page of manifest.pages) assert(existsSync(join(root, manifest.content.root, page.path)), page.path);
const output = mkdtempSync(join(tmpdir(), 'neirox-principia-'));
try {
  const require = createRequire(import.meta.url);
  const tsc = require.resolve('typescript/bin/tsc');
  execFileSync(process.execPath, [tsc, '--strict','--noUncheckedIndexedAccess','--exactOptionalPropertyTypes','--target','ES2020','--module','ESNext','--moduleResolution','Bundler','--lib','ES2020,DOM,DOM.Iterable','--skipLibCheck','--rootDir',join(root,'src'),'--outDir',output,join(root,'src/core/index.ts'),join(root,'src/utils/time.ts')], {stdio:'inherit'});
  writeFileSync(join(output,'package.json'), '{"type":"module"}\n');
  const core = await import(pathToFileURL(join(output,'core/index.js')).href);
  const time = await import(pathToFileURL(join(output,'utils/time.js')).href);
  let checked=0, executed=0;
  for (const plugin of playground.plugins) {
    for (const asset of [plugin.asset, ...(plugin.imports || []).map(item => item.asset)]) {
      assert.equal(asset.version,pkg.version); assert.equal(asset.package,pkg.name); assert.equal(asset.provider,'jsdelivr-npm');
    }
    assert(plugin.examples.some(example => example.id === plugin.defaultExample));
    for (const example of plugin.examples) {
      const dir = example.directory;
      assert(dir.startsWith('.principia/playground/'));
      assert(existsSync(join(root,dir,'example.json')));
      const controls = json(dir+'/controls.json');
      assert.equal(new Set(controls.map(control=>control.id)).size,controls.length);
      for (const control of controls) assert.match(control.id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      const inputs = Object.fromEntries(controls.map(control=>[control.id,control.default]));
      const runner = await import(pathToFileURL(join(root,dir,'main.js')).href);
      assert.equal(typeof runner.run,'function');
      if (plugin.adapter==='dom') {
        const html=read(dir+'/index.html');
        assert(!/<(?:script|audio|video|iframe|form)\b/i.test(html));
        assert(!/\bid="(?!nx-demo-)[^"]+"/.test(html));
        assert(existsSync(join(root,dir,'style.css')));
        // DOM runners require the published embed bundle and real browser; not executed in this Node test.
      } else {
        const result=await runner.run({module:core,imports:{time},inputs});
        assert(result && typeof result==='object');
        structuredClone(result);
        if(example.id==='queue-order') { assert.equal(result.current,'Orbit'); assert.deepEqual(result.order,['Afterglow','Dawn','Orbit','Interlude','Stillness']); }
        if(example.id==='shuffle-order') assert.equal(result.distinctTracks,4);
        if(example.id==='playlist-collection') assert.equal(result.active,'focus');
        if(example.id==='source-detection') assert.equal(result.sourceType,'youtube');
        if(example.id==='time-format') assert.equal(result.time,'4:05');
        const alternate=Object.fromEntries(controls.map(control=>[control.id,control.type==='checkbox'?!control.default:control.type==='select'?control.options.at(-1).value:control.type==='number'?control.max:control.default]));
        structuredClone(await runner.run({module:core,imports:{time},inputs:alternate}));
        executed+=2;
      }
      checked++;
    }
  }
  assert.equal(checked,14); assert.equal(executed,10);
  // Exercise the same no-media state and playlist lifecycle used in DOM demos.
  const player = new core.Player({lazy:true,persistence:false,sources:false});
  player.setVolume(.65); player.setMuted(true); player.setShuffle(true); player.setLoop('playlist'); player.setPlaybackRate(1.5);
  assert.equal(player.getState().volume,.65); assert.equal(player.getState().muted,true); assert.equal(player.getState().playbackRate,1.5);
  await player.loadPlaylists([{id:'focus',tracks:[]},{id:'night',tracks:[]}]);
  await player.selectPlaylist('night'); assert.equal(player.getActivePlaylistId(),'night');
  await player.createPlaylist({id:'new',title:'New',tracks:[]}); assert.equal(player.getActivePlaylistId(),'new');
  await player.removePlaylist('new'); assert.equal(player.getPlaylists().length,2); assert.equal(player.getAudioElement(),null);
  player.destroy();
  console.log(`Principia: ${checked} example contracts, ${executed} real core runner cases and headless player lifecycle passed. DOM UI and live CDN acceptance require a browser.`);
} finally { rmSync(output,{recursive:true,force:true}); }
