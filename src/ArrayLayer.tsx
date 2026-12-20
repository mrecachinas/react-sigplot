import { layerSettings } from './layerSettings.js';
import type { DataHeader, LayerOptions, PlotData } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf, propChanged } from './utils.js';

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
  const raster =
    options?.type === 2000 ||
    (options?.subsize ?? 1) > 1 ||
    (Array.isArray(data) && Array.isArray(data[0]));
  // reload cannot change the renderer or rebuild a group of row traces.
  const multiTrace = raster && layerOptions?.layerType === '1D';
  useLayer(
    { data, options, layerOptions },
    {
      recreateKey: multiTrace ? data : `${raster}:${layerOptions?.layerType}`,
      create: (plot, p) =>
        plot.overlay_array(
          p.data,
          copyOf(p.options),
          layerSettings(p.layerOptions),
        ),
      update: (plot, id, p, prev) => {
        const header = propChanged(prev.options, p.options)
          ? p.options
          : undefined;
        const reshape = header && header.subsize !== prev.options?.subsize;
        if (p.data !== prev.data || reshape) {
          // Unlike initialize, reload infers row width even with an explicit
          // subsize. Flatten only when the caller is regrouping those rows.
          const rows = p.data;
          const width = p.options?.subsize;
          const regroup =
            width &&
            Array.isArray(rows) &&
            Array.isArray(rows[0]) &&
            width !== rows[0].length;
          plot.reload(id, regroup ? rows.flat() : (rows ?? []), copyOf(header));
        } else if (header) {
          plot.headermod(id, copyOf(header));
        }
      },
    },
  );
  return null;
}
