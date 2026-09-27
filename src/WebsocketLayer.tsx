import type { DataHeader, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';

export interface WebsocketLayerProps {
  /** Websocket server URL. Changing it reconnects. */
  wsurl: string;
  /** Data header overrides, read when the connection opens. */
  overrides?: DataHeader;
  /** Layer settings. */
  options?: LayerOptions;
}

/**
 * Streaming data from a websocket, wrapping
 * `sigplot.Plot.overlay_websocket`.
 *
 *   <SigPlot>
 *     <WebsocketLayer wsurl="ws://localhost:8080" />
 *   </SigPlot>
 */
export default function WebsocketLayer({
  wsurl,
  overrides,
  options,
}: WebsocketLayerProps) {
  useLayer(
    { wsurl, overrides, options },
    {
      recreateOn: 'wsurl',
      // sigplot mutates `overrides`, so hand it a copy
      create: (plot, p) =>
        plot.overlay_websocket(p.wsurl, { ...p.overrides }, p.options),
      update: (plot, [id], p, prev) => {
        if (p.options !== prev.options && p.options) {
          plot.get_layer(id)?.change_settings(p.options);
        }
      },
    },
  );
  return null;
}
