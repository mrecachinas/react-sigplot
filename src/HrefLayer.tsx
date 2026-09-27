import type { HrefOnload, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface HrefLayerProps {
  /** URL of a BLUEFILE or MATFILE. Changing it replaces the layer. */
  href: string;
  /** Called with the file header and layer ID once the file loads. */
  onload?: HrefOnload | null;
  /** Layer settings. */
  options?: LayerOptions;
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
}: HrefLayerProps) {
  useLayer(
    { href, onload, options },
    {
      recreateOn: 'href',
      create: (plot, p) =>
        plot.overlay_href(p.href, p.onload, copyOf(p.options)),
      update: (plot, ids, p, changed) => {
        if (changed('options') && p.options) {
          for (const id of ids) {
            plot.get_layer(id)?.change_settings(copyOf(p.options));
          }
        }
      },
    },
  );
  return null;
}
