import type { DataHeader, LayerOptions, PlotData } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface PipeLayerProps {
  /** The next chunk of data to push; each new reference is pushed once. */
  data?: PlotData;
  /** Data header (e.g. `{ type: 2000, subsize: 1000 }`). */
  options?: DataHeader;
  /** Layer settings (e.g. `{ framesize: 1000, drawmode: 'scrolling' }`). */
  layerOptions?: LayerOptions;
}

function hasData(data: PlotData | undefined): data is PlotData {
  if (data == null) return false;
  return data instanceof ArrayBuffer ? data.byteLength > 0 : data.length > 0;
}

/**
 * Streaming 1-D plots or 2-D raster waterfalls, wrapping
 * `sigplot.Plot.overlay_pipe`.
 *
 *   <SigPlot>
 *     <PipeLayer options={options} data={data} />
 *   </SigPlot>
 */
export default function PipeLayer({
  data,
  options,
  layerOptions,
}: PipeLayerProps) {
  useLayer(
    { data, options, layerOptions },
    {
      create: (plot, p) => {
        const id = plot.overlay_pipe(copyOf(p.options), copyOf(p.layerOptions));
        if (hasData(p.data)) {
          plot.push(id, p.data);
        }
        return id;
      },
      update: (plot, [id], p, changed) => {
        if (changed('data') && hasData(p.data)) {
          // Send the header with every push, as 0.x did: sigplot autoscales
          // on header-bearing pushes, so omitting it freezes the Y axis
          plot.push(id, p.data, p.options);
        } else if (changed('options') && p.options) {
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
