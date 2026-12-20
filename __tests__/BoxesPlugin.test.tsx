import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxesPlugin, type BoxesPluginInstance } from '../src';
import { createPlot, emit, renderWithPlot } from './helpers';

const box = { x: 0, y: 1, w: 10, h: 0.5 };

function setup(ui = <BoxesPlugin />) {
  const plot = createPlot();
  const result = renderWithPlot(plot, ui);
  const plugin = () => plot._Gx.plugins[0]?.impl as BoxesPluginInstance;
  return { plot, plugin, ...result };
}

describe('<BoxesPlugin />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds the plugin with its options and zorder, and removes it on unmount', () => {
    const { plot, plugin, unmount } = setup(
      <BoxesPlugin options={{ enableSelect: true, lineWidth: 3 }} zorder={4} />,
    );
    expect(plot._Gx.plugins).toHaveLength(1);
    expect(plot._Gx.plugins[0].zorder).toBe(4);
    expect(plugin().options).toMatchObject({
      enableSelect: true,
      lineWidth: 3,
      enableMove: false,
    });
    unmount();
    expect(plot._Gx.plugins).toHaveLength(0);
  });

  it('exposes the plugin instance through ref', () => {
    const ref = createRef<BoxesPluginInstance | null>();
    const { plugin, unmount } = setup(<BoxesPlugin ref={ref} />);
    expect(ref.current).toBe(plugin());
    const id = ref.current?.addBox(box);
    expect(plugin().getBoxes()).toMatchObject([{ ...box, id }]);
    unmount();
    expect(ref.current).toBeNull();
  });

  it('applies option changes to the existing plugin and resets removed ones', () => {
    const { plot, plugin, rerender } = setup(
      <BoxesPlugin options={{ enableSelect: true, fill: true }} />,
    );
    const instance = plugin();
    instance.addBox(box);
    instance.getBoxes()[0].selected = true;

    rerender(<BoxesPlugin options={{ lineWidth: 2 }} />);

    expect(plot._Gx.plugins[0].impl).toBe(instance);
    expect(instance.getBoxes()).toHaveLength(1);
    expect(instance.options).toMatchObject({
      lineWidth: 2,
      fill: false,
      enableSelect: false,
    });
    expect(instance.getBoxes()[0].selected).toBeUndefined();
  });

  it('reports added and removed boxes as copies', () => {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    const { plugin } = setup(<BoxesPlugin onAdd={onAdd} onRemove={onRemove} />);
    const id = plugin().addBox(box);
    const live = plugin().getBoxes()[0];
    expect(onAdd).toHaveBeenCalledWith({ ...live });
    expect(onAdd.mock.calls[0][0]).not.toBe(live);

    plugin().removeBox(id);
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id }));
  });

  it('reports moves and selections from its own plugin only', () => {
    const onMove = vi.fn();
    const onSelect = vi.fn();
    const { plot, plugin } = setup(
      <BoxesPlugin onMove={onMove} onSelect={onSelect} />,
    );
    plugin().addBox(box);
    const live = plugin().getBoxes()[0];

    emit(plot, 'boxmove', { source: {}, box: live, action: 'mouseup' });
    emit(plot, 'boxselect', { source: {}, boxes: [live], action: 'mouseup' });
    expect(onMove).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();

    emit(plot, 'boxmove', { source: plugin(), box: live, action: 'mouseup' });
    emit(plot, 'boxselect', {
      source: plugin(),
      boxes: [live],
      action: 'mouseup',
    });

    expect(onMove).toHaveBeenCalledWith({ ...live });
    expect(onMove.mock.calls[0][0]).not.toBe(live);
    expect(onSelect).toHaveBeenCalledWith([{ ...live }]);
  });

  it('isolates additions and removals, including boxes created by a callback ref', () => {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    const sibling = vi.fn();
    const { plugin } = setup(
      <>
        <BoxesPlugin
          onAdd={onAdd}
          onRemove={onRemove}
          ref={(p) => {
            p?.addBox(box);
          }}
        />
        <BoxesPlugin onAdd={sibling} onRemove={sibling} />
      </>,
    );
    expect(onAdd).toHaveBeenCalledOnce();
    plugin().clearBoxes();
    expect(onRemove).toHaveBeenCalledOnce();
    expect(sibling).not.toHaveBeenCalled();
  });

  it('adds a box for ctrl-drag mtags when addOnMtag is set, ignoring clicks', () => {
    const { plot, plugin, rerender } = setup(<BoxesPlugin />);
    emit(plot, 'mtag', { ...box, xpos: 0, ypos: 0 });
    expect(plugin().getBoxes()).toHaveLength(0);

    rerender(<BoxesPlugin addOnMtag />);
    emit(plot, 'mtag', { x: 1, y: 2, xpos: 0, ypos: 0 });
    emit(plot, 'mtag', { ...box, xpos: 0, ypos: 0 });
    expect(plugin().getBoxes()).toMatchObject([box]);
  });

  it('does not duplicate listeners across re-renders', () => {
    const onAdd = vi.fn();
    const { plugin, rerender } = setup(<BoxesPlugin onAdd={onAdd} />);
    rerender(<BoxesPlugin onAdd={onAdd} />);
    rerender(<BoxesPlugin onAdd={(b) => onAdd(b)} />);
    plugin().addBox(box);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
