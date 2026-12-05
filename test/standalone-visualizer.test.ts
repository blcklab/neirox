import { Player } from '../src/core/player';
import { mountPlayerVisualizer } from '../src/ui';

describe('standalone visualizer public API', () => {
  it('attaches to one existing player and disposes independently', () => {
    const player = new Player({ lazy: true });
    const host = document.createElement('div');
    document.body.append(host);
    try {
      const before = player.getState();
      const detach = mountPlayerVisualizer(player, host, 'line');
      expect(host.querySelectorAll('canvas')).toHaveLength(1);
      expect(host.dataset.visualizer).toBe('line');
      expect(player.getState()).toBe(before);
      detach();
      detach();
      expect(host.querySelector('canvas')).toBeNull();
      const again = mountPlayerVisualizer(player, host, 'levels');
      expect(host.dataset.visualizer).toBe('levels');
      player.destroy();
      expect(host.querySelector('canvas')).toBeNull();
      again();
    } finally {
      player.destroy();
      host.remove();
    }
  });
});
