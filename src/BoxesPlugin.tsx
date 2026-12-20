import {
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { usePlotListener } from './events.js';
import type { Box, BoxesPluginInstance, BoxesPluginOptions } from './plot.js';
import { usePlot } from './SigPlotContext.js';
import { useRuntime } from './useRuntime.js';
import { propChanged } from './utils.js';

export interface BoxesPluginProps {
  /** Plugin-wide defaults; changes apply to the existing boxes. */
  options?: BoxesPluginOptions;
  /**
   * Render order among plugins; higher draws on top. Changing it recreates
   * the plugin, which clears its boxes.
   */
  zorder?: number;
  /** Add a box when the user ctrl/⌘-drags a region. */
  addOnMtag?: boolean;
  /** Called with a copy of each box that's added. */
  onAdd?: (box: Box) => void;
  /** Called with a copy of each box that's removed. */
  onRemove?: (box: Box) => void;
  /** Called with a copy of a box after the user moves or resizes it. */
  onMove?: (box: Box) => void;
  /** Called with copies of the boxes under a click. */
  onSelect?: (boxes: Box[]) => void;
  /**
   * Receives the plugin instance, for `addBox`, `removeBox`, `clearBoxes`,
   * and `getBoxes`.
   */
  ref?: Ref<BoxesPluginInstance | null>;
}

const copy = (box: Box): Box => ({ ...box });

/**
 * Draws boxes on the parent plot with sigplot's boxes plugin.
 *
 *   const boxes = useRef<BoxesPluginInstance>(null);
 *
 *   <SigPlot>
 *     <BoxesPlugin ref={boxes} addOnMtag onAdd={(box) => console.log(box)} />
 *   </SigPlot>
 *
 *   boxes.current?.addBox({ x: 0, y: 1, w: 10, h: 0.5 });
 */
export default function BoxesPlugin({
  options,
  zorder,
  addOnMtag = false,
  onAdd,
  onRemove,
  onMove,
  onSelect,
  ref,
}: BoxesPluginProps) {
  const plot = usePlot();
  const runtime = useRuntime();
  const [plugin, setPlugin] = useState<BoxesPluginInstance | null>(null);
  const applied = useRef(options);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the plugin is created once per plot and zorder; option changes are applied by the effect below
  useEffect(() => {
    if (!runtime) return;
    const instance = new runtime.BoxesPluginClass(options);
    applied.current = options;
    plot.add_plugin(instance, zorder);
    setPlugin(instance);
    // No setPlugin(null): see SigPlot's cleanup
    return () => plot.remove_plugin(instance);
  }, [plot, zorder, runtime]);

  useEffect(() => {
    if (!runtime || !plugin || !propChanged(applied.current, options)) return;
    applied.current = options;
    // Start from the defaults so removed options reset, then apply the rest
    Object.assign(
      plugin.options,
      new runtime.BoxesPluginClass(options).options,
    );
    // Clears any selection when selecting is turned off, and redraws
    plugin.enableSelect(plugin.options.enableSelect);
  }, [plugin, options, runtime]);

  const events = plugin ? plot : null;
  // Unlike move/select, sigplot's add/remove events have no source. Record
  // ownership on add, since the box is already gone when remove fires.
  const owned = useRef(new WeakSet<Box>());
  usePlotListener(events, 'boxadd', (e) => {
    if (!plugin?.getBoxes().includes(e.box)) return;
    owned.current.add(e.box);
    onAdd?.(copy(e.box));
  });
  usePlotListener(events, 'boxremove', (e) => {
    if (owned.current.delete(e.box)) onRemove?.(copy(e.box));
  });
  usePlotListener(
    events,
    'boxmove',
    onMove && ((e) => e.source === plugin && onMove(copy(e.box))),
  );
  usePlotListener(
    events,
    'boxselect',
    onSelect && ((e) => e.source === plugin && onSelect(e.boxes.map(copy))),
  );
  usePlotListener(
    events,
    'mtag',
    addOnMtag
      ? (e) => {
          // Plain clicks also emit mtag, without a size
          if (plugin && e.w && e.h) {
            plugin.addBox({ x: e.x, y: e.y, w: e.w, h: e.h });
          }
        }
      : null,
  );

  useImperativeHandle<BoxesPluginInstance | null, BoxesPluginInstance | null>(
    ref,
    () => plugin,
    [plugin],
  );

  return null;
}
