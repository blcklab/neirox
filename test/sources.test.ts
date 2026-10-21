import { Player } from '../src/core/player';
import { extractYouTubeVideoId, getTrackSourceType, parseRssPlaylist } from '../src/sources';

const rssXml = `<?xml version="1.0"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>neiroX Radio</title>
    <description>Feed description</description>
    <itunes:image href="https://cdn.example.com/feed.jpg" />
    <item>
      <guid>episode-1</guid>
      <title>Episode One</title>
      <itunes:author>BLCKLAB</itunes:author>
      <itunes:duration>01:02:03</itunes:duration>
      <enclosure url="https://cdn.example.com/episode-1.mp3" type="audio/mpeg" />
    </item>
    <item>
      <guid>skip-video</guid>
      <title>Video only</title>
      <enclosure url="https://cdn.example.com/video.mp4" type="video/mp4" />
    </item>
  </channel>
</rss>`;

describe('external sources', () => {
  it('detects common YouTube URL shapes without changing the Track.src contract', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(getTrackSourceType({ id: 'yt', src: 'https://youtu.be/dQw4w9WgXcQ', title: 'YT' })).toBe('youtube');
    expect(getTrackSourceType({ id: 'mp3', src: 'https://example.com/file.mp3', title: 'MP3' })).toBe('audio');
  });

  it('normalizes an RSS podcast feed into a normal neiroX playlist', () => {
    const playlist = parseRssPlaylist(rssXml, { sourceUrl: 'https://example.com/feed.xml' });
    expect(playlist.title).toBe('neiroX Radio');
    expect(playlist.artwork).toBe('https://cdn.example.com/feed.jpg');
    expect(playlist.tracks).toHaveLength(1);
    expect(playlist.tracks[0]).toMatchObject({
      title: 'Episode One',
      artist: 'BLCKLAB',
      duration: 3723,
      src: 'https://cdn.example.com/episode-1.mp3',
      source: { type: 'audio', url: 'https://cdn.example.com/episode-1.mp3', mimeType: 'audio/mpeg' },
      feedUrl: 'https://example.com/feed.xml'
    });
  });

  it('loads RSS through Player using a caller supplied fetcher', async () => {
    const player = new Player({ lazy: true });
    const playlist = await player.loadRss('https://example.com/feed.xml', {
      fetcher: async () => new Response(rssXml, { status: 200, headers: { 'content-type': 'application/rss+xml' } })
    });
    expect(playlist?.title).toBe('neiroX Radio');
    expect(player.getActivePlaylistId()).toBe(playlist?.id);
    expect(player.getCurrentTrack()?.title).toBe('Episode One');
    expect(player.getActiveSourceType()).toBe('audio');
    player.destroy();
  });
});
