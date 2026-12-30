import { render } from '@testing-library/react';
import { createRef, StrictMode, useLayoutEffect } from 'react';
import sigplot from 'sigplot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ArrayLayer,
  HrefLayer,
  PipeLayer,
  type PlotOptions,
  SigPlot,
  usePlot,
} from '../src';
import { Plot } from '../src/plot';
import { range } from './helpers';

let capturedPlot: Plot | null = null;
function PlotCapture() {
  capturedPlot = usePlot();
  return null;
}

const DEFAULTS = {
  all: true,
  expand: true,
  autol: 100,
  autohide_panbars: true,
};

describe('<SigPlot />', () => {
  afterEach(() => {
    capturedPlot = null;
    vi.restoreAllMocks();
  });

  it('renders a default-sized plot with default options', () => {
    const { container } = render(
      <SigPlot>
        <PlotCapture />
      </SigPlot>,
    );
    const div = container.firstElementChild as HTMLDivElement;
    expect(div.style.width).toBe('300px');
    expect(div.style.height).toBe('300px');
    expect(div.style.display).toBe('inline-block');
    expect(capturedPlot).toBeInstanceOf(Plot);
    expect(capturedPlot?._Gx).toMatchObject(DEFAULTS);
    expect(capturedPlot?._Gx.lyr).toHaveLength(0);
  });

  it('passes custom size and options to the plot', () => {
    const options = {
      all: false,
      expand: false,
      autol: 1,
      autohide_panbars: false,
    };
    const { container } = render(
      <SigPlot height={500} width={800} options={options}>
        <PlotCapture />
      </SigPlot>,
    );
    const div = container.firstElementChild as HTMLDivElement;
    expect(div.style.width).toBe('800px');
    expect(div.style.height).toBe('500px');
    expect(capturedPlot?._Gx).toMatchObject(options);
  });

  it('does not re-apply size or options after constructing the plot', () => {
    const checkresize = vi.spyOn(Plot.prototype, 'checkresize');
    const changeSettings = vi.spyOn(Plot.prototype, 'change_settings');
    new Plot(document.createElement('div'), DEFAULTS);
    const baseline = [
      checkresize.mock.calls.length,
      changeSettings.mock.calls.length,
    ];
    checkresize.mockClear();
    changeSettings.mockClear();

    render(<SigPlot />);
    expect([
      checkresize.mock.calls.length,
      changeSettings.mock.calls.length,
    ]).toEqual(baseline);
  });

  it('calls checkresize once per size change', () => {
    const { container, rerender } = render(
      <SigPlot height={500} width={800} />,
    );
    const div = container.firstElementChild as HTMLDivElement;
    const checkresize = vi.spyOn(Plot.prototype, 'checkresize');

    rerender(<SigPlot height={200} width={800} />);
    expect(div.style.height).toBe('200px');
    expect(checkresize).toHaveBeenCalledTimes(1);

    rerender(<SigPlot height={200} width={100} />);
    expect(div.style.width).toBe('100px');
    expect(checkresize).toHaveBeenCalledTimes(2);

    rerender(<SigPlot height={200} width={100} />);
    expect(checkresize).toHaveBeenCalledTimes(2);
  });

  it('resizes the canvas before the browser paints', () => {
    const checkresize = vi.spyOn(Plot.prototype, 'checkresize');
    let callsAtLayout = -1;
    // Layout effects run in tree order before paint; a passive resize would
    // not have happened yet when this sibling's layout effect runs
    function AfterSigPlot() {
      useLayoutEffect(() => {
        callsAtLayout = checkresize.mock.calls.length;
      });
      return null;
    }
    const tree = (height: number) => (
      <>
        <SigPlot height={height} />
        <AfterSigPlot />
      </>
    );
    const { rerender } = render(tree(300));
    checkresize.mockClear();
    rerender(tree(200));
    expect(callsAtLayout).toBe(1);
  });

  it('applies changed plot options', () => {
    const { rerender } = render(
      <SigPlot options={DEFAULTS}>
        <PlotCapture />
      </SigPlot>,
    );
    rerender(
      <SigPlot options={{ all: false, autol: 200 }}>
        <PlotCapture />
      </SigPlot>,
    );
    expect(capturedPlot?._Gx.all).toBe(false);
    expect(capturedPlot?._Gx.autol).toBe(200);
  });

  it('keeps the zoom when an unrelated option changes', () => {
    const ref = createRef<Plot>();
    const data = range(100, 1);
    const tree = (legend: boolean) => (
      <SigPlot ref={ref} options={{ xmin: 0, xmax: 99, ymin: 0, legend }}>
        <ArrayLayer data={data} />
      </SigPlot>
    );
    const { rerender } = render(tree(false));
    const plot = ref.current as Plot;
    plot.zoom({ x: 10, y: 80 }, { x: 40, y: 20 });
    const view = () => ({ ...(plot._Mx.stk as object[])[plot._Mx.level] });
    const zoomed = view();
    rerender(tree(true));
    expect(plot._Gx.legend).toBe(true);
    expect(view()).toEqual(zoomed);
  });

  it('renders child layers', () => {
    vi.spyOn(Plot.prototype, 'overlay_href').mockReturnValue('href-layer');
    const data = range(1001);
    render(
      <SigPlot>
        <PlotCapture />
        <ArrayLayer data={data} />
        <ArrayLayer data={[]} />
        <PipeLayer options={{ type: 2000, subsize: 1000 }} />
        <HrefLayer href="dat/penny.prm" />
      </SigPlot>,
    );
    const lyr = capturedPlot?._Gx.lyr ?? [];
    expect(lyr).toHaveLength(3);
    expect(lyr[0].ypoint).toEqual(new Float64Array(data));
    expect(lyr[1].ypoint).toBeNull();
    expect(lyr[2].hcb).toMatchObject({ type: 2000, subsize: 1000 });
    expect(Plot.prototype.overlay_href).toHaveBeenCalledWith(
      'dat/penny.prm',
      expect.any(Function),
      {},
    );
  });

  it('detaches plot listeners and canvases on unmount', () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { container, unmount } = render(<SigPlot />);
    const div = container.firstElementChild as HTMLDivElement;
    expect(div.querySelector('canvas')).not.toBeNull();
    const listeners = added.mock.calls.map(([type, fn]) => [type, fn]);
    expect(listeners.length).toBeGreaterThan(0);

    unmount();

    const removedListeners = removed.mock.calls.map(([type, fn]) => [type, fn]);
    for (const listener of listeners) {
      expect(removedListeners).toContainEqual(listener);
    }
    expect(div.childNodes).toHaveLength(0);
  });

  it('does not let sigplot mutate the options passed in', () => {
    // sigplot normalizes constructor options in place and fills in color
    // defaults on change_settings
    const options = { autol: 100 };
    const changed = { autol: 50, colors: { bg: '#000' } };
    const { rerender } = render(<SigPlot options={options} />);
    rerender(<SigPlot options={changed} />);
    expect(options).toEqual({ autol: 100 });
    expect(changed).toEqual({ autol: 50, colors: { bg: '#000' } });
  });

  it("releases sigplot's cached canvas context on unmount", () => {
    const mx = sigplot.mx as { _ctx?: CanvasRenderingContext2D };
    const { unmount } = render(<SigPlot />);
    expect(mx._ctx).toBeDefined();
    unmount();
    expect(mx._ctx).toBeUndefined();
  });

  it('works under StrictMode', () => {
    const plain = render(<SigPlot />);
    const canvases = plain.container.querySelectorAll('canvas').length;
    plain.unmount();

    const { container } = render(
      <StrictMode>
        <SigPlot>
          <PlotCapture />
          <ArrayLayer data={[1, 2, 3]} />
        </SigPlot>
      </StrictMode>,
    );
    expect(container.querySelectorAll('canvas')).toHaveLength(canvases);
    expect(capturedPlot?._Gx.lyr).toHaveLength(1);
  });

  it('exposes the Plot through ref', () => {
    const ref = createRef<Plot | null>();
    const { unmount } = render(<SigPlot ref={ref} />);
    expect(ref.current).toBeInstanceOf(Plot);
    unmount();
    expect(ref.current).toBeNull();
  });

  it('usePlot throws outside <SigPlot>', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ArrayLayer data={[1]} />)).toThrow(
      'usePlot must be used within a <SigPlot> component',
    );
  });
});

