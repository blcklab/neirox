export function run({ module, imports, inputs }) {
  return { time: imports.time.formatTime(Number(inputs.seconds)), originalFeed: inputs.feed, proxiedFeed: module.applyRssProxy(inputs.feed, inputs.proxy) };
}
