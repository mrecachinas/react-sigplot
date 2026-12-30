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

/** 2-D data as an array of rows (plain or typed arrays). */
export type RasterRows = ReadonlyArray<ArrayLike<number>>;

/** A Bluefile header control block (e.g. from `sigplot.m.initialize`). */
export type BlueHeader = Record<string, unknown>;

export type HrefOnload = (hcb: BlueHeader, layer: LayerId | undefined) => void;

/** A range of a 1-D layer to draw in another color. */
export interface Highlight {
  /** Start of the range, in x-axis units. */
  xstart: number;
  /** End of the range, in x-axis units. */
  xend: number;
  /** Line color within the range (CSS color). */
  color: string;
  /** Identifies the highlight for `remove_highlight`. */
  id?: string;
}

export interface PlotLayer {
  change_settings(settings: LayerOptions): void;
  /** Highlights part of the trace (1-D layers only). */
  add_highlight?(highlight: Highlight): void;
  /** Removes a highlight, given the same object or its `id`. */
  remove_highlight?(highlight: Highlight | string): void;
  /** The layer's current highlights. */
  get_highlights?(): Highlight[];
  [key: string]: unknown;
}

/** @internal Fields of a sigplot layer that this wrapper reads or sets. */
export interface NativeLayer extends PlotLayer {
  hcb: Record<string, unknown>;
  name?: string | string[];
  color?: unknown;
  display?: boolean;
  size: number;
  position?: number;
  drawmode?: string;
  /** Transfer length: how much a pipe reads at once. Unset reads it all. */
  tle?: number;
  imin?: number;
  ybuf?: ArrayBuffer | null;
  ybufn?: number;
  ypoint: ArrayLike<number> | null;
  push?(data: ArrayLike<number>, header?: DataHeader, sync?: boolean): boolean;
  reload?(data: unknown, header?: DataHeader): unknown;
}

/** A point in data coordinates. */
export interface PlotPoint {
  x: number;
  y: number;
}

export interface PlotPlugin {
  init(plot: Plot, canvas: HTMLCanvasElement): void;
  dispose?(): void;
  refresh?(canvas: HTMLCanvasElement): void;
}

/**
 * A plugin for a single layer, used with `<LayerPlugin>`.
 *
 * `init` runs whenever sigplot creates the layer, including when a prop change
 * replaces it, and `dispose` runs before that layer goes away. Type 2000 data
 * drawn as 1-D has a layer per row, and each gets its own calls.
 */
export interface PlotLayerPlugin {
  init(layer: PlotLayer, plot: Plot): void;
  dispose?(layer: PlotLayer, plot: Plot): void;
}

/** The commonly used parts of the sigplot `Plot` API. */
export interface Plot {
  change_settings(settings: PlotOptions): void;
  checkresize(): void;
  /** Redraws the plot on the next animation frame. */
  refresh(): void;
  /** Redraws overlays such as plugins and crosshairs, but not the data. */
  redraw(): void;
  /** Fits the axes to the data, unless the user has zoomed in. */
  rescale(): void;
  /** Zooms to the box between two opposite corners. */
  zoom(from: PlotPoint, to: PlotPoint, continuous?: boolean): void;
  /** Undoes the given number of zoom levels, or all of them. */
  unzoom(levels?: number): void;
  enable_listeners(): void;
  disable_listeners(): void;
  overlay_array(
    data: PlotData | RasterRows | null | undefined,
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
    data: PlotData | RasterRows,
    hdrmod?: DataHeader,
    rsync?: boolean,
  ): void;
  headermod(layer: LayerId, hdrmod: DataHeader): void;
  get_layer(layer: LayerId): PlotLayer | null;
  /** @internal sigplot uses this for both trace and header lookups. */
  get_lyrn(layer: LayerId): number;
  /** @internal Every trace of a layer; type 2000 data drawn as 1-D has many. */
  get_traces(layer: LayerId): NativeLayer[];
  /** @internal Swaps a layer, keeping its draw order, colors, and the zoom. */
  replace_layer(
    layer: LayerId,
    create: () => LayerId | undefined,
  ): LayerId | undefined;
  /** @internal Default for a layer setting, as if it had never been given. */
  layer_default(layer: NativeLayer, key: string): unknown;
  /** @internal Makes a static trace read its samples again. */
  reread(layer: NativeLayer, framesize?: number): void;
  /** @internal Fits the unzoomed view to the visible layers. */
  fit_layers(): void;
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
    HCB: LayerId[];
    /** Nonzero pauses drawing. */
    hold: number;
    /** Bit 0 autoscales the minimum of the color range, bit 1 the maximum. */
    autoz: number;
    lyr: NativeLayer[];
    plugins: Array<{ impl: PlotPlugin; zorder: number }>;
    [key: string]: unknown;
  };
  /** @internal sigplot's internal canvas state. */
  _Mx: { level: number; [key: string]: unknown };
}

