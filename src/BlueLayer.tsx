import type { BlueHeader, DataHeader, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface BlueLayerProps {
  /** Bluefile header control block. A new header replaces the layer. */
  data: BlueHeader;
  /** Data header overrides, applied when they change. */
  options?: DataHeader;
  /** Layer settings (e.g. `{ layerType: '2D' }`). */
  layerOptions?: LayerOptions;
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
}: BlueLayerProps) {
  useLayer(
    { data, options, layerOptions },
    {
      recreateOn: 'data',
      create: (plot, p) =>
        plot.overlay_bluefile(p.data, copyOf(p.layerOptions)),
      update: (plot, [id], p, changed) => {
        if (changed('options') && p.options) {
          plot.headermod(id, copyOf(p.options));
        }
        if (changed('layerOptions') && p.layerOptions) {
          plot.get_layer(id)?.change_settings(copyOf(p.layerOptions));
        }
      },
    },
  );
  return null;
}
