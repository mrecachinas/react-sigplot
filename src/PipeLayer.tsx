import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useState,
} from 'react';
import { LayerPluginsContext } from './layerPlugins.js';
import { needsNewLayer, streamSettings } from './layerSettings.js';
import type { DataHeader, LayerOptions, PlotData } from './plot.js';
import { usePlot } from './SigPlotContext.js';
import { useLayer } from './useLayer.js';
import { copyOf, propChanged } from './utils.js';

/** Imperative access to a `<PipeLayer>`, through its `ref`. */
export interface PipeLayerHandle {
  /** Plots a chunk right away, without waiting for React to render. */
  push(data: PlotData): void;
}

export interface PipeLayerProps {
  /**
   * Next chunk. Raw buffers use the header's format (default: Float32).
   *
   * React may skip values that are set in quick succession, and a skipped
   * chunk is never plotted. When every sample matters, or chunks can arrive
   * faster than React renders, call `push` on the `ref` instead.
   */
  data?: PlotData;
  /** Data header (e.g. `{ type: 2000, subsize: 1000 }`). */
  options?: DataHeader;
  /** Layer settings. The default 1-D frame length is 1024. */
  layerOptions?: LayerOptions;
  /** Receives a handle for pushing data, or `null` until the plot is ready. */
  ref?: Ref<PipeLayerHandle | null>;
  /** `<LayerPlugin>` components to attach to this layer. */
  children?: ReactNode;
}

type LayerProps = Omit<PipeLayerProps, 'ref' | 'children'>;

function hasData(data: PlotData | undefined): data is PlotData {
  if (data == null) return false;
  return data instanceof ArrayBuffer ? data.byteLength > 0 : data.length > 0;
}

function settings({ options, layerOptions }: LayerProps) {
  if (options?.type === 2000 && options.subsize === undefined) {
    throw new RangeError('A raster stream requires a subsize');
  }
  return streamSettings(options, layerOptions);
}

/**
 * Streaming 1-D plots or 2-D raster waterfalls, wrapping
 * `sigplot.Plot.overlay_pipe`.
 *
 *   const pipe = useRef<PipeLayerHandle>(null);
 *
 *   <SigPlot>
 *     <PipeLayer ref={pipe} options={options} />
 *   </SigPlot>
 *
 *   socket.onmessage = (event) => pipe.current?.push(event.data);
 */
export default function PipeLayer({
  data,
  options,
  layerOptions,
  ref,
  children,
}: PipeLayerProps) {
  const plot = usePlot();
  const { layer, plugins } = useLayer<LayerProps>(
    { data, options, layerOptions },
    {
      settings,
      replaces: (p, prev) =>
        p.layerOptions?.layerType !== prev.layerOptions?.layerType ||
        needsNewLayer(prev.options, p.options),
      create: (plot, p, prev) => {
        const id = plot.overlay_pipe(copyOf(p.options), settings(p));
        try {
          // The layer being replaced has already plotted unchanged data.
          if (p.data !== prev?.data && hasData(p.data)) plot.push(id, p.data);
        } catch (error) {
          plot.remove_layer(id);
          throw error;
        }
        return id;
      },
      update: (plot, id, p, prev) => {
        if (p.data !== prev.data && hasData(p.data)) {
          // Send the header with every push, as 0.x did: sigplot autoscales
          // on header-bearing pushes, so omitting it freezes the Y axis
          plot.push(id, p.data, copyOf(p.options) ?? {});
        } else if (p.options && propChanged(prev.options, p.options)) {
          plot.headermod(id, copyOf(p.options));
        }
      },
    },
  );

  // Set once the layer exists, so a non-null ref never drops a chunk
  const [handle, setHandle] = useState<PipeLayerHandle | null>(null);
  useEffect(() => {
    setHandle({
      push(chunk) {
        const { id, props } = layer.current;
        if (id == null || !hasData(chunk)) return;
        plot.push(id, chunk, copyOf(props.options) ?? {});
      },
    });
  }, [plot, layer]);
  useImperativeHandle<PipeLayerHandle | null, PipeLayerHandle | null>(
    ref,
    () => handle,
    [handle],
  );

  return (
    <LayerPluginsContext.Provider value={plugins}>
      {children}
    </LayerPluginsContext.Provider>
  );
}
