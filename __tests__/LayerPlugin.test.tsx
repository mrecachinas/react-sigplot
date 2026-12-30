import { render } from '@testing-library/react';
import { type ReactNode, StrictMode } from 'react';
import sigplot from 'sigplot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ArrayLayer,
  BlueLayer,
  type Highlight,
  HrefLayer,
  LayerPlugin,
  PipeLayer,
  type PlotLayer,
  type PlotLayerPlugin,
  SigPlot,
  WebsocketLayer,
} from '../src';
import type { Plot } from '../src/plot';
import { blueHeader, createPlot, renderWithPlot } from './helpers';

const red: Highlight = { xstart: 0, xend: 1, color: 'red' };
const blue: Highlight = { xstart: 1, xend: 2, color: 'blue' };

function highlighter(highlight: Highlight): PlotLayerPlugin {
  return {
    init: (layer) => layer.add_highlight?.(highlight),
    dispose: (layer) => layer.remove_highlight?.(highlight),
  };
}

const redPlugin = highlighter(red);
const bluePlugin = highlighter(blue);

const highlights = (plot: Plot) =>
  plot._Gx.lyr.map((layer) => layer.get_highlights?.());

function mockPlugin() {
  return {
    init: vi.fn<PlotLayerPlugin['init']>(),
    dispose: vi.fn<NonNullable<PlotLayerPlugin['dispose']>>(),
  };
}

class FakeWebSocket extends EventTarget {
  binaryType = 'blob';
  close() {}
}

