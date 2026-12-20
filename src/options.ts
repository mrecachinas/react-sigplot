// Option types for sigplot 3.x, taken from the keys its source actually reads.
// Every interface keeps an index signature so options that aren't listed here
// still type-check.

/**
 * Axis units: an index into sigplot's `m.UNITS` table (e.g. `1` = time in
 * seconds, `3` = frequency in Hz) or a unit name such as `'Time'` or `'Hz'`.
 */
export type Units = number | string;

/**
 * How complex data is rendered. Case-insensitive; `IN` or `AB` can prefix
 * any mode to plot against index or abscissa (e.g. `'INMA'`).
 */
export type ComplexMode =
  | 'MA'
  | 'Magnitude'
  | 'PH'
  | 'Phase'
  | 'RE'
  | 'Real'
  | 'IM'
  | 'Imaginary'
  | 'LO'
  | 'D1'
  | '10*log10'
  | 'L2'
  | 'D2'
  | '20*log10'
  | 'RI'
  | 'IR'
  | 'Real/Imag'
  | 'Imag/Real'
  | (string & {})
  | number;

/** Autoscaling: 0 = fixed, 1 = auto min, 2 = auto max, 3 = full auto. */
export type AutoscaleMode = 0 | 1 | 2 | 3;

/** Line style: 0 = none, 1 = vertical, 2 = horizontal, 3 = connecting. */
export type LineType = 0 | 1 | 2 | 3;

type AxisLabel = string | ((units: number, multiplier: unknown) => string);

/**
 * Plot settings for `<SigPlot options>`.
 *
 * sigplot reads some settings only when the plot is created and others only
 * when they change; each is marked below. Settings marked "creation only" are
 * ignored when `options` changes later, and "changes only" are ignored at
 * creation.
 */
export interface PlotOptions {
  /** Show all of the data instead of one buffer. */
  all?: boolean;
  /** Autoscale to all of the data (used with `all`). Creation only. */
  expand?: boolean;
  /**
   * Y autoscale smoothing. Above 1, each frame's range is blended in with
   * weight `1 / autol`, so higher values change the axis more slowly.
   */
  autol?: number;
  /** Hide the pan bars until the mouse is over them. Creation only. */
  autohide_panbars?: boolean;
  /** Hide the readout until the mouse is over the plot. Creation only. */
  autohide_readout?: boolean;
  /** X autoscaling. Creation only. */
  autox?: AutoscaleMode;
  /** Y autoscaling. */
  autoy?: AutoscaleMode;
  /** Z (color) autoscaling for rasters. */
  autoz?: AutoscaleMode;

  /** Minimum of the displayed X range. */
  xmin?: number;
  /** Maximum of the displayed X range. */
  xmax?: number;
  /** Minimum of the displayed Y range. */
  ymin?: number;
  /** Maximum of the displayed Y range. */
  ymax?: number;
  /** Minimum of the color range for rasters. */
  zmin?: number;
  /** Maximum of the color range for rasters. */
  zmax?: number;
  /** X axis units. Creation only. */
  xlab?: Units;
  /** Y axis units. Creation only. */
  ylab?: Units;
  /** Custom X axis label, or a function returning one. Creation only. */
  xlabel?: AxisLabel;
  /** Custom Y axis label, or a function returning one. Creation only. */
  ylabel?: AxisLabel;
  /** Number of X axis divisions. Creation only. */
  xdiv?: number;
  /** Number of Y axis divisions. Creation only. */
  ydiv?: number;
  /** Invert the Y axis. */
  yinv?: boolean;
  /** Plot against data index instead of the X axis values. */
  index?: boolean;
  /** Pad X panning by this amount, or a percentage such as `'10%'`. Creation only. */
  panxpad?: number | string;
  /** Pad Y panning by this amount, or a percentage such as `'10%'`. Creation only. */
  panypad?: number | string;

  /** How complex data is rendered. */
  cmode?: ComplexMode;
  /** Phase units: degrees, radians, or cycles. */
  phunits?: 'D' | 'R' | 'C';
  /** Colormap index. `null` restores the default. */
  cmap?: number | null;
  /** Default line style. Creation only. */
  line?: LineType;
  /** Foreground and background colors (CSS colors). */
  colors?: { fg?: string; bg?: string };
  /** Swap the foreground and background colors. Creation only. */
  xi?: boolean;
  /** Font family for plot text. Creation only. */
  font_family?: string;
  /** Scale the font with the plot width, like MIDAS. Creation only. */
  font_scaled?: boolean;
  /** Font width in pixels (default 8). Creation only. */
  font_width?: number;

