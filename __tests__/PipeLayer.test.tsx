import { act, render } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer, PipeLayer, type PipeLayerHandle, SigPlot } from '../src';
import { Plot } from '../src/plot';
import { createPlot, frame, range, renderWithPlot } from './helpers';

const header = { type: 2000, subsize: 1000 };

describe('<PipeLayer />', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('overlays a pipe with the header and removes it on unmount', () => {
    const plot = createPlot();
    const { unmount } = renderWithPlot(plot, <PipeLayer options={header} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0].hcb).toMatchObject(header);
    unmount();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('does not let sigplot mutate the options passed in', () => {
    const plot = createPlot();
    // sigplot sets `pipe` on the header; frozen, that write is silently lost
    const options = Object.freeze({ type: 2000, subsize: 1000 });
    const layerOptions = Object.freeze({ name: 'stream' });
    renderWithPlot(
      plot,
      <PipeLayer options={options} layerOptions={layerOptions} />,
    );
    expect(plot._Gx.lyr[0].hcb.pipe).toBe(true);
  });

  it.each([
    ['number[]', [1, 2, 3]],
    ['Float32Array', new Float32Array([1, 2, 3])],
    ['ArrayBuffer', new Float32Array([1, 2, 3]).buffer],
  ])('pushes initial %s data on mount', (_, data) => {
    const plot = createPlot();
    const push = vi.spyOn(Plot.prototype, 'push');
    renderWithPlot(
      plot,
      <PipeLayer
        data={data}
        options={{ type: 1000 }}
        layerOptions={{ framesize: 3 }}
      />,
    );
    expect(push).toHaveBeenCalledTimes(1);
    expect(new Float64Array(plot._Gx.lyr[0].ybuf as ArrayBuffer)).toEqual(
      new Float64Array([1, 2, 3]),
    );
  });

  it('decodes raw buffers according to the stream format across updates', () => {
    const plot = createPlot();
    const tree = (data: number[]) => (
      <PipeLayer
        data={new Int16Array(data).buffer}
        options={{ format: 'SI' }}
        layerOptions={{ framesize: 2 }}
      />
    );
    const { rerender } = renderWithPlot(plot, tree([10, 20]));
    rerender(tree([-3, 4]));
    expect(new Float64Array(plot._Gx.lyr[0].ybuf as ArrayBuffer)).toEqual(
      new Float64Array([-3, 4]),
    );
  });

  it('consumes the first chunk before Strict Mode tears down the layer', () => {
    vi.useFakeTimers();
    const ref = createRef<Plot>();
    const { unmount } = render(
      <StrictMode>
        <SigPlot ref={ref}>
          <PipeLayer data={[1, 2, 3]} />
        </SigPlot>
      </StrictMode>,
    );
    expect(ref.current?._Gx.lyr).toHaveLength(1);
    const buffer = ref.current?._Gx.lyr[0].ybuf as ArrayBuffer;
    expect(Array.from(new Float64Array(buffer, 0, 3))).toEqual([1, 2, 3]);
    unmount();
    vi.advanceTimersByTime(1);
  });

  it('preserves history when only the trace color changes', () => {
    const plot = createPlot();
    const data = [1, 2, 3];
    const tree = (color: string) => (
      <PipeLayer
        data={data}
        layerOptions={{ color, framesize: 3, drawmode: 'scrolling' }}
      />
    );
    const { rerender } = renderWithPlot(plot, tree('red'));
    const layer = plot._Gx.lyr[0];
    const before = layer.ybuf;
    rerender(tree('blue'));
    expect(layer.color).toBe('blue');
    expect(layer.ybuf).toBe(before);
    expect(new Float64Array(layer.ybuf as ArrayBuffer)).toEqual(
      new Float64Array(data),
    );
  });

  it('does not push empty initial data', () => {
    const plot = createPlot();
    const push = vi.spyOn(Plot.prototype, 'push');
    renderWithPlot(plot, <PipeLayer data={[]} options={header} />);
    expect(push).not.toHaveBeenCalled();
  });

  it('decodes a complete raster row without scheduling a late write', () => {
    const plot = createPlot();
    const samples = new Float32Array([1, 2, 3]);
    renderWithPlot(
      plot,
      <PipeLayer data={samples.buffer} options={{ type: 2000, subsize: 3 }} />,
    );
    const layer = plot._Gx.lyr[0];
    expect(layer.buf).toEqual(samples);
    expect(layer.hcb.out_byte).toBe(samples.byteLength);
  });

  // sigplot only re-autoscales a 1-D pipe on pushes that carry a header, so
  // omitting an unchanged header would freeze the Y axis (0.x sent it too)
  it('pushes each new data reference once, with the header', () => {
    const plot = createPlot();
    const push = vi.spyOn(Plot.prototype, 'push');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const { rerender } = renderWithPlot(plot, <PipeLayer options={header} />);

    const data = range(1000);
    rerender(<PipeLayer data={data} options={header} />);
    rerender(<PipeLayer data={data} options={header} />);

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][2]).toEqual(header);
    expect(headermod).not.toHaveBeenCalled();
  });

  it('sends a changed header with the data push instead of a separate headermod', () => {
    const plot = createPlot();
    const push = vi.spyOn(Plot.prototype, 'push');
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const { rerender } = renderWithPlot(plot, <PipeLayer options={header} />);
    const next = { ...header, xdelta: 2 };
    rerender(<PipeLayer data={range(1000)} options={next} />);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][2]).toEqual(next);
    expect(headermod).not.toHaveBeenCalled();
  });

  it('headermods when only options change', () => {
    const plot = createPlot();
    const headermod = vi.spyOn(Plot.prototype, 'headermod');
    const data = range(1000);
    const { rerender } = renderWithPlot(
      plot,
      <PipeLayer data={data} options={header} />,
    );
    rerender(<PipeLayer data={data} options={{ ...header, xdelta: 2 }} />);
    expect(headermod).toHaveBeenCalledTimes(1);
  });

  it('changes layer settings when layerOptions change', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(
      plot,
      <PipeLayer options={header} layerOptions={{ drawmode: 'scrolling' }} />,
    );
    expect(plot._Gx.lyr[0].drawmode).toBe('scrolling');
    rerender(
      <PipeLayer options={header} layerOptions={{ drawmode: 'righttoleft' }} />,
    );
    expect(plot._Gx.lyr[0].drawmode).toBe('righttoleft');
  });

  it('streams with inline options when it is not the first layer', () => {
    const plot = createPlot();
    const tree = (data: number[]) => (
      <>
        <ArrayLayer data={[1, 2, 3]} />
        <PipeLayer
          data={data}
          options={{ type: 1000 }}
          layerOptions={{ framesize: 2 }}
        />
      </>
    );
    const { rerender } = renderWithPlot(plot, tree([1, 2]));
    expect(() => rerender(tree([3, 4]))).not.toThrow();
    expect(plot._Gx.lyr).toHaveLength(2);
  });

  it('plots every chunk pushed through the ref, even within one render', () => {
    const plot = createPlot();
    const pipe = createRef<PipeLayerHandle>();
    let setData: (data: number[]) => void = () => {};
    function Stream() {
      const [data, set] = useState<number[]>([]);
      setData = set;
      return (
        <PipeLayer ref={pipe} data={data} layerOptions={{ framesize: 6 }} />
      );
    }
    const { unmount } = renderWithPlot(plot, <Stream />);
    act(() => {
      for (const chunk of [[1, 2], [3, 4], [], [5, 6]]) {
        pipe.current?.push(chunk);
      }
    });
    expect(frame(plot)).toEqual([1, 2, 3, 4, 5, 6]);
    // The data prop still works alongside it
    act(() => setData([7]));
    expect(frame(plot)).toEqual([7, 2, 3, 4, 5, 6]);
    unmount();
    expect(pipe.current).toBeNull();
  });

  it('has a layer to push to as soon as the ref is set', () => {
    const pushed: number[] = [];
    const push = vi.spyOn(Plot.prototype, 'push');
    render(
      <StrictMode>
        <SigPlot>
          <PipeLayer
            ref={(pipe) => {
              if (!pipe) return;
              pipe.push([1, 2]);
              pushed.push(push.mock.calls.length);
            }}
          />
        </SigPlot>
      </StrictMode>,
    );
    expect(pushed.length).toBeGreaterThan(0);
    expect(push).toHaveBeenCalledTimes(pushed.length);
  });

  it.each([
    [3, 5],
    [5, 4],
    [8, 2],
    [11, 3],
    [20, 2],
  ])('keeps samples in order for chunks of %i', (length, chunks) => {
    const framesize = 8;
    const plot = createPlot();
    const all = range(length * chunks, 1);
    const chunk = (i: number) =>
      Float32Array.from(all.slice(i * length, (i + 1) * length));
    const tree = (i: number) => (
      <PipeLayer data={chunk(i)} layerOptions={{ framesize }} />
    );
    const { rerender } = renderWithPlot(plot, tree(0));
    for (let i = 1; i < chunks; i++) rerender(tree(i));

    const expected = new Array(framesize).fill(0);
    for (const [i, value] of all.entries()) expected[i % framesize] = value;
    expect(frame(plot)).toEqual(expected);
  });

  it('keeps complex samples in order across frames', () => {
    const plot = createPlot();
    renderWithPlot(
      plot,
      <PipeLayer
        data={range(10, 1)}
        options={{ format: 'CF' }}
        layerOptions={{ framesize: 3 }}
      />,
    );
    expect(frame(plot)).toEqual([6, 7, 8, 9, 4, 5]);
  });

  it('shows the newest samples when a chunk overfills a shifting frame', () => {
    const plot = createPlot();
    renderWithPlot(
      plot,
      <PipeLayer
        data={range(8, 1)}
        layerOptions={{ framesize: 4, drawmode: 'righttoleft' }}
      />,
    );
    expect(frame(plot)).toEqual([4, 5, 6, 7]);
  });

  it('restarts with the right decoder when the format changes', () => {
    const plot = createPlot();
    const tree = (data: ArrayBuffer, format: string) => (
      <PipeLayer
        data={data}
        options={{ format }}
        layerOptions={{ framesize: 2 }}
      />
    );
    const floats = new Float32Array([1, 2]).buffer;
    const { rerender } = renderWithPlot(plot, tree(floats, 'SF'));
    rerender(tree(new Int16Array([10, 20]).buffer, 'SI'));
    expect(frame(plot)).toEqual([10, 20]);
    // Unchanged data was already plotted, and is in the old format
    rerender(tree(new Int16Array([10, 20]).buffer, 'SI'));
    const push = vi.spyOn(Plot.prototype, 'push');
    rerender(<PipeLayer options={{ format: 'SF' }} />);
    expect(push).not.toHaveBeenCalled();
    expect(plot._Gx.lyr).toHaveLength(1);
  });

  it('switches renderers between traces and rasters', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(plot, <PipeLayer data={[1, 2]} />);
    rerender(<PipeLayer data={[3, 4]} options={{ type: 2000, subsize: 2 }} />);
    expect(plot._Gx.lyr).toHaveLength(1);
    expect(plot._Gx.lyr[0]).toHaveProperty('lps');
  });

  it('keeps receiving samples and header changes while hidden', () => {
    const plot = createPlot();
    const tree = (data: number[], xdelta: number, display: boolean) => (
      <PipeLayer
        data={data}
        options={{ xdelta }}
        layerOptions={{ framesize: 4, display }}
      />
    );
    const { rerender } = renderWithPlot(plot, tree([1, 2], 1, true));
    rerender(tree([3, 4], 2, false));
    rerender(tree([5], 2, true));
    expect(frame(plot)).toEqual([5, 2, 3, 4]);
    expect(plot._Gx.lyr[0].xdelta).toBe(2);
  });

  it('goes back to the default frame size when framesize is removed', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(
      plot,
      <PipeLayer layerOptions={{ framesize: 4 }} />,
    );
    rerender(<PipeLayer />);
    expect(plot._Gx.lyr[0].size).toBe(1024);
  });

  it('requires a subsize for rasters', () => {
    expect(() =>
      renderWithPlot(createPlot(), <PipeLayer options={{ type: 2000 }} />),
    ).toThrow(/subsize/);
  });
});
