import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebsocketLayer } from '../src';
import { createPlot, renderWithPlot } from './helpers';

class FakeWebSocket extends EventTarget {
  static instances: FakeWebSocket[] = [];
  binaryType = 'blob';
  close = vi.fn();
  constructor(
    public url: string,
    public protocol?: string,
  ) {
    super();
    FakeWebSocket.instances.push(this);
  }
}

const options = { framesize: 1000 };

describe('<WebsocketLayer />', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('handles a 1-D connection without an explicit frame size', () => {
    const plot = createPlot();
    const { unmount } = renderWithPlot(
      plot,
      <WebsocketLayer wsurl="ws://host/a" />,
    );
    const socket = FakeWebSocket.instances[0];
    socket.dispatchEvent(
      new MessageEvent('message', { data: new Float32Array([5, 6]).buffer }),
    );
    expect(
      Array.from(new Float64Array(plot._Gx.lyr[0].ybuf as ArrayBuffer, 0, 2)),
    ).toEqual([5, 6]);
    unmount();
    expect(socket.close).toHaveBeenCalledOnce();
  });

  it('accepts a raster whose row length is sent by the server', () => {
    const plot = createPlot();
    renderWithPlot(
      plot,
      <WebsocketLayer wsurl="ws://host/a" overrides={{ type: 2000 }} />,
    );
    const send = (data: unknown) =>
      FakeWebSocket.instances[0].dispatchEvent(
        new MessageEvent('message', { data }),
      );
    send(JSON.stringify({ subsize: 3 }));
    send(new Float32Array([1, 2, 3]).buffer);
    expect(plot._Gx.lyr[0].hcb.subsize).toBe(3);
    expect(plot._Gx.lyr[0].buf).toEqual(new Float32Array([1, 2, 3]));
  });

  it('rejects invalid settings before opening a socket and closes on setup failure', () => {
    const plot = createPlot();
    expect(() =>
      renderWithPlot(
        plot,
        <WebsocketLayer wsurl="ws://host/a" options={{ framesize: 0 }} />,
      ),
    ).toThrow(/framesize/);
    expect(FakeWebSocket.instances).toHaveLength(0);
    vi.spyOn(plot, 'overlay_websocket').mockImplementation(() => {
      throw new Error('overlay failed');
    });
    expect(() =>
      renderWithPlot(plot, <WebsocketLayer wsurl="ws://host/b" />),
    ).toThrow('overlay failed');
    expect(FakeWebSocket.instances[0].close).toHaveBeenCalledOnce();
  });

  it('connects on mount and disconnects on unmount', () => {
    const plot = createPlot();
    const { unmount } = renderWithPlot(
      plot,
      <WebsocketLayer wsurl="ws://host/a" options={options} />,
    );
    expect(FakeWebSocket.instances.map((ws) => ws.url)).toEqual([
      'ws://host/a',
    ]);
    expect(plot._Gx.lyr).toHaveLength(1);

    unmount();
    expect(FakeWebSocket.instances[0].close).toHaveBeenCalled();
    expect(plot._Gx.lyr).toHaveLength(0);
  });

  it('does not reconnect on re-render, even with inline overrides', () => {
    const plot = createPlot();
    const tree = () => (
      <WebsocketLayer
        wsurl="ws://host/a"
        overrides={{ type: 1000 }}
        options={options}
      />
    );
    const { rerender } = renderWithPlot(plot, tree());
    rerender(tree());
    rerender(tree());
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('reconnects when wsurl changes', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(
      plot,
      <WebsocketLayer wsurl="ws://host/a" options={options} />,
    );
    rerender(<WebsocketLayer wsurl="ws://host/b" options={options} />);
    expect(FakeWebSocket.instances.map((ws) => ws.url)).toEqual([
      'ws://host/a',
      'ws://host/b',
    ]);
    expect(FakeWebSocket.instances[0].close).toHaveBeenCalled();
    expect(plot._Gx.lyr).toHaveLength(1);
  });

  it('changes layer settings when options change', () => {
    const plot = createPlot();
    const { rerender } = renderWithPlot(
      plot,
      <WebsocketLayer
        wsurl="ws://host/a"
        options={{ ...options, drawmode: 'scrolling' }}
      />,
    );
    expect(plot._Gx.lyr[0].drawmode).toBe('scrolling');
    rerender(
      <WebsocketLayer
        wsurl="ws://host/a"
        options={{ drawmode: 'righttoleft' }}
      />,
    );
    expect(plot._Gx.lyr[0].drawmode).toBe('righttoleft');
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('does not mutate the caller’s overrides', () => {
    const plot = createPlot();
    const overrides = Object.freeze({ type: 1000 });
    renderWithPlot(
      plot,
      <WebsocketLayer
        wsurl="ws://host/a"
        overrides={overrides}
        options={options}
      />,
    );
    expect(overrides).toEqual({ type: 1000 });
  });
});
