import { streamSettings } from './layerSettings.js';
import type { DataHeader, LayerOptions, PlotData } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface PipeLayerProps {
  /** Next chunk. Raw buffers use the header's format (default: Float32). */
  data?: PlotData;
  /** Data header (e.g. `{ type: 2000, subsize: 1000 }`). */
  options?: DataHeader;
  /** Layer settings. The default 1-D frame length is 1024. */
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
        const id = plot.overlay_pipe(
          copyOf(p.options),
          streamSettings(p.options, p.layerOptions),
        );
        try {
          if (hasData(p.data)) plot.push(id, p.data);
        } catch (error) {
          plot.remove_layer(id);
          throw error;
        }
        return id;
      },
      update: (plot, [id], p, changed) => {
        if (changed('data') && hasData(p.data)) {
          // Send the header with every push, as 0.x did: sigplot autoscales
          // on header-bearing pushes, so omitting it freezes the Y axis
          plot.push(id, p.data, copyOf(p.options) ?? {});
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
