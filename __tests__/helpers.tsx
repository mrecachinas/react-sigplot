import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import sigplot from 'sigplot';
import type { BlueHeader } from '../src';
import { Plot } from '../src/plot';
import { SigPlotContext } from '../src/SigPlotContext';

export function createPlot(): Plot {
  return new Plot(document.createElement('div'), {});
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

export function blueHeader(data: ArrayLike<number>): BlueHeader {
  return m.initialize(data, {});
}
