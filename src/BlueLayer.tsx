import type { ReactNode } from 'react';
import { LayerPluginsContext } from './layerPlugins.js';
import { layerSettings, needsNewLayer } from './layerSettings.js';
import type { BlueHeader, DataHeader, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf, propChanged } from './utils.js';

export interface BlueLayerProps {
  /** Bluefile header control block. A new header replaces the layer. */
  data: BlueHeader;
  /** Overrides applied to each new header and on subsequent changes. */
  options?: DataHeader;
  /** Layer settings (e.g. `{ layerType: '2D' }`). */
  layerOptions?: LayerOptions;
  /** `<LayerPlugin>` components to attach to this layer. */
  children?: ReactNode;
}

/**
 * Bluefile data, wrapping `sigplot.Plot.overlay_bluefile`.
 *
 *   <SigPlot>
 *     <BlueLayer data={hcb} />
 *   </SigPlot>
 */
export default function BlueLayer({
  data,
  options,
  layerOptions,
  children,
}: BlueLayerProps) {
  const { plugins } = useLayer<BlueLayerProps>(
    { data, options, layerOptions },
    {
      replaces: (p, prev) => {
        const layerType = p.layerOptions?.layerType;
        return (
          p.data !== prev.data ||
          layerType !== prev.layerOptions?.layerType ||
          needsNewLayer(prev.options, p.options) ||
          // Rows drawn as separate traces can only be rebuilt together.
          (layerType === '1D' &&
            p.data.class === 2 &&
            propChanged(prev.options, p.options))
        );
      },
      create: (plot, p) => {
        // Keep BlueHeader methods and the sample buffer, not another plot's UUID.
        const header: BlueHeader = Object.assign(
          Object.create(Object.getPrototypeOf(p.data)),
          p.data,
          copyOf(p.options),
        );
        delete header._uuid;
        return plot.overlay_bluefile(header, layerSettings(p.layerOptions));
      },
      update: (plot, id, p, prev) => {
        if (p.options && propChanged(prev.options, p.options)) {
          plot.headermod(id, copyOf(p.options));
        }
      },
    },
  );
  return (
    <LayerPluginsContext.Provider value={plugins}>
      {children}
    </LayerPluginsContext.Provider>
  );
}
