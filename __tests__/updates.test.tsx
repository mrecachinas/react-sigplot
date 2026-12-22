import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  ArrayLayer,
  type ArrayLayerProps,
  BlueLayer,
  type BlueLayerProps,
} from '../src';
import type { Plot } from '../src/plot';
import {
  baseView,
  blueHeader,
  createPlot,
  range,
  renderWithPlot,
} from './helpers';

const short = range(12, 1);
const long = range(20, 3);
const rows = [
  [1, 2, 3],
  [4, 5, 6],
];

const arrays: ArrayLayerProps[] = [
  { data: short },
  { data: long },
  { data: long, options: { xdelta: 2, xunits: 'Time' } },
  { data: long, options: { format: 'CF' } },
  { data: short, layerOptions: { framesize: 6, name: 'short' } },
  { data: long, layerOptions: { color: 'red', thick: 3 } },
  { data: rows },
  { data: rows, options: { xstart: 5 }, layerOptions: { opacity: 0.5 } },
  { data: short, options: { subsize: 4 } },
  { data: [new Float32Array([9, 8]), new Float32Array([7, 6])] },
];

const headers: BlueLayerProps[] = [
  { data: blueHeader(short) },
  { data: blueHeader(long), layerOptions: { color: 'red' } },
  { data: blueHeader(long), options: { xdelta: 2 } },
  { data: blueHeader(short, { subsize: 4 }) },
  { data: blueHeader(long, { subsize: 5 }), options: { xunits: 'Time' } },
];

/** What the user would see after zooming all the way out. */
function appearance(plot: Plot) {
  const draw = plot as unknown as { _refresh(): void };
  plot.unzoom();
  draw._refresh();
  plot.rescale();
  draw._refresh();
  const { xmin, xmax, ymin, ymax } = baseView(plot);
  return {
    axes: [xmin, xmax, ymin, ymax],
    origin: plot._Mx.origin,
    layers: plot._Gx.lyr.map((layer) => ({
      header: [layer.hcb.format, layer.hcb.subsize, layer.hcb.size],
      points: layer.ypoint && Array.from(layer.ypoint).slice(0, layer.size),
      samples: layer.hcb.dview,
      ...Object.fromEntries(
        ['name', 'color', 'thick', 'opacity', 'xstart', 'xdelta', 'xlab'].map(
          (key) => [key, layer[key]],
        ),
      ),
    })),
  };
}

describe('an updated layer looks the same as a newly mounted one', () => {
  const sibling = <ArrayLayer key="sibling" data={[1, 2, 30]} />;
  const cases: [string, ReactNode[]][] = [
    ['ArrayLayer', arrays.map((props) => <ArrayLayer key="a" {...props} />)],
    ['BlueLayer', headers.map((props) => <BlueLayer key="b" {...props} />)],
  ];

  describe.each(cases)('%s', (_, layers) => {
    it.each([
      ['on its own', false, (layer: ReactNode) => layer],
      ['on its own, zoomed in', true, (layer: ReactNode) => layer],
      ['below another layer', true, (layer: ReactNode) => [layer, sibling]],
      ['above another layer', true, (layer: ReactNode) => [sibling, layer]],
    ])('%s', (_, zoom, place) => {
      const tree = (layer: ReactNode) => <>{place(layer)}</>;
      const expected = layers.map((layer) => {
        const plot = createPlot();
        const { unmount } = renderWithPlot(plot, tree(layer));
        const result = appearance(plot);
        unmount();
        return result;
      });
      for (const [from, before] of layers.entries()) {
        for (const [to, after] of layers.entries()) {
          const plot = createPlot();
          const { rerender, unmount } = renderWithPlot(plot, tree(before));
          if (zoom) plot.zoom({ x: 2, y: 8 }, { x: 5, y: 1 });
          rerender(tree(after));
          expect(appearance(plot), `${from} to ${to}`).toEqual(expected[to]);
          unmount();
          plot.disable_listeners();
        }
      }
    });
  });
});
