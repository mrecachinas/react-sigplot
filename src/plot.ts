// sigplot is CommonJS (`module.exports = sigplot`), so Node's ESM loader can't
// see named exports. Import the default export and read `Plot` off it.
import sigplot from 'sigplot';

/** Opaque layer identifier (a UUID) returned by the `overlay_*` methods. */
export type LayerId = string;

/** Plot-level settings, e.g. `{ autol: 100, all: true }`. */
export type PlotOptions = Record<string, unknown>;

/** Data header fields, e.g. `{ type: 2000, subsize: 1000 }`. */
export type DataHeader = Record<string, unknown>;

/** Layer settings, e.g. `{ framesize: 1000, drawmode: 'scrolling' }`. */
export type LayerOptions = Record<string, unknown>;

/** 1-D numeric data: plain arrays, typed arrays, or a raw ArrayBuffer. */
export type PlotData = ArrayLike<number> | ArrayBuffer;

/** A Bluefile header control block (e.g. from `sigplot.m.initialize`). */
export type BlueHeader = Record<string, unknown>;

export type HrefOnload = (hcb: BlueHeader, layer: LayerId | undefined) => void;

export interface PlotLayer {
  change_settings(settings: LayerOptions): void;
  [key: string]: unknown;
}

export interface PlotPlugin {
  init(plot: Plot, canvas: HTMLCanvasElement): void;
  dispose?(): void;
  refresh?(canvas: HTMLCanvasElement): void;
}

/** The subset of the sigplot `Plot` API used by react-sigplot. */
export interface Plot {
  change_settings(settings: PlotOptions): void;
  checkresize(): void;
  refresh(): void;
  enable_listeners(): void;
  disable_listeners(): void;
  overlay_array(
    data: PlotData | ReadonlyArray<ReadonlyArray<number>> | null | undefined,
    overrides?: DataHeader,
    layerOptions?: LayerOptions,
  ): LayerId;
  overlay_pipe(overrides?: DataHeader, layerOptions?: LayerOptions): LayerId;
  overlay_bluefile(hcb: BlueHeader, layerOptions?: LayerOptions): LayerId;
  overlay_href(
    href: string,
    onload?: HrefOnload | null,
    layerOptions?: LayerOptions,
    overrides?: DataHeader,
  ): LayerId | LayerId[] | null;
  overlay_websocket(
    wsurl: string | WebSocket,
    overrides?: DataHeader,
    layerOptions?: LayerOptions,
  ): LayerId;
  push(
    layer: LayerId,
    data: PlotData,
    hdrmod?: DataHeader,
    sync?: boolean,
    rsync?: boolean,
  ): void;
  reload(
    layer: LayerId,
    data: PlotData | ReadonlyArray<ReadonlyArray<number>>,
    hdrmod?: DataHeader,
    rsync?: boolean,
  ): void;
  headermod(layer: LayerId, hdrmod: DataHeader): void;
  get_layer(layer: LayerId): PlotLayer | null;
  remove_layer(layer: LayerId): void;
  deoverlay(layer?: LayerId | number): void;
  add_plugin(plugin: PlotPlugin, zorder?: number): void;
  remove_plugin(plugin: PlotPlugin): void;
  addListener(what: string, callback: (event: Event) => void): void;
  removeListener(what: string, callback: (event: Event) => void): void;
  /** @internal sigplot's internal graphics state; used by tests only. */
  _Gx: {
    lyr: Array<
      PlotLayer & {
        hcb: Record<string, unknown>;
        ypoint: ArrayLike<number> | null;
        size: number;
        drawmode?: string;
      }
    >;
    plugins: Array<{ impl: PlotPlugin; zorder: number }>;
    [key: string]: unknown;
  };
}

export interface PlotConstructor {
  new (element: HTMLElement, options?: PlotOptions): Plot;
  readonly prototype: Plot;
}

export const Plot = sigplot.Plot as PlotConstructor;
