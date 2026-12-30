import { createContext } from 'react';
import type { Plot, PlotLayer, PlotLayerPlugin } from './plot.js';

/** Keeps the plugins nested in a layer component attached to its traces. */
export class LayerPlugins {
  private plugins = new Set<PlotLayerPlugin>();
  private attached: { layer: PlotLayer; plot: Plot }[] = [];

  add(plugin: PlotLayerPlugin) {
    this.plugins.add(plugin);
    for (const { layer, plot } of this.attached) plugin.init(layer, plot);
  }

  remove(plugin: PlotLayerPlugin) {
    this.plugins.delete(plugin);
    for (const { layer, plot } of this.attached) plugin.dispose?.(layer, plot);
  }

  /** Call once sigplot has created a layer. One layer can have many traces. */
  attach(plot: Plot, layers: PlotLayer[]) {
    for (const layer of layers) {
      this.attached.push({ layer, plot });
      for (const plugin of this.plugins) plugin.init(layer, plot);
    }
  }

  /** Call before removing or replacing the layer. */
  detach() {
    const attached = this.attached;
    this.attached = [];
    for (const { layer, plot } of attached) {
      for (const plugin of this.plugins) plugin.dispose?.(layer, plot);
    }
  }
}

export const LayerPluginsContext = createContext<LayerPlugins | null>(null);
