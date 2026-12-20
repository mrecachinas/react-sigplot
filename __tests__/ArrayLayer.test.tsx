import { act } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer } from '../src';
import { Plot } from '../src/plot';
import { createPlot, range, renderWithPlot } from './helpers';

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

  it('headermods when only options change', () => {
    const plot = createPlot();
    const reload = vi.spyOn(Plot.prototype, 'reload');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const data = range(1001);
    const { rerender } = renderWithPlot(
      plot,
      <ArrayLayer data={data} options={{}} />,
    );
    rerender(<ArrayLayer data={data} options={{ subsize: 100 }} />);
    expect(headermod).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
    expect(plot._Gx.lyr[0].hcb.subsize).toBe(100);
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
});