describe('options.all with more points than bufmax', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const points = 50_000;
  const cases = [
    {
      name: 'XY pairs',
      data: Array.from({ length: points }, (_, i) => [i, i]).flat(),
      layerOptions: { mode: 'XY' },
    },
    { name: 'real samples', data: range(points, 1), layerOptions: {} },
  ];

  /** The x-values that reach sigplot's trace drawing. */
  function drawnX(options: PlotOptions, layer: (typeof cases)[number]) {
    const ref = createRef<Plot>();
    render(
      <SigPlot ref={ref} options={options}>
        <ArrayLayer data={layer.data} layerOptions={layer.layerOptions} />
      </SigPlot>,
    );
    const xs = new Set<number>();
    const mx = sigplot.mx as { trace(...args: unknown[]): void };
    vi.spyOn(mx, 'trace').mockImplementation((...args) => {
      const [, , x, , count, start] = args as [
        unknown,
        unknown,
        Float64Array,
        unknown,
        number,
        number,
      ];
      for (const value of x.subarray(start, start + count)) xs.add(value);
    });
    (ref.current as unknown as { _refresh(): void })._refresh();
    return xs;
  }

  it.each(cases)('draws all $name when bufmax covers them', (layer) => {
    const xs = drawnX({ all: true, bufmax: points }, layer);
    expect(xs.size).toBe(points);
    expect(Math.max(...xs)).toBe(points - 1);
  });

  // sigplot 3.1.x reads at most bufmax samples per pass and, in XY mode,
  // always from the start, so the rest are never drawn. When this starts
  // passing, sigplot has fixed it: drop `.fails` and the README caveat.
  it.fails.each(cases)('draws all $name with the default bufmax', (layer) => {
    const xs = drawnX({ all: true }, layer);
    expect(Math.max(...xs)).toBe(points - 1);
  });
});
