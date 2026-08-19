import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const entry = resolve('dist/esm/embed/auto-embed.js');
const visited = new Set();
const ordered = [];

const importPattern = /^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"];?\s*$/gm;

function visit(file) {
  if (visited.has(file)) return;
  visited.add(file);
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1];
    if (!specifier?.startsWith('.')) continue;
    visit(resolve(dirname(file), specifier));
  }
  ordered.push(file);
}

function stripModuleSyntax(source) {
  return source
    .replace(importPattern, '')
    .replace(/^\s*export\s+\{[\s\S]*?\}\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+\*\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(?=(class|function|const|let|var)\b)/g, '')
    .replace(/^\s*export\s+\{[^}]*\};?\s*$/gm, '')
    .replace(/^\/\/# sourceMappingURL=.*$/gm, '');
}

visit(entry);
const body = ordered.map((file) => `\n/* ${file.replace(process.cwd() + '/', '')} */\n${stripModuleSyntax(readFileSync(file, 'utf8'))}`).join('\n');
const css = readFileSync('src/styles/player.css', 'utf8');

const output = `(function(global){\n'use strict';\n${body}\n\nconst NEIROX_EMBED_STYLE_ID = 'neirox-embed-styles';\nfunction installNeiroXStyles(){\n  if (typeof document === 'undefined' || document.getElementById(NEIROX_EMBED_STYLE_ID)) return;\n  const style = document.createElement('style');\n  style.id = NEIROX_EMBED_STYLE_ID;\n  style.textContent = ${JSON.stringify(css)};\n  document.head.appendChild(style);\n}\nlet neiroXController = null;\nfunction startNeiroXEmbed(){\n  if (typeof document === 'undefined') return null;\n  installNeiroXStyles();\n  if (!neiroXController) neiroXController = bootstrapNeiroX(document);\n  return neiroXController;\n}\nconst api = { autoMountEmbeds, bootstrapNeiroX, defineNeiroXPlayer, destroyAutoMounted, observeNeiroX, installNeiroXStyles, startNeiroXEmbed };\nglobal.neiroX = Object.assign(global.neiroX || {}, api);\nif (typeof document !== 'undefined') {\n  const start = () => startNeiroXEmbed();\n  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });\n  else start();\n}\n})(typeof globalThis !== 'undefined' ? globalThis : this);\n`;

writeFileSync('dist/neirox.embed.js', output);
console.log(`fallback standalone embed bundle: ${ordered.length} modules -> dist/neirox.embed.js`);
