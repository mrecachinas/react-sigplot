import { useEffect } from 'react';
import type { PlotPlugin } from './plot.js';
import { usePlot } from './SigPlotContext.js';

export interface PluginProps {
  /** A sigplot plugin instance (e.g. `new sigplot.plugins.BoxesPlugin()`). */
  plugin: PlotPlugin;
  /** Render order among plugins; higher draws on top. Must be > 0. */
  zorder?: number;
}

/**
 * Adds a sigplot plugin to the parent plot and removes it on unmount.
 *
 *   <SigPlot>
 *     <Plugin plugin={boxes} />
 *   </SigPlot>
 */
export default function Plugin({ plugin, zorder }: PluginProps) {
  const plot = usePlot();

  useEffect(() => {
    plot.add_plugin(plugin, zorder);
    return () => {
      plot.remove_plugin(plugin);
    };
  }, [plot, plugin, zorder]);

  return null;
}
