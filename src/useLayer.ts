import { type RefObject, useEffect, useRef, useState } from 'react';
import { LayerPlugins } from './layerPlugins.js';
import { layerSettings, updateSettings } from './layerSettings.js';
import type { LayerId, LayerOptions, Plot } from './plot.js';
import { usePlot } from './SigPlotContext.js';

export interface LayerSpec<P> {
  /** `previous` is set when the new layer replaces an existing one. */
  create: (plot: Plot, props: P, previous?: P) => LayerId | undefined;
  update?: (plot: Plot, id: LayerId, props: P, previous: P) => void;
  /** Whether a change takes a new layer rather than an update. */
  replaces?: (props: P, previous: P) => boolean;
  /** Layer options with the component's defaults filled in. */
  settings?: (props: P) => LayerOptions | undefined;
}

export interface LayerState<P> {
  id: LayerId | undefined;
  /** The props last applied to the layer. */
  props: P;
}

/** Manages a synchronous overlay and applies settings before new samples. */
export function useLayer<P extends { layerOptions?: LayerOptions }>(
  props: P,
  {
    create,
    update,
    replaces,
    settings = (p) => layerSettings(p.layerOptions),
  }: LayerSpec<P>,
): { layer: RefObject<LayerState<P>>; plugins: LayerPlugins } {
  const plot = usePlot();
  const layer = useRef<LayerState<P>>({ id: undefined, props });
  const [plugins] = useState(() => new LayerPlugins());

  const created = (id: LayerId | undefined) => {
    layer.current = { id, props };
    if (id != null) plugins.attach(plot, plot.get_traces(id));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the layer lives as long as the plot; the effect below applies changes
  useEffect(() => {
    created(create(plot, props));
    return () => {
      const { id } = layer.current;
      plugins.detach();
      if (id != null) plot.remove_layer(id);
      layer.current.id = undefined;
    };
  }, [plot]);

  useEffect(() => {
    const { id, props: prev } = layer.current;
    if (prev === props) return;
    if (id == null) {
      created(create(plot, props));
    } else if (replaces?.(props, prev)) {
      plugins.detach();
      created(plot.replace_layer(id, () => create(plot, props, prev)));
    } else {
      if (prev.layerOptions !== props.layerOptions) {
        updateSettings(plot, id, settings(prev), settings(props));
      }
      update?.(plot, id, props, prev);
    }
    layer.current.props = props;
  });

  return { layer, plugins };
}
