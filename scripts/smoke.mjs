import { createRequire } from 'node:module';

const esmCore = await import('../dist/esm/core/index.js');
if (typeof globalThis.document !== 'undefined') throw new Error('Core smoke expected a DOM-free Node environment');
const esmPlayer = new esmCore.Player({ lazy: true });
esmPlayer.queue.setTracks([
  { id: 'one', src: '/one.mp3', title: 'One' },
  { id: 'two', src: '/two.mp3', title: 'Two' }
]);
if (esmPlayer.queue.getTracks().length !== 2) throw new Error('ESM core smoke failed');
esmPlayer.destroy();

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

const cjsEmbed = require('../dist/cjs/embed/index.js');
if (typeof cjsEmbed.defineNeiroXPlayer !== 'function') throw new Error('CJS embed smoke failed');

console.log('ESM core smoke: PASS');
console.log('CJS core smoke: PASS');
console.log('ESM/CJS embed smoke: PASS');
console.log('DOM side-effect smoke: PASS');
