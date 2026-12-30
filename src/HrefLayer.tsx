import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { LayerPlugins, LayerPluginsContext } from './layerPlugins.js';
import { layerSettings, updateSettings } from './layerSettings.js';
import type { HrefOnload, LayerId, LayerOptions } from './plot.js';
import { usePlot } from './SigPlotContext.js';
import { propChanged } from './utils.js';

export interface HrefLayerProps {
  /** URL of a BLUEFILE or MATFILE. Changing it replaces the layer. */
  href: string;
  /** Called with the file header and layer ID once the file loads. */
  onload?: HrefOnload | null;
  /** Layer settings. */
  options?: LayerOptions;
  /** `<LayerPlugin>` components to attach to this layer. */
  children?: ReactNode;
}

/**
 * Remote file data, wrapping `sigplot.Plot.overlay_href`.
 *
 *   <SigPlot>
 *     <HrefLayer href="/path/to/file.tmp" />
 *   </SigPlot>
 */
export default function HrefLayer({
  href,
  onload = null,
  options,
  children,
}: HrefLayerProps) {
  const plot = usePlot();
  const [plugins] = useState(() => new LayerPlugins());
  const latest = useRef({ options, onload });
  const request = useRef<{ ids: LayerId[]; settings: LayerOptions } | null>(
    null,
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: prop updates must not restart the request
  useLayoutEffect(() => {
    let active = true;
    latest.current = { options, onload };
    const loaded: HrefOnload = (header, id) => {
      if (!active || !id) return;
      plugins.attach(plot, plot.get_traces(id));
      latest.current.onload?.(header, id);
    };
    const settings = layerSettings(options) ?? {};
    const created = plot.overlay_href(href, loaded, settings);
    const ids = created == null ? [] : [created].flat();
    request.current = { ids, settings };
    return () => {
      active = false;
      plugins.detach();
      for (const id of ids) plot.remove_layer(id);
      request.current = null;
    };
  }, [plot, href]);

  useLayoutEffect(() => {
    const previous = latest.current.options;
    latest.current = { options, onload };
    if (!request.current || !propChanged(previous, options)) return;
    // sigplot reads this private copy only when the request completes.
    // Keep creation-only settings (including name) current as well.
    const { ids, settings } = request.current;
    for (const key of Object.keys(settings)) delete settings[key];
    Object.assign(settings, layerSettings(options));
    for (const id of ids) {
      updateSettings(plot, id, layerSettings(previous), layerSettings(options));
    }
  }, [plot, options, onload]);
  return (
    <LayerPluginsContext.Provider value={plugins}>
      {children}
    </LayerPluginsContext.Provider>
  );
}
