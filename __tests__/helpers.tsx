import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import sigplot from 'sigplot';
import type { BlueHeader } from '../src';
import type { Plot } from '../src/plot';
import { SigPlotContext } from '../src/SigPlotContext';
import { loadRuntime } from '../src/useRuntime';

// Component fixtures exercise a synchronously available browser runtime.
const runtime = await loadRuntime();

export function createPlot(): Plot {
  return new runtime.Plot(document.createElement('div'), {});
}

/** Renders `ui` inside a context that provides `plot`. */
export function renderWithPlot(plot: Plot, ui: ReactNode) {
  const wrap = (node: ReactNode) => (
    <SigPlotContext.Provider value={plot}>{node}</SigPlotContext.Provider>
  );
  const result = render(wrap(ui));
  return {
    ...result,
    rerender: (node: ReactNode) => result.rerender(wrap(node)),
  };
}

export function range(length: number, scale = 10): number[] {
  return Array.from({ length }, (_, i) => i * scale);
}

const m = sigplot.m as {
  initialize(data: ArrayLike<number>, overrides?: object): BlueHeader;
};

export function blueHeader(
  data: ArrayLike<number>,
  overrides: object = {},
): BlueHeader {
  return m.initialize(data, overrides);
}

/** The axis limits of the unzoomed view. */
export function baseView(plot: Plot) {
  return (
    plot._Mx.stk as Record<'xmin' | 'xmax' | 'ymin' | 'ymax', number>[]
  )[0];
}

/** Samples in a 1-D stream's frame. */
export function frame(plot: Plot, index = 0): number[] {
  return Array.from(new Float64Array(plot._Gx.lyr[index].ybuf as ArrayBuffer));
}

/** Dispatches a sigplot-style event (a plain `Event` with extra fields). */
export function emit(plot: Plot, type: string, fields: object = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), fields);
  (
    plot as unknown as { _Mx: { wid_canvas: HTMLCanvasElement } }
  )._Mx.wid_canvas.dispatchEvent(event);
  return event;
}
