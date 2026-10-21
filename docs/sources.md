# Audio, YouTube, and RSS

neiroX keeps the track model simple: in most cases, you give a track a `src` and neiroX decides how to play it.

## Direct audio

Use any browser-playable media URL:

```ts
{
  id: 'episode-1',
  title: 'Episode 1',
  src: 'https://cdn.example.com/episode-1.mp3'
}
```

If you want to be explicit, add a source descriptor:

```ts
{
  id: 'episode-1',
  title: 'Episode 1',
  src: 'https://cdn.example.com/episode-1.mp3',
  source: {
    type: 'audio',
    mimeType: 'audio/mpeg'
  }
}
```

## YouTube

A normal YouTube URL works as a track source:

```ts
{
  id: 'youtube-1',
  title: 'YouTube track',
  src: 'https://www.youtube.com/watch?v=M7lc1UVf-VE'
}
```

You can also mark the source explicitly:

```ts
{
  id: 'youtube-1',
  title: 'YouTube track',
  src: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
  source: { type: 'youtube' }
}
```

The built-in UI creates the visible YouTube player surface for you.

For a headless player, provide your own target:

```ts
const player = new Player({
  sources: {
    youtube: {
      target: '#youtube-player'
    }
  }
});
```

Or set it later:

```ts
player.setYouTubeTarget('#youtube-player');
```

neiroX uses the official YouTube iframe player. It does not extract or hide YouTube audio streams.

## RSS and podcasts

Load an RSS or Atom feed with:

```ts
const playlist = await player.loadRss(
  'https://example.com/podcast/feed.xml'
);
```

Audio enclosures from the feed are converted into normal neiroX tracks.

You can also load a feed when the player is created:

```ts
const player = createPlayer({
  target: '#player',
  source: {
    type: 'rss',
    url: 'https://example.com/podcast/feed.xml'
  }
});
```

### When the feed blocks browser requests

Some feed servers do not allow cross-origin browser requests. In that case, configure a proxy URL with a `{url}` placeholder:

```ts
const player = createPlayer({
  sources: {
    rss: {
      proxy: 'https://proxy.example.com/?url={url}'
    }
  }
});
```

### Custom fetching

Use a custom fetcher when you need authentication, SSR, testing, or your own networking layer:

```ts
await player.loadRss(feedUrl, {
  fetcher: async (url) =>
    fetch(url, {
      headers: { Authorization: 'Bearer token' }
    })
});
```

## Source helpers

```ts
import {
  isYouTubeUrl,
  extractYouTubeVideoId,
  getYouTubeVideoId,
  getTrackSourceType,
  parseRssPlaylist,
  applyRssProxy
} from 'neirox/sources';
```
