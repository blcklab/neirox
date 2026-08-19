import css from '../src/styles/player.css?inline';
import {
  autoMountEmbeds,
  bootstrapNeiroX,
  defineNeiroXPlayer,
  destroyAutoMounted,
  observeNeiroX
} from '../src/embed/index.js';

const STYLE_ID = 'neirox-embed-styles';

export function installNeiroXStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

export function startNeiroXEmbed(): ReturnType<typeof bootstrapNeiroX> | null {
  if (typeof document === 'undefined') return null;
  installNeiroXStyles();
  return bootstrapNeiroX(document);
}

export { autoMountEmbeds, bootstrapNeiroX, defineNeiroXPlayer, destroyAutoMounted, observeNeiroX };

let controller: ReturnType<typeof bootstrapNeiroX> | null = null;

function start(): void {
  if (!controller) controller = startNeiroXEmbed();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
