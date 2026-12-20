// sigplot is CommonJS (`module.exports = sigplot`), so Node's ESM loader can't
// see named exports. Import the default export and read `Plot` off it.
import sigplot from 'sigplot';
import type { DataHeader, LayerOptions, PlotOptions } from './options.js';

export type {
  AutoscaleMode,
  ComplexMode,
  DataHeader,
  LayerOptions,
  LineType,
  PlotOptions,
  Units,
} from './options.js';

/** Opaque layer identifier (a UUID) returned by the `overlay_*` methods. */
export type LayerId = string;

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
    /** Consume samples before returning (default true). */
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
  /** @internal sigplot uses this for both trace and header lookups. */
  get_lyrn(layer: LayerId): number;
  remove_layer(layer: LayerId): void;
  deoverlay(layer?: LayerId | number): void;
  add_plugin(plugin: PlotPlugin, zorder?: number): void;
  remove_plugin(plugin: PlotPlugin): void;
  addListener(what: string, callback: (event: Event) => void): void;
  removeListener(what: string, callback: (event: Event) => void): void;
  /** @internal sigplot's internal graphics state. */
  _Gx: {
    HCB_UUID: Record<
      LayerId,
      | (BlueHeader & {
          createArray?(data: ArrayBuffer): ArrayLike<number>;
        })
      | null
    >;
    lyr: Array<
      PlotLayer & {
        hcb: Record<string, unknown>;
        ybuf?: ArrayBuffer | null;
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

const NativePlot = sigplot.Plot as PlotConstructor;
const m = sigplot.m as { initialize(data: unknown): BlueHeader };

// Keep sigplot 3.x compatibility fixes local to plots created by this wrapper.
export const Plot: PlotConstructor = class extends NativePlot {
  get_lyrn(id: LayerId) {
    const index = super.get_lyrn(id);
    const { HCB_UUID, lyr } = this._Gx;
    const header = HCB_UUID[id];
    // A single header may expand into several traces. remove_layer deletes
    // the registration first and needs the original header index instead.
    if (!header || lyr[index]?.hcb === header) return index;
    return lyr.findIndex((layer) => layer.hcb === header);
  }

  headermod(id: LayerId, header: DataHeader) {
    // Native headermod also calls change_settings on every sibling.
    this.push(id, [], header);
  }

  overlay_matfile(file: BlueHeader, options?: LayerOptions) {
    // Native overlay_matfile discards the reserved UUID and layer options.
    // Reuse the registration so overlay_bluefile also rejects canceled loads.
    if (
      typeof file._uuid === 'string' &&
      !Object.hasOwn(this._Gx.HCB_UUID, file._uuid)
    )
      return;
    const header = m.initialize(file.dview);
    header._uuid = file._uuid;
    return this.overlay_bluefile(header, options);
  }

  push(
    id: LayerId,
    data: PlotData,
    header?: DataHeader,
    sync = true,
    rsync?: boolean,
  ) {
    // An async pipe write can outlive its layer (e.g. Strict Mode replay).
    // Only consume samples synchronously; painting remains frame-batched.
    const hcb = this._Gx.HCB_UUID[id];
    if (data instanceof ArrayBuffer && hcb) {
      if (typeof hcb.createArray !== 'function') {
        throw new TypeError('Cannot decode a buffer without a Bluefile header');
      }
      data = hcb.createArray(data);
    }
    super.push(id, data, header, sync, rsync);
  }
};

const mx = sigplot.mx as { _ctx?: CanvasRenderingContext2D } | undefined;

/**
 * sigplot caches the newest plot's 2D context in a module global
 * (`mx._ctx`) that it never reads, which keeps that plot in memory after
 * it's gone. Drop the cache once its canvas has left the page.
 */
export function releaseDetachedContext(): void {
  if (mx?._ctx && !mx._ctx.canvas.isConnected) {
    mx._ctx = undefined;
  }
}

/** A box drawn by the boxes plugin. `x`/`y` is the upper-left corner. */
export interface Box {
  /** Unique ID assigned by the plugin. */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fill?: boolean;
  fillStyle?: string;
  strokeStyle?: string;
  alpha?: number;
  lineWidth?: number;
  /** Treat `x`, `y`, `w`, `h` as pixels instead of data coordinates. */
  absolutePlacement?: boolean;
  /** Set by the plugin while the box is selected. */
  selected?: boolean;
}

/** Plugin-wide defaults for the boxes plugin. */
export interface BoxesPluginOptions {
  /** Show the boxes (default `true`). */
  display?: boolean;
  /** Let users select boxes by clicking them. */
  enableSelect?: boolean;
  /** Let users drag boxes to move them. */
  enableMove?: boolean;
  /** Let users drag box edges and corners to resize them. */
  enableResize?: boolean;
  /** Outline width in pixels (default 1). */
  lineWidth?: number;
  /** Fill opacity from 0 to 1 (default 0.5). */
  alpha?: number;
  /** Font for box labels. */
  font?: string;
  /** Fill boxes. */
  fill?: boolean;
  /** Outline and label color. */
  strokeStyle?: string;
  /** Fill color. */
  fillStyle?: string;
  /** Treat box coordinates as pixels instead of data coordinates. */
  absolutePlacement?: boolean;
}

/** A sigplot `BoxesPlugin` instance. */
export interface BoxesPluginInstance extends PlotPlugin {
  /** The plugin's current settings, including defaults. */
  options: Required<
    Omit<BoxesPluginOptions, 'font' | 'strokeStyle' | 'fillStyle'>
  > &
    BoxesPluginOptions;
  /** Adds a box and returns its ID. */
  addBox(box: Omit<Box, 'id' | 'selected'>): string;
  removeBox(id: string): void;
  clearBoxes(): void;
  /** The plugin's live box objects; copy them before storing in React state. */
  getBoxes(): Box[];
  getSelectedBoxes(): Box[];
  bringBoxToFront(id: string): void;
  sendBoxToBack(id: string): void;
  enableSelect(enabled: boolean): void;
}

export const BoxesPluginClass = (sigplot.plugins as { BoxesPlugin: unknown })
  .BoxesPlugin as new (
  options?: BoxesPluginOptions,
) => BoxesPluginInstance;
