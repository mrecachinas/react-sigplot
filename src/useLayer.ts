import { useEffect, useRef } from 'react';
import type { LayerId, Plot } from './plot.js';
import { usePlot } from './SigPlotContext.js';

export interface LayerSpec<P> {
  /** Creates the layer(s). Runs on mount and when the plot or `recreateOn` changes. */
  create: (plot: Plot, props: P) => LayerId | LayerId[] | null | undefined;
  /** Applies changed props to the existing layer(s). */
  update?: (plot: Plot, layers: LayerId[], props: P, prev: P) => void;
  /** Prop whose change tears the layer down and creates a new one. */
  recreateOn?: keyof P;
}

/**
 * Shallow-copies options before handing them to sigplot, which mutates some
 * of its inputs (e.g. deleting `name`, setting `pipe`).
 */
export function copyOf<T extends object>(value: T | undefined): T | undefined {
  return value ? { ...value } : undefined;
}

function shallowEqual<P extends object>(a: P, b: P): boolean {
  for (const key in a) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/**
 * Manages the lifecycle of sigplot layer(s) owned by a component.
 *
 * Layers are identified by the UUIDs sigplot returns, so removing one layer
 * never invalidates another. `props` must always have the same keys.
 */
export function useLayer<P extends object>(
  props: P,
  { create, update, recreateOn }: LayerSpec<P>,
): void {
  const plot = usePlot();
  const layers = useRef<LayerId[]>([]);
  const applied = useRef(props);
  const recreateKey = recreateOn === undefined ? undefined : props[recreateOn];

  // biome-ignore lint/correctness/useExhaustiveDependencies: recreate only when the plot or `recreateOn` prop changes; other props are applied incrementally below
  useEffect(() => {
    const created = create(plot, props);
    const ids = created == null ? [] : ([] as LayerId[]).concat(created);
    layers.current = ids;
    applied.current = props;
    return () => {
      for (const id of ids) {
        plot.remove_layer(id);
      }
      layers.current = [];
    };
  }, [plot, recreateKey]);

  useEffect(() => {
    const prev = applied.current;
    if (prev === props || shallowEqual(prev, props)) return;
    applied.current = props;
    if (update && layers.current.length > 0) {
      update(plot, layers.current, props, prev);
    }
  });
}
