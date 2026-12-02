export function run({ imports, inputs }) {
  const escapeXml = value => String(value).replace(/[<>&"']/g, char => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;' })[char]);
  const count = Math.max(1, Math.min(5, Math.floor(Number(inputs.episodes) || 1)));
  const items = Array.from({ length: count }, (_, index) => `<item><title>Episode ${index + 1}</title><guid>ep-${index + 1}</guid><enclosure url="audio/episode-${index + 1}.mp3" type="audio/mpeg"/></item>`).join('');
  const xml = `<rss version="2.0"><channel><title>${escapeXml(inputs.title)}</title>${items}</channel></rss>`;
  const playlist = imports.core.parseRssPlaylist(xml, { sourceUrl: 'https://example.invalid/podcast/feed.xml' });
  document.querySelector('#nx-demo-result').textContent = JSON.stringify(playlist, null, 2);
}
