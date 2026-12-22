import { streamSettings } from './layerSettings.js';
import type { DataHeader, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface WebsocketLayerProps {
  /** Websocket server URL. Changing it reconnects. */
  wsurl: string;
  /** Data header overrides, read when the connection opens. */
  overrides?: DataHeader;
  /** Layer settings. The default 1-D frame length is 1024. */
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
    { wsurl, overrides, layerOptions: options },
    {
      replaces: (p, prev) => p.wsurl !== prev.wsurl,
      create: (plot, p) => {
        const settings = streamSettings(p.overrides, p.layerOptions);
        const socket = new WebSocket(p.wsurl, 'plot-data');
        try {
          return plot.overlay_websocket(socket, copyOf(p.overrides), settings);
        } catch (error) {
          socket.close();
          throw error;
        }
      },
    },
  );
  return null;
}