export interface PlotConstructor {
  new (element: HTMLElement, options?: PlotOptions): Plot;
  readonly prototype: Plot;
}

const NativePlot = sigplot.Plot as PlotConstructor;
type LayerConstructor = new (plot: Plot) => NativeLayer;
const Layer1D = sigplot.Layer1D as LayerConstructor;
const Layer2D = sigplot.Layer2D as LayerConstructor;
const m = sigplot.m as {
  initialize(data: unknown): BlueHeader;
  trim_name(path: string): string;
};

// The color sigplot picked for each trace, for when `color` is removed.
const autoColors = new WeakMap<NativeLayer, unknown>();

// Keep sigplot 3.x compatibility fixes local to plots created by this wrapper.
export const Plot: PlotConstructor = class extends NativePlot {
  /** Colors the next layer takes over from the one it replaces. */
  private inheritedColors: unknown[] = [];

  get_lyrn(id: LayerId) {
    const index = super.get_lyrn(id);
    const { HCB_UUID, lyr } = this._Gx;
    const header = HCB_UUID[id];
    // A single header may expand into several traces. remove_layer deletes
    // the registration first and needs the original header index instead.
    if (!header || lyr[index]?.hcb === header) return index;
    return lyr.findIndex((layer) => layer.hcb === header);
  }

  get_traces(id: LayerId) {
    const header = this._Gx.HCB_UUID[id];
    return header ? this._Gx.lyr.filter((layer) => layer.hcb === header) : [];
  }

  layer_default(layer: NativeLayer, key: string) {
    if (key === 'color') return autoColors.get(layer);
    if (key === 'name') {
      const file = layer.hcb.file_name;
      return file
        ? m.trim_name(String(file))
        : `layer_${this._Gx.lyr.indexOf(layer)}`;
    }
    if (key === 'framesize') {
      const { pipe, class: type, subsize, size } = layer.hcb;
      return pipe || type === 2 ? subsize : size;
    }
    const pristine = new (layer instanceof Layer2D ? Layer2D : Layer1D)(this);
    return pristine[key === 'xcmp' ? 'xcompression' : key];
  }

  reread(layer: NativeLayer, framesize?: number) {
    if (!(layer instanceof Layer1D) || layer.hcb.pipe) return;
    // A static trace never reads more samples at once than its buffer holds,
    // and sigplot sizes that for the part of the data in view at the time.
    const full = framesize ?? Number(this.layer_default(layer, 'framesize'));
    const length = Math.min(full, Number(this._Gx.bufmax));
    const bytes = length * Number(layer.skip) * Float64Array.BYTES_PER_ELEMENT;
    layer.size = full;
    if (!layer.ybuf || layer.ybuf.byteLength < bytes) {
      layer.ybuf = new ArrayBuffer(bytes);
    }
    // reload() also marks the samples as stale this way.
    layer.ybufn = undefined;
    layer.imin = -1;
  }

  rescale() {
    const { lyr } = this._Gx;
    // sigplot sets the axis limits to undefined if every layer is hidden.
    if (lyr.length && lyr.every((layer) => layer.display === false)) {
      this.refresh();
    } else {
      super.rescale();
    }
  }

  fit_layers() {
    // rescale() does nothing while zoomed in, which leaves stale limits
    // behind for the user to zoom back out to.
    const { level } = this._Mx;
    this._Mx.level = 0;
    this.rescale();
    this._Mx.level = level;
  }

  replace_layer(id: LayerId, create: () => LayerId | undefined) {
    const { HCB, lyr } = this._Gx;
    const old = this.get_traces(id);
    const slot = HCB.indexOf(id);
    if (!old.length || slot < 0) {
      this.remove_layer(id);
      return create();
    }
    // Set aside this layer and those above it so that the new one is added in
    // its place. Its header stays registered: adding a layer to an empty plot
    // would reset the zoom.
    const index = lyr.indexOf(old[0]);
    const above = lyr.splice(index);
    const { level } = this._Mx;
    if (old[0] instanceof Layer1D) {
      this.inheritedColors = old.map((layer) => autoColors.get(layer));
    }
    // sigplot draws a new layer right away, but fit_layers() below makes that
    // image out of date. Pipes need the draw to set up their buffers.
    const { hold } = this._Gx;
    if (!old[0].hcb.pipe) this._Gx.hold = 1;
    let next: LayerId | undefined;
    try {
      next = create();
    } finally {
      this._Gx.hold = hold;
      this.inheritedColors = [];
      lyr.push(...above);
    }
    if (next != null) {
      HCB.splice(HCB.indexOf(next), 1);
      HCB.splice(slot, 0, next);
    }
    this.remove_layer(id);
    this._Mx.level = level;
    if (old[0] instanceof Layer2D !== lyr[index] instanceof Layer2D) {
      // Traces and rasters differ in what the axes mean and which way is up.
      this.unzoom();
      const raster = lyr.filter((layer) => layer instanceof Layer2D).at(-1);
      this._Mx.origin = raster?.preferred_origin ?? 1;
    }
    // Pick the color range again, as sigplot does for the first layer.
    if (this._Gx.autoz & 1) this._Gx.zmin = undefined;
    if (this._Gx.autoz & 2) this._Gx.zmax = undefined;
    this.fit_layers();
    return next;
  }

  overlay_bluefile(header: BlueHeader, options: LayerOptions = {}) {
    // sigplot can't scale a plot whose only layer is hidden, so add the layer
    // first and hide it afterwards. It also edits the options, which
    // overlay_href shares between files, so pass a copy.
    const { color, display, ...rest } = options;
    const id = super.overlay_bluefile(header, rest);
    const traces = id == null ? [] : this.get_traces(id);
    for (const [i, layer] of traces.entries()) {
      const inherited = layer instanceof Layer1D && this.inheritedColors[i];
      const auto = inherited || layer.color;
      autoColors.set(layer, auto);
      layer.color = color ?? auto;
      if (display === false) layer.display = false;
      this.reread(layer, options.framesize);
    }
    if (display === false) this.fit_layers();
    return id;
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

  reload(
    id: LayerId,
    data: PlotData | RasterRows,
    header?: DataHeader,
    rsync?: boolean,
  ) {
    const layer = this.get_layer(id) as NativeLayer | null;
    // Hidden layers don't take part in scaling; see fit_layers().
    if (layer?.display === false) layer.reload?.(data, header);
    else super.reload(id, data, header, rsync);
    if (layer && this._Mx.level > 0) this.reread(layer);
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
    const layer = hcb && (this.get_layer(id) as NativeLayer | null);
    if (layer && sync) {
      data = fillFrames(layer, data as ArrayLike<number>, header);
    }
    // Native push drops samples and header changes sent to a hidden layer.
    if (layer && layer.display === false) {
      layer.push?.(data as ArrayLike<number>, header && { ...header }, sync);
    } else {
      super.push(id, data, header, sync, rsync);
    }
  }
};

/**
 * Writes all but the last piece of a 1-D chunk that crosses the end of the
 * frame, and returns that piece. sigplot advances by the whole chunk even when
 * only part of it fits, which puts the rest in the wrong place.
 */
function fillFrames(
  layer: NativeLayer,
  data: ArrayLike<number>,
  header?: DataHeader,
): ArrayLike<number> {
  if (!(layer instanceof Layer1D) || !layer.hcb.pipe || layer.tle != null) {
    return data;
  }
  // The header can change the frame size.
  if (header && data.length) layer.push?.([], { ...header }, true);
  let rest = data;
  for (;;) {
    const used = layer.drawmode === 'scrolling' ? (layer.position ?? 0) : 0;
    const room = (layer.size - used) * Number(layer.hcb.spa);
    if (!(room > 0) || rest.length <= room) return rest;
    layer.push?.(slice(rest, 0, room), undefined, true);
    rest = slice(rest, room);
  }
}

function slice(data: ArrayLike<number>, start: number, end?: number) {
  return ArrayBuffer.isView(data)
    ? (data as Float32Array).subarray(start, end)
    : Array.prototype.slice.call(data, start, end);
}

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
