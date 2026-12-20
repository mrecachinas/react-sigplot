import { render } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrayLayer, PipeLayer, SigPlot } from '../src';
import { Plot } from '../src/plot';
import { createPlot, range, renderWithPlot } from './helpers';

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
});
