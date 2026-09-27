import type { DataHeader, LayerOptions, PlotData } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface ArrayLayerProps {
  /** 1-D data, or an array of rows for a 2-D raster. */
  data?: PlotData | ReadonlyArray<ReadonlyArray<number>>;
  /** Data header overrides (e.g. `{ type: 2000, subsize: 100 }`). */
  options?: DataHeader;
  /** Layer settings (e.g. `{ framesize: 1000 }`). */
  layerOptions?: LayerOptions;
}

/**
 * Static 1-D or 2-D data, wrapping `sigplot.Plot.overlay_array`.
 *
 *   <SigPlot>
 *     <ArrayLayer data={[1, 2, 3]} />
 *   </SigPlot>
 */
export default function ArrayLayer({
  data,
  options,
  layerOptions,
}: ArrayLayerProps) {
  useLayer(
    { data, options, layerOptions },
    {
      create: (plot, p) =>
        plot.overlay_array(p.data, p.options, copyOf(p.layerOptions)),
      update: (plot, [id], p, changed) => {
        const header = changed('options') ? p.options : undefined;
        if (changed('data')) {
          // reload applies the header itself; only pass it when it changed
          plot.reload(id, p.data ?? [], header);
        } else if (header) {
          plot.headermod(id, copyOf(header));
        }
        if (changed('layerOptions') && p.layerOptions) {
          plot.get_layer(id)?.change_settings(copyOf(p.layerOptions));
        }
      },
    },
  );
  return null;
}