  /** Show crosshairs. */
  cross?: boolean;
  /** Show the legend. */
  legend?: boolean;
  /** Plot note text. */
  note?: string;
  /** Show the plot specifications. */
  specs?: boolean;
  /** Hide the background grid. Creation only; use `grid` afterwards. */
  nogrid?: boolean;
  /** Show the background grid. Changes only; use `nogrid` at creation. */
  grid?: boolean | null;
  /** Hide the legend button. Creation only. */
  no_legend_button?: boolean;
  /** Disable panning. Creation only; use `pan` afterwards. */
  nopan?: boolean;
  /** Enable panning and show the scrollbars. Changes only. */
  pan?: boolean;
  /** Disable the middle-click menu. */
  nomenu?: boolean;
  /** Hide the plot specifications. Creation only. */
  nospecs?: boolean;
  /** Hide the X axis. Creation only; use `show_x_axis` afterwards. */
  noxaxis?: boolean;
  /** Hide the Y axis. Creation only; use `show_y_axis` afterwards. */
  noyaxis?: boolean;
  /** Show the X axis. Changes only. */
  show_x_axis?: boolean;
  /** Show the Y axis. Changes only. */
  show_y_axis?: boolean;
  /** Hide the readout. Creation only; use `show_readout` afterwards. */
  noreadout?: boolean;
  /** Show the readout. Changes only. */
  show_readout?: boolean;
  /** Disable file drag and drop. Creation only. */
  nodragdrop?: boolean;
  /** Disable keyboard shortcuts. Creation only. */
  nokeypress?: boolean;

  /** Mouse tag (`mtag`) events: 0 = off, 1 = left click (default), 2 = continuous. */
  xcnt?: 0 | 1 | 2;
  /** What a left-drag does: zoom (default), select (emits `mtag`), or nothing. */
  rubberbox_action?: 'zoom' | 'select' | null;
  /** Shape of the left-drag rubberbox. */
  rubberbox_mode?: 'box' | 'horizontal' | 'vertical';
  /** What a right-drag does (disabled by default). */
  rightclick_rubberbox_action?: 'zoom' | 'select' | null;
  /** Shape of the right-drag rubberbox. */
  rightclick_rubberbox_mode?: 'box' | 'horizontal' | 'vertical';
  /** Zoom with the mouse wheel. */
  wheelZoom?: boolean;
  /** Mouse-wheel zoom step, as a fraction. */
  wheelZoomPercent?: number;
  /** Scroll interval in milliseconds. Creation only. */
  scroll_time_interval?: number;
  /** Buffer size to use. Creation only. */
  bufmax?: number;

  [key: string]: unknown;
}

/**
 * Data header fields (sigplot calls these "overrides"), e.g.
 * `{ type: 2000, subsize: 1024, xdelta: 0.5 }`.
 */
export interface DataHeader {
  /** 1000 for 1-D data, 2000 for 2-D (rasters). */
  type?: 1000 | 2000 | (number & {});
  /** Row length for type 2000 data (required for type 2000). */
  subsize?: number;
  /**
   * Element format: `S` (scalar) or `C` (complex), then `B` int8, `I` int16,
   * `L` int32, `F` float32, or `D` float64. Default `'SF'`.
   */
  format?: 'SF' | 'SD' | 'SI' | 'SB' | 'SL' | 'CF' | 'CD' | (string & {});
  /** X value of the first element. */
  xstart?: number;
  /** X spacing between elements. */
  xdelta?: number;
  /** X units. */
  xunits?: Units;
  /** Y value of the first row (type 2000). */
  ystart?: number;
  /** Y spacing between rows (type 2000). */
  ydelta?: number;
  /** Y units. */
  yunits?: Units;
  /** Timecode of the first element, in seconds. */
  timecode?: number;
  /** Name shown for the data, e.g. in the legend. */
  file_name?: string;
  /** Pipe buffer size in bytes (PipeLayer and WebsocketLayer). */
  pipesize?: number;

  [key: string]: unknown;
}

/**
 * Layer settings, e.g. `{ name: 'signal', framesize: 1024 }`. Passed to
 * sigplot when the layer is created and to the layer's `change_settings`
 * when they change; sigplot supports a different subset in each.
 */
export interface LayerOptions {
  /** Layer name shown in the legend; an array names each row of type 2000 data. */
  name?: string | string[];
  /** Force the layer type instead of inferring it from the data. */
  layerType?: '1D' | '2D' | '1DSDS' | '2DSDS';
  /** Expand the plot range to include this layer. */
  expand?: boolean;
  /** Opaque metadata. Stored and compared by reference. */
  user_data?: unknown;
  /** Positive integer frame length. Defaults to 1024 for 1-D streams. */
  framesize?: number;
  /** Show or hide the layer. */
  display?: boolean;
  /** Line or trace color (CSS color). */
  color?: string;
  /** Line style (1-D). */
  line?: LineType;
  /** Line thickness in pixels; negative for dashed (1-D). */
  thick?: number;
  /** Point symbol (1-D). */
  symbol?: number;
  /** Point symbol radius (1-D). */
  radius?: number;
  /** Layer opacity from 0 to 1. */
  opacity?: number;
  /** How streaming data scrolls. */
  drawmode?: 'scrolling' | 'falling' | 'rising' | 'lefttoright' | 'righttoleft';
  /** Draw rasters horizontally instead of vertically (2-D). */
  drawdirection?: 'vertical' | 'horizontal';
  /** Track a max-hold trace, optionally decaying; `null` turns it off (1-D). */
  maxhold?: { decay?: number } | null;
  /** How rasters are compressed to fit the plot (2-D). */
  xcmp?: 'avg' | 'first' | 'max' | 'maxabs' | 'min' | 'smooth';
  /** Rendering mode for this layer (2-D). */
  cmode?: ComplexMode;
  /** Color autoscaling (2-D). */
  autoz?: AutoscaleMode;
  /** Minimum of the color range (2-D). */
  zmin?: number;
  /** Maximum of the color range (2-D). */
  zmax?: number;

  [key: string]: unknown;
}
