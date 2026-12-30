import type { ReactNode } from 'react';
import { LayerPluginsContext } from './layerPlugins.js';
import { isRaster, layerSettings, needsNewLayer } from './layerSettings.js';
import type { DataHeader, LayerOptions, PlotData, RasterRows } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf, propChanged } from './utils.js';

export interface ArrayLayerProps {
  /** 1-D data, or an array of rows for a 2-D raster. */
  data?: PlotData | RasterRows;
  /** Data header overrides (e.g. `{ type: 2000, subsize: 100 }`). */
  options?: DataHeader;
  /** Layer settings (e.g. `{ framesize: 1000 }`). */
  layerOptions?: LayerOptions;
  /** `<LayerPlugin>` components to attach to this layer. */
  children?: ReactNode;
}

type Data = ArrayLayerProps['data'];

function rowsOf(data: Data): RasterRows | undefined {
  if (!Array.isArray(data)) return undefined;
  return Array.isArray(data[0]) || ArrayBuffer.isView(data[0])
    ? data
    : undefined;
}

function drawsRaster({ data, options }: ArrayLayerProps) {
  return isRaster(options) || rowsOf(data) !== undefined;
}

/** `reload` works out the width of plain rows, but not of typed-array rows. */
function typedRowWidth(data: Data) {
  const row = rowsOf(data)?.[0];
  return ArrayBuffer.isView(row) ? row.length : undefined;
}

function replaces(props: ArrayLayerProps, previous: ArrayLayerProps) {
  const { data, options, layerOptions } = props;
  const raster = drawsRaster(props);
  if (
    raster !== drawsRaster(previous) ||
    layerOptions?.layerType !== previous.layerOptions?.layerType ||
    needsNewLayer(previous.options, options)
  ) {
    return true;
  }
  const newData = data !== previous.data;
  // Rows drawn as separate traces can only be rebuilt together.
  if (raster && layerOptions?.layerType === '1D') {
    return newData || propChanged(previous.options, options);
  }
  // reload drops a custom frame size.
  return (
    newData &&
    (raster
      ? typedRowWidth(data) !== typedRowWidth(previous.data)
      : layerOptions?.framesize !== undefined)
  );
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
  children,
}: ArrayLayerProps) {
  const { plugins } = useLayer<ArrayLayerProps>(
    { data, options, layerOptions },
    {
      replaces,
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
  return (
    <LayerPluginsContext.Provider value={plugins}>
      {children}
    </LayerPluginsContext.Provider>
  );
}
