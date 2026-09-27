import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer, HrefLayer, type PlotLayer } from '../src';
import { Plot } from '../src/plot';
import { createPlot, renderWithPlot } from './helpers';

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
      onload,
      options,
    );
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
      null,
      undefined,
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

  it('changes layer settings when options change', () => {
    const plot = createPlot();
    const layer = { change_settings: vi.fn() } as PlotLayer;
    const getLayer = vi
      .spyOn(Plot.prototype, 'get_layer')
      .mockReturnValue(layer);
    const { rerender } = renderWithPlot(plot, <HrefLayer href="a.tmp" />);
    rerender(<HrefLayer href="a.tmp" options={{ drawmode: 'righttoleft' }} />);
    expect(getLayer).toHaveBeenCalledWith('href-0');
    expect(layer.change_settings).toHaveBeenCalledWith({
      drawmode: 'righttoleft',
    });
    expect(plot.overlay_href).toHaveBeenCalledTimes(1);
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
