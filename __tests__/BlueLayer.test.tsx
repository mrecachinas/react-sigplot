import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer, BlueLayer } from '../src';
import { Plot } from '../src/plot';
import {
  baseView,
  blueHeader,
  createPlot,
  range,
  renderWithPlot,
} from './helpers';

describe('<BlueLayer />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('overlays the header on mount and removes it on unmount', () => {
    const plot = createPlot();
    const hcb = blueHeader([1, 2, 3]);
    const { unmount } = renderWithPlot(plot, <BlueLayer data={hcb} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([1, 2, 3]));
    unmount();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('replaces the layer when given a new header', () => {
    const plot = createPlot();
    const overlay = vi.spyOn(Plot.prototype, 'overlay_bluefile');
    const reload = vi.spyOn(Plot.prototype, 'reload');
    const layerOptions = { name: 'blue' };
    const { rerender } = renderWithPlot(
      plot,
      <BlueLayer data={blueHeader([1, 2, 3])} layerOptions={layerOptions} />,
    );
    rerender(
      <BlueLayer data={blueHeader([4, 5])} layerOptions={layerOptions} />,
    );

    expect(overlay).toHaveBeenCalledTimes(2);
    // sigplot deletes `name` from the options it's given; ours stay intact
    expect(layerOptions).toEqual({ name: 'blue' });
    expect(plot._Gx.lyr[0].name).toBe('blue');
    expect(reload).not.toHaveBeenCalled();
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([4, 5]));
  });

  it('keeps its place, color, and scaling when the data changes', () => {
    const plot = createPlot();
    const line = [1, 2, 3, 4];
    const tree = (scale: number) => (
      <>
        <BlueLayer data={blueHeader(range(16, scale), { subsize: 4 })} />
        <BlueLayer data={blueHeader(range(4, scale))} />
        <ArrayLayer data={line} />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree(1));
    const describeLayers = () =>
      plot._Gx.lyr.map((layer) => [layer.hcb.subsize, layer.color]);
    const before = describeLayers();
    rerender(tree(100));
    expect(describeLayers()).toEqual(before);
    expect(plot._Gx.HCB.map((id) => plot.get_traces(id)[0])).toEqual(
      plot._Gx.lyr,
    );
    expect(baseView(plot).ymax).toBeGreaterThan(300);
  });

  it('keeps the zoom when the data of the only layer changes', () => {
    const plot = createPlot();
    const tree = (scale: number) => (
      <BlueLayer data={blueHeader(range(100, scale))} />
    );
    const { rerender } = renderWithPlot(plot, tree(1));
    plot.zoom({ x: 10, y: 80 }, { x: 40, y: 20 });
    rerender(tree(2));
    expect(plot._Mx.level).toBe(1);
  });

  it('headermods when options change', () => {
    const plot = createPlot();
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const hcb = blueHeader([1, 2, 3]);
    const { rerender } = renderWithPlot(
      plot,
      <BlueLayer data={hcb} options={{}} />,
    );
    rerender(<BlueLayer data={hcb} options={{ xdelta: 2 }} />);
    expect(headermod).toHaveBeenCalledTimes(1);
    expect(plot._Gx.lyr[0].hcb.xdelta).toBe(2);
  });

  it('applies overrides on mount and replacement without modifying the source', () => {
    const plot = createPlot();
    const first = blueHeader([1, 2]);
    const next = blueHeader([3, 4]);
    const { rerender } = renderWithPlot(
      plot,
      <BlueLayer data={first} options={{ xdelta: 3 }} />,
    );
    expect(plot._Gx.lyr[0].xdelta).toBe(3);
    rerender(<BlueLayer data={next} options={{ xdelta: 5 }} />);
    expect(plot._Gx.lyr[0].xdelta).toBe(5);
    expect(first.xdelta).toBe(1);
    expect(next.xdelta).toBe(1);
  });

  it('changes layer settings when layerOptions change', () => {
    const plot = createPlot();
    const hcb = blueHeader([1, 2, 3, 4]);
    const { rerender } = renderWithPlot(
      plot,
      <BlueLayer data={hcb} layerOptions={{ framesize: 4 }} />,
    );
    rerender(<BlueLayer data={hcb} layerOptions={{ framesize: 2 }} />);
    expect(plot._Gx.lyr[0].size).toBe(2);
  });

  it('does nothing when props are unchanged', () => {
    const plot = createPlot();
    const hcb = blueHeader([1, 2, 3]);
    const { rerender } = renderWithPlot(plot, <BlueLayer data={hcb} />);
    const overlay = vi.spyOn(Plot.prototype, 'overlay_bluefile');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    rerender(<BlueLayer data={hcb} />);
    expect(overlay).not.toHaveBeenCalled();
    expect(headermod).not.toHaveBeenCalled();
  });
});
