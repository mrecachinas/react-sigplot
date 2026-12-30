import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ArrayLayer,
  BlueLayer,
  BoxesPlugin,
  HrefLayer,
  LayerPlugin,
  PipeLayer,
  SigPlot,
  WebsocketLayer,
} from '../src';
import { BoxesPluginClass, Plot } from '../src/plot';
import { blueHeader } from './helpers';

const METHODS = [
  'change_settings',
  'checkresize',
  'headermod',
  'push',
  'reload',
  'refresh',
  'get_layer',
  'remove_layer',
  'overlay_array',
  'overlay_pipe',
  'overlay_bluefile',
  'overlay_href',
  'overlay_websocket',
  'add_plugin',
  'remove_plugin',
] as const;

class FakeWebSocket extends EventTarget {
  binaryType = 'blob';
  close() {}
}

describe('re-rendering with equal inline options', () => {
  beforeEach(() => {
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.spyOn(Plot.prototype, 'overlay_href').mockReturnValue('href');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not call into sigplot', () => {
    const data = [1, 2, 3, 4];
    const hcb = blueHeader([1, 2, 3]);
    const layerPlugin = { init: vi.fn(), dispose: vi.fn() };
    // Every options object is recreated on each render, as inline props are
    const tree = () => (
      <SigPlot options={{ autol: 100, colors: { fg: '#fff' } }}>
        <ArrayLayer
          data={data}
          options={{ type: 1000 }}
          layerOptions={{ name: ['a'] }}
        >
          <LayerPlugin plugin={layerPlugin} />
        </ArrayLayer>
        <PipeLayer options={{ type: 1000 }} layerOptions={{ framesize: 4 }} />
        <BlueLayer
          data={hcb}
          options={{ xdelta: 1 }}
          layerOptions={{ name: 'b' }}
        />
        <HrefLayer href="a.tmp" options={{ name: 'c' }} />
        <WebsocketLayer
          wsurl="ws://host"
          overrides={{ type: 1000 }}
          options={{ framesize: 4 }}
        />
        <BoxesPlugin options={{ enableSelect: true }} />
      </SigPlot>
    );
    const { rerender } = render(tree());
    const spies = METHODS.map((name) => vi.spyOn(Plot.prototype, name));
    for (const spy of spies) spy.mockClear();
    const plugin = vi.spyOn(BoxesPluginClass.prototype, 'enableSelect');

    rerender(tree());
    rerender(tree());

    for (const spy of spies) {
      expect(spy, spy.getMockName()).not.toHaveBeenCalled();
    }
    expect(plugin).not.toHaveBeenCalled();
    expect(layerPlugin.init).toHaveBeenCalledTimes(1);
    expect(layerPlugin.dispose).not.toHaveBeenCalled();
  });
});
