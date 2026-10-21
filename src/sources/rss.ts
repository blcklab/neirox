import type { PlaylistData, RssParseOptions, Track } from '../types/index.js';

export function parseRssPlaylist(xml: string, options: RssParseOptions = {}): PlaylistData {
  if (typeof DOMParser === 'undefined') throw new Error('RSS parsing requires DOMParser support.');
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.querySelector('parsererror')) throw new TypeError('Invalid RSS/Atom XML.');

  const channel = document.querySelector('channel');
  const feed = document.querySelector('feed');
  const root = channel ?? feed;
  if (!root) throw new TypeError('Feed must contain an RSS channel or Atom feed element.');

  const feedTitle = options.title ?? directText(root, 'title') ?? 'RSS playlist';
  const description = options.description ?? directText(root, 'description') ?? directText(root, 'subtitle') ?? undefined;
  const artworkRaw = options.artwork ?? imageFrom(root) ?? undefined;
  const artwork = artworkRaw ? resolveUrl(artworkRaw, options.sourceUrl) : undefined;
  const id = options.id ?? (slugify(feedTitle) || 'rss-playlist');
  const entryName = channel ? 'item' : 'entry';
  const nodes = Array.from(root.children).filter((child) => child.localName.toLowerCase() === entryName);
  const tracks: Track[] = [];
  const seen = new Set<string>();

  nodes.forEach((node, index) => {
    const enclosure = findEnclosure(node);
    if (!enclosure) return;
    const title = directText(node, 'title') ?? `Episode ${index + 1}`;
    const mediaUrl = resolveUrl(enclosure.url, options.sourceUrl);
    const guid = directText(node, 'guid') ?? directText(node, 'id') ?? mediaUrl;
    const baseId = slugify(guid) || `${id}-track-${index + 1}`;
    const trackId = uniqueId(baseId, seen);
    seen.add(trackId);
    const duration = parseDuration(directText(node, 'itunes\\:duration') ?? directTextByLocalName(node, 'duration'));
    const artist = directText(node, 'itunes\\:author')
      ?? directTextByLocalName(node, 'author')
      ?? directTextByLocalName(root, 'author')
      ?? undefined;
    const itemArtworkRaw = imageFrom(node) ?? artwork;
    const itemArtwork = itemArtworkRaw ? resolveUrl(itemArtworkRaw, options.sourceUrl) : undefined;
    const itemDescription = directText(node, 'description')
      ?? directText(node, 'summary')
      ?? directTextByLocalName(node, 'encoded')
      ?? undefined;

    tracks.push({
      id: trackId,
      src: mediaUrl,
      title,
      ...(artist ? { artist } : {}),
      ...(itemArtwork ? { artwork: itemArtwork } : {}),
      ...(duration != null ? { duration } : {}),
      ...(itemDescription ? { description: stripMarkup(itemDescription) } : {}),
      source: { type: 'audio', url: mediaUrl, ...(enclosure.type ? { mimeType: enclosure.type } : {}) },
      ...(options.sourceUrl ? { feedUrl: options.sourceUrl } : {})
    });
  });

  return {
    id,
    title: feedTitle,
    ...(description ? { description: stripMarkup(description) } : {}),
    ...(artwork ? { artwork } : {}),
    ...(options.sourceUrl ? { feedUrl: options.sourceUrl } : {}),
    tracks
  };
}

export function applyRssProxy(url: string, proxy?: string): string {
  if (!proxy) return url;
  const encoded = encodeURIComponent(url);
  return proxy.includes('{url}') ? proxy.split('{url}').join(encoded) : `${proxy}${encoded}`;
}

function findEnclosure(node: Element): { url: string; type?: string } | null {
  const enclosure = node.querySelector('enclosure[url]');
  if (enclosure) {
    const url = enclosure.getAttribute('url')?.trim();
    const type = enclosure.getAttribute('type')?.trim();
    if (url && (!type || type.startsWith('audio/') || looksAudio(url))) return { url, ...(type ? { type } : {}) };
  }

  for (const link of Array.from(node.querySelectorAll('link[href]'))) {
    const rel = link.getAttribute('rel')?.toLowerCase();
    const type = link.getAttribute('type')?.toLowerCase();
    const href = link.getAttribute('href')?.trim();
    if (href && rel === 'enclosure' && (!type || type.startsWith('audio/') || looksAudio(href))) return { url: href, ...(type ? { type } : {}) };
  }

  for (const element of Array.from(node.getElementsByTagName('*'))) {
    if (element.localName.toLowerCase() !== 'content') continue;
    const url = element.getAttribute('url')?.trim();
    const type = element.getAttribute('type')?.trim();
    const medium = element.getAttribute('medium')?.trim().toLowerCase();
    if (url && (medium === 'audio' || type?.startsWith('audio/') || looksAudio(url))) return { url, ...(type ? { type } : {}) };
  }
  return null;
}

function imageFrom(node: Element): string | null {
  for (const element of Array.from(node.getElementsByTagName('*'))) {
    const local = element.localName.toLowerCase();
    if (local === 'image') {
      const href = element.getAttribute('href')?.trim();
      if (href) return href;
      const url = directText(element, 'url');
      if (url) return url;
    }
    if (local === 'thumbnail') {
      const url = element.getAttribute('url')?.trim();
      if (url) return url;
    }
  }
  return null;
}

function directText(node: Element, selector: string): string | null {
  const localName = selector.replace(/\\:/g, ':').split(':').pop()?.toLowerCase() ?? selector.toLowerCase();
  for (const child of Array.from(node.children)) {
    if (child.localName.toLowerCase() !== localName) continue;
    const value = child.textContent?.trim();
    if (value) return value;
  }
  return null;
}

function directTextByLocalName(node: Element, localName: string): string | null {
  for (const child of Array.from(node.children)) {
    if (child.localName.toLowerCase() !== localName.toLowerCase()) continue;
    if (localName.toLowerCase() === 'author') {
      const name = Array.from(child.children).find((item) => item.localName.toLowerCase() === 'name')?.textContent?.trim();
      if (name) return name;
    }
    const value = child.textContent?.trim();
    if (value) return value;
  }
  return null;
}

function parseDuration(value: string | null): number | null {
  if (!value) return null;
  if (/^\d+(?:\.\d+)?$/.test(value)) return Number(value);
  const parts = value.split(':').map(Number);
  if (parts.some((part) => !Number.isFinite(part))) return null;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  return null;
}

function looksAudio(url: string): boolean {
  return /\.(?:mp3|m4a|aac|ogg|oga|opus|wav|flac)(?:$|[?#])/i.test(url);
}

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 96);
}

function uniqueId(base: string, seen: Set<string>): string {
  if (!seen.has(base)) return base;
  let suffix = 2;
  while (seen.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}


function resolveUrl(value: string, base?: string): string {
  if (!base) return value;
  try { return new URL(value, base).href; } catch { return value; }
}

function stripMarkup(value: string): string {
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
