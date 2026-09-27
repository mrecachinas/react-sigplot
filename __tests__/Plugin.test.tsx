import { afterEach, describe, expect, it, vi } from 'vitest';
import { Plugin } from '../src';
import { Plot } from '../src/plot';
import { createPlot, renderWithPlot } from './helpers';

function mockPlugin() {
  return { init: vi.fn(), dispose: vi.fn(), refresh: vi.fn() };
}

describe('<Plugin />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds the plugin with its zorder', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    renderWithPlot(plot, <Plugin plugin={plugin} zorder={5} />);
    expect(plugin.init.mock.calls[0][0]).toBe(plot);
    expect(plot._Gx.plugins).toHaveLength(1);
    expect(plot._Gx.plugins[0]).toMatchObject({ impl: plugin, zorder: 5 });
  });

  it('defaults zorder to sigplot’s default (topmost)', () => {
    const plot = createPlot();
    renderWithPlot(plot, <Plugin plugin={mockPlugin()} />);
    expect(plot._Gx.plugins[0].zorder).toBe(Number.MAX_VALUE);
  });

  it('is not re-added on re-render with the same props', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const add = vi.spyOn(Plot.prototype, 'add_plugin');
    const { rerender } = renderWithPlot(
      plot,
      <Plugin plugin={plugin} zorder={5} />,
    );
    rerender(<Plugin plugin={plugin} zorder={5} />);
    expect(add).toHaveBeenCalledTimes(1);
    expect(plugin.dispose).not.toHaveBeenCalled();
  });

  it('re-adds the plugin when zorder changes', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const { rerender } = renderWithPlot(
      plot,
      <Plugin plugin={plugin} zorder={5} />,
    );
    rerender(<Plugin plugin={plugin} zorder={2} />);
    expect(plot._Gx.plugins).toHaveLength(1);
    expect(plot._Gx.plugins[0].zorder).toBe(2);
  });

  it('removes the plugin on unmount', () => {
    const plot = createPlot();
    const plugin = mockPlugin();
    const { unmount } = renderWithPlot(plot, <Plugin plugin={plugin} />);
    unmount();
    expect(plugin.dispose).toHaveBeenCalledTimes(1);
    expect(plot._Gx.plugins).toHaveLength(0);
  });
});
