import { act } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer, type LayerOptions } from '../src';
import { Plot } from '../src/plot';
import { baseView, createPlot, range, renderWithPlot } from './helpers';

describe('<ArrayLayer />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('overlays data on mount and removes the layer on unmount', () => {
    const plot = createPlot();
    const data = range(1001);
    const { unmount } = renderWithPlot(plot, <ArrayLayer data={data} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array(data));
    unmount();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('accepts typed arrays', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={new Float32Array([1, 2, 3])} />,
    );
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([1, 2, 3]));
    rerender(<ArrayLayer data={new Float64Array([4, 5, 6, 7])} />);
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([4, 5, 6, 7]));
  });

  it('reloads new data without re-sending an unchanged header', () => {
    const plot = createPlot();
    const reload = vi.spyOn(Plot.prototype, 'reload');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const options = { type: 1000 };
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={range(10)} options={options} />,
    );
    const next = range(10, 2);
    rerender(<ArrayLayer data={next} options={options} />);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload.mock.calls[0][2]).toBeUndefined();
    expect(headermod).not.toHaveBeenCalled();
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array(next));
  });

  it('applies data and header together with a single reload', () => {
    const plot = createPlot();
    const reload = vi.spyOn(Plot.prototype, 'reload');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={range(10)} options={{ xdelta: 1 }} />,
    );
    rerender(<ArrayLayer data={range(10, 2)} options={{ xdelta: 2 }} />);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload.mock.calls[0][2]).toEqual({ xdelta: 2 });
    expect(headermod).not.toHaveBeenCalled();
    expect(plot._Gx.lyr[0].hcb.xdelta).toBe(2);
  });

  it('changes the raster width without modifying a sibling', () => {
    const plot = createPlot();
    const data = [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ];
    const tree = (subsize: number) => (
      <>
        <ArrayLayer data={data} options={{ subsize }} />
        <ArrayLayer data={data} options={{ subsize: 2 }} />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree(2));
    rerender(tree(4));
    expect(plot._Gx.lyr.map((l) => l.hcb.subsize)).toEqual([4, 2]);
    expect(plot._Gx.lyr.map((l) => l.hcb.size)).toEqual([2, 4]);
  });

  it('switches renderers when empty input becomes a raster and back', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(plot, <ArrayLayer data={[]} />);
    rerender(
      <ArrayLayer
        data={[
          [1, 2],
          [3, 4],
        ]}
      />,
    );
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].hcb).toMatchObject({
      type: 2000,
      subsize: 2,
      size: 2,
    });
    rerender(<ArrayLayer data={[5, 6]} />);
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([5, 6]));
  });

  it('targets the right header after a multi-trace overlay', () => {
    const plot = createPlot();
    const rows = [
      [1, 2],
      [3, 4],
    ];
    const tree = (data: number[]) => (
      <>
        <ArrayLayer data={rows} layerOptions={{ layerType: '1D' }} />
        <ArrayLayer data={data} />
      </>
    );
    const { rerender, unmount } = renderWithPlot(plot, tree([10, 11]));
    rerender(tree([20, 21]));
    expect(plot._Gx.lyr.map((l) => l.hcb.dview)).toEqual([
      new Float32Array([1, 2, 3, 4]),
      new Float32Array([1, 2, 3, 4]),
      new Float32Array([20, 21]),
    ]);
    unmount();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('refreshes static traces and supports disabling maxhold', () => {
    const plot = createPlot();
    const data = [1, 2];
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={data} layerOptions={{ maxhold: null }} />,
    );
    rerender(
      <ArrayLayer data={data} layerOptions={{ maxhold: { decay: 1 } }} />,
    );
    const layer = plot._Gx.lyr[0];
    expect(layer.maxhold).toEqual({ decay: 1 });
    const refresh = vi.spyOn(plot, 'refresh');
    rerender(
      <ArrayLayer
        data={data}
        layerOptions={{ color: 'blue', maxhold: null }}
      />,
    );
    expect(layer.color).toBe('blue');
    expect(layer.maxhold).toBeUndefined();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('changes layer settings when layerOptions change', () => {
    const plot = createPlot();
    const data = range(1001);
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={data} layerOptions={{ framesize: 1000 }} />,
    );
    const size = plot._Gx.lyr[0].size;
    rerender(<ArrayLayer data={data} layerOptions={{ framesize: 50 }} />);
    expect(plot._Gx.lyr[0].size).toBe(50);
    expect(size).not.toBe(50);
  });

  it('does nothing when props are unchanged', () => {
    const plot = createPlot();
    const data = range(10);
    const layerOptions = { framesize: 10 };
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={data} layerOptions={layerOptions} />,
    );
    const reload = vi.spyOn(Plot.prototype, 'reload');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const getLayer = vi.spyOn(Plot.prototype, 'get_layer');
    rerender(<ArrayLayer data={data} layerOptions={layerOptions} />);
    expect(reload).not.toHaveBeenCalled();
    expect(headermod).not.toHaveBeenCalled();
    expect(getLayer).not.toHaveBeenCalled();
  });

  it('does not let sigplot mutate the options passed in', () => {
    const plot = createPlot();
    // sigplot deletes `name` from the layer options it's given
    const layerOptions = { name: 'signal' };
    renderWithPlot(
      plot,
      <ArrayLayer data={[1, 2]} layerOptions={layerOptions} />,
    );
    expect(layerOptions).toEqual({ name: 'signal' });
    expect(plot._Gx.lyr[0].name).toBe('signal');
  });

  it('passes user_data through by reference', () => {
    const plot = createPlot();
    const userData = { id: 7 };
    renderWithPlot(
      plot,
      <ArrayLayer data={[1, 2]} layerOptions={{ user_data: userData }} />,
    );
    expect(plot._Gx.lyr[0].user_data).toBe(userData);
  });

  it('keeps tracking its own layer after a sibling is removed', () => {
    const plot = createPlot();
    let showFirst: (show: boolean) => void = () => {};
    let setSecond: (data: number[]) => void = () => {};
    function Layers() {
      const [show, setShow] = useState(true);
      const [second, setData] = useState([10, 20, 30]);
      showFirst = setShow;
      setSecond = setData;
      return (
        <>
          {show && <ArrayLayer data={[1, 2, 3]} />}
          <ArrayLayer data={second} />
        </>
      );
    }
    const { unmount } = renderWithPlot(plot, <Layers />);
    expect(plot._Gx.lyr).toHaveLength(2);

    act(() => showFirst(false));
    expect(plot._Gx.lyr).toHaveLength(1);

    act(() => setSecond([7, 8, 9]));
    expect(plot._Gx.lyr[0].ypoint).toEqual(new Float64Array([7, 8, 9]));

    unmount();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it.each([
    ['color', 'red'],
    ['display', false],
    ['fillStyle', 'red'],
    ['line', 1],
    ['name', 'signal'],
    ['opacity', 0.5],
    ['radius', 8],
    ['symbol', 2],
    ['thick', 5],
  ])('updates %s in place and restores its default', (key, value) => {
    const plot = createPlot();
    const data = [1, 2, 3];
    const { rerender } = renderWithPlot(plot, <ArrayLayer data={data} />);
    const layer = plot._Gx.lyr[0];
    const initial = layer[key];

    rerender(<ArrayLayer data={data} layerOptions={{ [key]: value }} />);
    expect(layer[key]).toBe(value);
    rerender(<ArrayLayer data={data} />);
    expect(layer[key]).toBe(initial);
    expect(plot._Gx.lyr).toEqual([layer]);
  });

  it('restores the raster settings sigplot applies itself', () => {
    const plot = createPlot();
    const rows = [
      [1, 2],
      [3, 4],
    ];
    const { rerender } = renderWithPlot(plot, <ArrayLayer data={rows} />);
    const settings = () => {
      const { xcompression, drawmode, xmax, ymax } = plot._Gx.lyr[0];
      return { xcompression, drawmode, xmax, ymax };
    };
    const initial = settings();
    rerender(
      <ArrayLayer
        data={[...rows, [5, 6]]}
        layerOptions={{
          xcmp: 'max',
          drawmode: 'falling',
          drawdirection: 'horizontal',
        }}
      />,
    );
    expect(settings()).toMatchObject({ xcompression: 3, drawmode: 'falling' });
    rerender(<ArrayLayer data={rows} />);
    expect(settings()).toEqual(initial);
  });

  it('restores the automatic color of a trace mounted with its own', () => {
    const plot = createPlot();
    const data = [1, 2, 3];
    const tree = (color?: string) => (
      <>
        <ArrayLayer data={data} />
        <ArrayLayer data={data} layerOptions={{ color }} />
      </>
    );
    const reference = createPlot();
    renderWithPlot(reference, tree());
    const { rerender } = renderWithPlot(plot, tree('red'));
    rerender(tree());
    expect(plot._Gx.lyr[1].color).toBe(reference._Gx.lyr[1].color);
  });

  it('updates every trace when rows are drawn as lines', () => {
    const plot = createPlot();
    const rows = [
      [1, 2],
      [3, 4],
    ];
    const tree = (layerOptions: LayerOptions) => (
      <ArrayLayer
        data={rows}
        layerOptions={{ layerType: '1D', ...layerOptions }}
      />
    );
    const { rerender } = renderWithPlot(plot, tree({}));
    const get = (key: string) => plot._Gx.lyr.map((layer) => layer[key]);
    const names = get('name');
    const colors = get('color');

    rerender(tree({ color: 'red', name: 'row' }));
    expect(get('color')).toEqual(['red', 'red']);
    expect(get('name')).toEqual(['row.001', 'row.002']);
    rerender(tree({ name: ['a', 'b'] }));
    expect(get('color')).toEqual(colors);
    expect(get('name')).toEqual(['a', 'b']);
    rerender(tree({}));
    expect(get('name')).toEqual(names);
  });

  it('keeps showing real data when the frame size or the data changes', () => {
    const plot = createPlot();
    const tree = (data: number[], framesize?: number) => (
      <ArrayLayer data={data} layerOptions={{ framesize }} />
    );
    const shown = () => {
      const { ypoint, size } = plot._Gx.lyr[0];
      return Array.from(ypoint ?? []).slice(0, size);
    };
    const data = [1, 2, 3, 4];
    const { rerender } = renderWithPlot(plot, tree(data));
    rerender(tree(data, 2));
    expect(shown()).toEqual([1, 2]);
    rerender(tree([5, 6, 7, 8], 2));
    expect(shown()).toEqual([5, 6]);
    rerender(tree([5, 6, 7, 8]));
    expect(shown()).toEqual([5, 6, 7, 8]);
  });

  it('leaves hidden layers out of the axes but keeps their data current', () => {
    const plot = createPlot();
    const small = [1, 2, 3];
    const tree = (large: number[], display: boolean) => (
      <>
        <ArrayLayer data={small} />
        <ArrayLayer data={large} layerOptions={{ display }} />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree([100, 200], false));
    expect(baseView(plot).ymax).toBeLessThan(4);
    rerender(tree([300, 400], false));
    expect(baseView(plot).ymax).toBeLessThan(4);
    rerender(tree([300, 400], true));
    expect(baseView(plot).ymax).toBeGreaterThan(400);
  });

  it('keeps valid axes while its only layer is hidden', () => {
    const plot = createPlot();
    const tree = (data: number[]) => (
      <ArrayLayer data={data} layerOptions={{ display: false }} />
    );
    const { rerender } = renderWithPlot(plot, tree([1, 2, 3]));
    rerender(tree([4, 5, 6]));
    expect(Object.values(baseView(plot)).every(Number.isFinite)).toBe(true);
  });

  it('loads all of its data when mounted while zoomed in', () => {
    const plot = createPlot();
    const data = range(100, 1);
    const tree = (more: boolean) => (
      <>
        <ArrayLayer data={data} />
        {more && <ArrayLayer data={data} />}
      </>
    );
    const { rerender } = renderWithPlot(plot, tree(false));
    plot.zoom({ x: 10, y: 80 }, { x: 40, y: 20 });
    rerender(tree(true));
    expect(plot._Mx.level).toBe(1);
    expect(plot._Gx.lyr[1].size).toBe(100);
  });

  it('keeps the zoom when rows drawn as lines are rebuilt', () => {
    const plot = createPlot();
    const tree = (scale: number) => (
      <ArrayLayer
        data={[range(100, scale), range(100, scale)]}
        layerOptions={{ layerType: '1D' }}
      />
    );
    const { rerender } = renderWithPlot(plot, tree(1));
    plot.zoom({ x: 10, y: 80 }, { x: 40, y: 20 });
    rerender(tree(5));
    expect(plot._Mx.level).toBe(1);
    plot.unzoom();
    expect(baseView(plot).ymax).toBeGreaterThan(5 * 99);
  });

  it('accepts typed-array rows and follows their width', () => {
    const plot = createPlot();
    const rows = (width: number) => [
      new Float32Array(width),
      new Float32Array(width),
    ];
    const { rerender } = renderWithPlot(plot, <ArrayLayer data={rows(2)} />);
    rerender(<ArrayLayer data={rows(3)} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].hcb).toMatchObject({ subsize: 3, size: 2 });
  });

  it('applies new units and drops removed header fields', () => {
    const plot = createPlot();
    const data = [1, 2, 3];
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={data} options={{ xunits: 'Time', xdelta: 2 }} />,
    );
    rerender(<ArrayLayer data={data} options={{ xunits: 'Frequency' }} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0]).toMatchObject({ xlab: 3, xdelta: 1 });
  });
});