describe('<LayerPlugin />', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('only affects the layer it is nested in', () => {
    const plot = createPlot();
    const tree = (first: ReactNode, second: ReactNode) => (
      <>
        <ArrayLayer data={[1, 2, 3]}>{first}</ArrayLayer>
        <ArrayLayer data={[4, 5, 6]}>{second}</ArrayLayer>
        <ArrayLayer data={[7, 8, 9]} />
      </>
    );
    const onRed = <LayerPlugin plugin={redPlugin} />;
    const onBlue = <LayerPlugin plugin={bluePlugin} />;
    const { rerender } = renderWithPlot(plot, tree(onRed, onBlue));
    expect(highlights(plot)).toEqual([[red], [blue], []]);
    expect(plot._Gx.plugins).toHaveLength(0);

    rerender(tree(null, onBlue));
    expect(highlights(plot)).toEqual([[], [blue], []]);
    rerender(tree(onBlue, onBlue));
    expect(highlights(plot)).toEqual([[blue], [blue], []]);
  });

  it('swaps plugins without touching the layer', () => {
    const plot = createPlot();
    const data = [1, 2, 3];
    const tree = (plugin: PlotLayerPlugin) => (
      <ArrayLayer data={data}>
        <LayerPlugin plugin={plugin} />
      </ArrayLayer>
    );
    const { rerender } = renderWithPlot(plot, tree(redPlugin));
    const [layer] = plot._Gx.lyr;
    rerender(tree(bluePlugin));
    expect(plot._Gx.lyr[0]).toBe(layer);
    expect(highlights(plot)).toEqual([[blue]]);
  });

  it('stays attached when the layer updates in place', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const tree = (data: number[], color: string) => (
      <ArrayLayer data={data} layerOptions={{ color }}>
        <LayerPlugin plugin={plugin} />
      </ArrayLayer>
    );
    const { rerender } = renderWithPlot(plot, tree([1, 2, 3], 'red'));
    rerender(tree([4, 5, 6], 'blue'));
    expect(plugin.init).toHaveBeenCalledExactlyOnceWith(plot._Gx.lyr[0], plot);
    expect(plugin.dispose).not.toHaveBeenCalled();
  });

  it('moves to the new layer when its layer is replaced', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const tree = (format: string) => (
      <>
        <ArrayLayer data={[1, 2, 3, 4]} options={{ format }}>
          <LayerPlugin plugin={plugin} />
          <LayerPlugin plugin={redPlugin} />
        </ArrayLayer>
        <ArrayLayer data={[5, 6]} />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree('SF'));
    const [old] = plot._Gx.lyr;
    rerender(tree('CF'));
    const [next] = plot._Gx.lyr;
    expect(next).not.toBe(old);
    expect(plugin.dispose).toHaveBeenCalledExactlyOnceWith(old, plot);
    expect(plugin.init.mock.calls).toEqual([
      [old, plot],
      [next, plot],
    ]);
    expect(highlights(plot)).toEqual([[red], []]);
  });

  it('attaches to every trace of a layer', () => {
    const plot = createPlot();
    renderWithPlot(
      plot,
      <ArrayLayer
        data={[
          [1, 2, 3],
          [4, 5, 6],
        ]}
        layerOptions={{ layerType: '1D' }}
      >
        <LayerPlugin plugin={redPlugin} />
      </ArrayLayer>,
    );
    expect(highlights(plot)).toEqual([[red], [red]]);
  });

  it('disposes before the layer is removed on unmount', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const present: boolean[] = [];
    plugin.dispose.mockImplementation((layer: PlotLayer) => {
      present.push((plot._Gx.lyr as PlotLayer[]).includes(layer));
    });
    const { unmount } = renderWithPlot(
      plot,
      <ArrayLayer data={[1, 2, 3]}>
        <LayerPlugin plugin={plugin} />
      </ArrayLayer>,
    );
    unmount();
    expect(present).toEqual([true]);
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('works in every synchronous layer component', () => {
    vi.stubGlobal('WebSocket', FakeWebSocket);
    const plot = createPlot();
    const child = <LayerPlugin plugin={redPlugin} />;
    renderWithPlot(
      plot,
      <>
        <PipeLayer>{child}</PipeLayer>
        <BlueLayer data={blueHeader([1, 2, 3])}>{child}</BlueLayer>
        <WebsocketLayer wsurl="ws://host">{child}</WebsocketLayer>
      </>,
    );
    expect(highlights(plot)).toEqual([[red], [red], [red]]);
  });

  it('attaches to each HrefLayer file as it loads', () => {
    const { BlueFileReader } = sigplot.bluefile as {
      BlueFileReader: {
        prototype: {
          read_http(url: string, done: (file: object) => void): void;
        };
      };
    };
    const read = vi
      .spyOn(BlueFileReader.prototype, 'read_http')
      .mockImplementation(() => {});
    const plot = createPlot();
    const plugin = mockPlugin();
    const tree = (href: string) => (
      <HrefLayer
        href={href}
        onload={() => expect(plugin.init).toHaveBeenCalled()}
      >
        <LayerPlugin plugin={plugin} />
      </HrefLayer>
    );
    const { rerender } = renderWithPlot(plot, tree('a.tmp|b.tmp'));
    expect(plugin.init).not.toHaveBeenCalled();
    const [a, b] = read.mock.calls;
    a[1](blueHeader([1, 2]));
    expect(plugin.init.mock.calls).toEqual([[plot._Gx.lyr[0], plot]]);
    b[1](blueHeader([3, 4]));
    const loaded = [...plot._Gx.lyr];
    expect(plugin.init.mock.calls.map(([layer]) => layer)).toEqual(loaded);

    rerender(tree('c.tmp'));
    expect(plugin.dispose.mock.calls.map(([layer]) => layer)).toEqual(loaded);
    read.mock.calls[2][1](blueHeader([5, 6]));
    expect(plugin.init).toHaveBeenCalledTimes(3);
    expect(plugin.init).toHaveBeenLastCalledWith(plot._Gx.lyr[0], plot);
  });

  it('attaches once under Strict Mode', () => {
    let plot: Plot | null = null;
    render(
      <StrictMode>
        <SigPlot
          ref={(instance) => {
            plot = instance ?? plot;
          }}
        >
          <ArrayLayer data={[1, 2, 3]}>
            <LayerPlugin plugin={redPlugin} />
          </ArrayLayer>
        </SigPlot>
      </StrictMode>,
    );
    expect(highlights(plot as unknown as Plot)).toEqual([[red]]);
  });

  it('throws outside a layer', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      renderWithPlot(createPlot(), <LayerPlugin plugin={redPlugin} />),
    ).toThrow('must be nested in a layer');
  });
});
