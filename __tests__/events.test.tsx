import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type MtagEvent, SigPlot, usePlot, usePlotEvent } from '../src';
import type { Plot } from '../src/plot';
import { createPlot, emit, renderWithPlot } from './helpers';

describe('usePlotEvent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls the handler for matching events only', () => {
    const plot = createPlot();
    const handler = vi.fn();
    function Listener() {
      usePlotEvent('zoom', handler);
      return null;
    }
    renderWithPlot(plot, <Listener />);
    emit(plot, 'unzoom');
    const event = emit(plot, 'zoom', { level: 1 });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(event);
  });

  it('uses the latest handler without re-subscribing', () => {
    const plot = createPlot();
    const add = vi.spyOn(plot, 'addListener');
    const first = vi.fn();
    const second = vi.fn();
    function Listener({ handler }: { handler: () => void }) {
      usePlotEvent('zoom', () => handler());
      return null;
    }
    const { rerender } = renderWithPlot(plot, <Listener handler={first} />);
    rerender(<Listener handler={second} />);
    emit(plot, 'zoom');
    expect(add).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes when the handler is removed or the component unmounts', () => {
    const plot = createPlot();
    const handler = vi.fn();
    let setEnabled: (enabled: boolean) => void = () => {};
    function Listener() {
      const [enabled, set] = useState(true);
      setEnabled = set;
      usePlotEvent('zoom', enabled ? handler : null);
      return null;
    }
    const { unmount } = renderWithPlot(plot, <Listener />);
    act(() => setEnabled(false));
    emit(plot, 'zoom');
    act(() => setEnabled(true));
    emit(plot, 'zoom');
    unmount();
    emit(plot, 'zoom');
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('<SigPlot onMtag>', () => {
  it('receives mtag events from the plot', () => {
    let plot: Plot | null = null;
    function Capture() {
      plot = usePlot();
      return null;
    }
    const onMtag = vi.fn((event: MtagEvent) => event.preventDefault());
    render(
      <SigPlot onMtag={onMtag}>
        <Capture />
      </SigPlot>,
    );
    const event = emit(plot as unknown as Plot, 'mtag', {
      x: 1,
      y: 2,
      xpos: 10,
      ypos: 20,
      w: 3,
      h: 4,
    });
    expect(onMtag).toHaveBeenCalledWith(event);
    expect(onMtag.mock.calls[0][0]).toMatchObject({ x: 1, y: 2, w: 3, h: 4 });
    expect(event.defaultPrevented).toBe(true);
  });
});
