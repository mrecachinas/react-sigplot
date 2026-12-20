import { useEffect, useRef } from 'react';
import { updateSettings } from './layerSettings.js';
import type { LayerId, LayerOptions, Plot } from './plot.js';
import { usePlot } from './SigPlotContext.js';

export interface LayerSpec<P> {
  create: (plot: Plot, props: P) => LayerId;
  update?: (plot: Plot, id: LayerId, props: P, previous: P) => void;
  /** A change in identity tears down and recreates the layer. */
  recreateKey?: unknown;
}

/** Manages a synchronous overlay and applies settings before new samples. */
export function useLayer<P extends { layerOptions?: LayerOptions }>(
  props: P,
  { create, update, recreateKey }: LayerSpec<P>,
): void {
  const plot = usePlot();
  const layer = useRef<LayerId | null>(null);
  const applied = useRef(props);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only the plot and recreateKey replace the layer
  useEffect(() => {
    const id = create(plot, props);
    layer.current = id;
    applied.current = props;
    return () => {
      if (id != null) plot.remove_layer(id);
      layer.current = null;
    };
  }, [plot, recreateKey]);

  useEffect(() => {
    const prev = applied.current;
    const id = layer.current;
    if (prev === props || id == null) return;
    updateSettings(plot, id, prev.layerOptions, props.layerOptions);
    update?.(plot, id, props, prev);
    applied.current = props;
  });
}
