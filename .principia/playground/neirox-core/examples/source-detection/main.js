export function run({ module, inputs }) {
  const track = { id: 'example', title: 'Example', src: String(inputs.url) };
  if (inputs.source !== 'auto') track.source = { type: inputs.source };
  return { sourceType: module.getTrackSourceType(track), isYouTubeUrl: module.isYouTubeUrl(track.src), videoId: module.getYouTubeVideoId(track) };
}
