import sigplot from 'sigplot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ArrayLayer,
  type BlueHeader,
  HrefLayer,
  type LayerOptions,
} from '../src';
import { Plot } from '../src/plot';
import { blueHeader, createPlot, renderWithPlot } from './helpers';

describe('<HrefLayer />', () => {
  let nextId = 0;

  beforeEach(() => {
    nextId = 0;
    // Avoid real network requests; sigplot returns the layer UUID synchronously
    vi.spyOn(Plot.prototype, 'overlay_href').mockImplementation(
      () => `href-${nextId++}`,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('overlays the href with onload and options', () => {
    const plot = createPlot();
    const onload = vi.fn();
    const options = { name: 'penny' };
    renderWithPlot(
      plot,
      <HrefLayer href="dat/penny.prm" onload={onload} options={options} />,
    );
    expect(plot.overlay_href).toHaveBeenCalledWith(
      'dat/penny.prm',
      expect.any(Function),
      options,
    );
    const header = blueHeader([1]);
    vi.mocked(plot.overlay_href).mock.calls[0][1]?.(header, 'href-0');
    expect(onload).toHaveBeenCalledWith(header, 'href-0');
  });

  it('replaces only its own layer when href changes', () => {
    const plot = createPlot();
    const removeLayer = vi.spyOn(Plot.prototype, 'remove_layer');
    const deoverlay = vi.spyOn(Plot.prototype, 'deoverlay');
    const tree = (href: string) => (
      <>
        <ArrayLayer data={[1, 2, 3]} />
        <HrefLayer href={href} />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree('a.tmp'));
    rerender(tree('b.tmp'));

    expect(removeLayer).toHaveBeenCalledTimes(1);
    expect(removeLayer).toHaveBeenCalledWith('href-0');
    expect(deoverlay).not.toHaveBeenCalled();
    expect(plot.overlay_href).toHaveBeenLastCalledWith(
      'b.tmp',
      expect.any(Function),
      {},
    );
    expect(plot._Gx.lyr).toHaveLength(1);
  });

  it('does nothing when props are unchanged', () => {
    const plot = createPlot();
    const removeLayer = vi.spyOn(Plot.prototype, 'remove_layer');
    const options = {};
    const { rerender } = renderWithPlot(
      plot,
      <HrefLayer href="a.tmp" options={options} />,
    );
    rerender(<HrefLayer href="a.tmp" options={options} />);
    expect(plot.overlay_href).toHaveBeenCalledTimes(1);
    expect(removeLayer).not.toHaveBeenCalled();
  });

  it('removes every layer it created on unmount', () => {
    vi.mocked(Plot.prototype.overlay_href).mockReturnValue(['a', 'b']);
    const plot = createPlot();
    const removeLayer = vi.spyOn(Plot.prototype, 'remove_layer');
    const { unmount } = renderWithPlot(plot, <HrefLayer href="a.tmp|b.tmp" />);
    unmount();
    expect(removeLayer.mock.calls).toEqual([['a'], ['b']]);
  });
});

function mockReader(kind: 'bluefile' | 'matfile') {
  const readers = sigplot[kind] as Record<
    string,
    {
      prototype: {
        read_http(url: string, complete: (file: BlueHeader) => void): void;
      };
    }
  >;
  const reader =
    readers[kind === 'matfile' ? 'MatFileReader' : 'BlueFileReader'];
  return vi.spyOn(reader.prototype, 'read_http').mockImplementation(() => {});
}

describe('delayed file reads', () => {
  afterEach(() => vi.restoreAllMocks());

  it('changes the settings of every loaded file', () => {
    const read = mockReader('bluefile');
    const plot = createPlot();
    const tree = (options: LayerOptions) => (
      <HrefLayer href="a.tmp|b.tmp" options={options} />
    );
    const { rerender } = renderWithPlot(plot, tree({ name: 'file' }));
    for (const [, complete] of read.mock.calls) complete(blueHeader([1, 2]));
    const get = (key: string) => plot._Gx.lyr.map((layer) => layer[key]);
    expect(get('name')).toEqual(['file', 'file']);
    rerender(tree({ name: 'file', display: false }));
    expect(get('display')).toEqual([false, false]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it.each([
    'bluefile',
    'matfile',
  ] as const)('owns the actual %s layer until cleanup', (kind) => {
    const read = mockReader(kind);
    const plot = createPlot();
    const first = vi.fn();
    const latest = vi.fn();
    const ext = kind === 'matfile' ? 'mat' : 'tmp';
    const tree = (file: string, color: string, onload: () => void) => (
      <HrefLayer
        href={`${file}.${ext}`}
        options={{ color, name: color }}
        onload={onload}
      />
    );
    const { rerender, unmount } = renderWithPlot(plot, tree('a', 'red', first));
    rerender(tree('a', 'blue', latest));
    expect(read).toHaveBeenCalledOnce();
    read.mock.calls[0][1](blueHeader([1, 2]));
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
    expect(plot.get_layer(latest.mock.calls[0][1])).toMatchObject({
      color: 'blue',
      name: 'blue',
    });
    rerender(tree('b', 'red', latest));
    expect(plot._Gx.lyr).toHaveLength(0);
    unmount();
    read.mock.calls[1][1](blueHeader([3, 4]));
    expect(latest).toHaveBeenCalledOnce();
    expect(plot._Gx.lyr).toHaveLength(0);
    expect(plot._Gx.HCB_UUID).toEqual({});
  });
});
