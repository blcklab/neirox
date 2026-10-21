import { createRequire } from 'node:module';

const esmCore = await import('../dist/esm/core/index.js');
if (typeof globalThis.document !== 'undefined') throw new Error('Core smoke expected a DOM-free Node environment');
const playlists = new esmCore.PlaylistCollection();
playlists.setPlaylists([
  { id: 'one', title: 'One', tracks: [] },
  { id: 'two', title: 'Two', tracks: [] }
], 'two');
if (playlists.getActiveId() !== 'two' || playlists.getAll().length !== 2) throw new Error('ESM playlist collection smoke failed');
const createdPlaylist = playlists.create({ title: 'Road Trip', tracks: [] });
if (createdPlaylist.id !== 'road-trip') throw new Error('ESM playlist creation smoke failed');

const esmPlayer = new esmCore.Player({ lazy: true });
esmPlayer.queue.setTracks([
  { id: 'one', src: '/one.mp3', title: 'One' },
  { id: 'two', src: '/two.mp3', title: 'Two' }
]);
if (esmPlayer.queue.getTracks().length !== 2) throw new Error('ESM core smoke failed');
esmPlayer.destroy();

const esmRoot = await import('../dist/esm/index.js');
if (typeof esmRoot.PlayerUI !== 'function' || typeof esmRoot.createPlayer !== 'function' || typeof esmRoot.PlaylistCollection !== 'function') throw new Error('ESM root smoke failed');


const esmSources = await import('../dist/esm/sources/index.js');
if (esmSources.extractYouTubeVideoId('https://youtu.be/M7lc1UVf-VE') !== 'M7lc1UVf-VE') throw new Error('ESM source detection smoke failed');

const esmEmbed = await import('../dist/esm/embed/index.js');
if (typeof esmEmbed.bootstrapNeiroX !== 'function') throw new Error('ESM embed smoke failed');
const ssrController = esmEmbed.bootstrapNeiroX();
if (ssrController.players.length !== 0) throw new Error('SSR-safe embed smoke failed');
ssrController.destroy();

const require = createRequire(import.meta.url);
const cjsCore = require('../dist/cjs/core/index.js');
const cjsPlayer = new cjsCore.Player({ lazy: true });
cjsPlayer.queue.setTracks([{ id: 'one', src: '/one.mp3', title: 'One' }]);
if (cjsPlayer.queue.current()?.id !== 'one') throw new Error('CJS core smoke failed');
cjsPlayer.destroy();

const cjsRoot = require('../dist/cjs/index.js');
if (typeof cjsRoot.PlayerUI !== 'function' || typeof cjsRoot.createPlayer !== 'function') throw new Error('CJS root smoke failed');


const cjsSources = require('../dist/cjs/sources/index.js');
if (cjsSources.extractYouTubeVideoId('https://www.youtube.com/watch?v=M7lc1UVf-VE') !== 'M7lc1UVf-VE') throw new Error('CJS source detection smoke failed');

const cjsEmbed = require('../dist/cjs/embed/index.js');
if (typeof cjsEmbed.defineNeiroXPlayer !== 'function') throw new Error('CJS embed smoke failed');

console.log('ESM core smoke: PASS');
console.log('CJS core smoke: PASS');
console.log('ESM/CJS root smoke: PASS');
console.log('ESM/CJS embed smoke: PASS');
console.log('ESM/CJS sources smoke: PASS');
console.log('DOM side-effect smoke: PASS');
