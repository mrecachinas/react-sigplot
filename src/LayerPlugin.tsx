import { useContext, useEffect } from 'react';
import { LayerPluginsContext } from './layerPlugins.js';
import type { PlotLayerPlugin } from './plot.js';

export interface LayerPluginProps {
  /**
   * The plugin to attach. Compared by reference: a new object replaces the
   * old one, so keep it in a constant or `useMemo`.
   */
  plugin: PlotLayerPlugin;
}

/**
 * Attaches a plugin to the layer it's nested in, rather than the whole plot.
 *
 *   const range = { xstart: 10, xend: 20, color: 'red' };
 *   const highlight: PlotLayerPlugin = {
 *     init: (layer) => layer.add_highlight?.(range),
 *     dispose: (layer) => layer.remove_highlight?.(range),
 *   };
 *
 *   <SigPlot>
 *     <ArrayLayer data={data}>
 *       <LayerPlugin plugin={highlight} />
 *     </ArrayLayer>
 *   </SigPlot>
 */
export default function LayerPlugin({ plugin }: LayerPluginProps) {
  const plugins = useContext(LayerPluginsContext);
  if (!plugins) {
    throw new Error('<LayerPlugin> must be nested in a layer component');
  }

  useEffect(() => {
    plugins.add(plugin);
    return () => plugins.remove(plugin);
  }, [plugins, plugin]);

  return null;
}
