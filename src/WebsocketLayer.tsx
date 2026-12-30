import type { ReactNode } from 'react';
import { LayerPluginsContext } from './layerPlugins.js';
import { streamSettings } from './layerSettings.js';
import type { DataHeader, LayerOptions } from './plot.js';
import { useLayer } from './useLayer.js';
import { copyOf } from './utils.js';

export interface WebsocketLayerProps {
  /** Websocket server URL. Changing it reconnects. */
  wsurl: string;
  /**
   * Data header overrides, read when the connection opens. The server can also
   * send header fields, such as `subsize`, as JSON text messages.
   */
  overrides?: DataHeader;
  /** Layer settings. The default 1-D frame length is 1024. */
  options?: LayerOptions;
  /** `<LayerPlugin>` components to attach to this layer. */
  children?: ReactNode;
}

function settings({
  overrides,
  layerOptions,
}: {
  overrides?: DataHeader;
  layerOptions?: LayerOptions;
}) {
  return streamSettings(overrides, layerOptions);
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
  children,
}: WebsocketLayerProps) {
  const { plugins } = useLayer(
    { wsurl, overrides, layerOptions: options },
    {
      replaces: (p, prev) => p.wsurl !== prev.wsurl,
      settings,
      create: (plot, p) => {
        const layerOptions = settings(p);
        const socket = new WebSocket(p.wsurl, 'plot-data');
        try {
          return plot.overlay_websocket(
            socket,
            copyOf(p.overrides),
            layerOptions,
          );
        } catch (error) {
          socket.close();
          throw error;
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
