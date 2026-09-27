import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Box, Plot } from './plot.js';
import { usePlot } from './SigPlotContext.js';

/**
 * A mouse "tag": a click, or a ctrl/⌘-drag (or any drag with
 * `rubberbox_action: 'select'`), which also reports the box size.
 * Call `preventDefault()` to suppress the follow-up `mclick` event.
 */
export interface MtagEvent extends Event {
  /** X data coordinate of the click, or of the box's upper-left corner. */
  x: number;
  /** Y data coordinate of the click, or of the box's upper-left corner. */
  y: number;
  /** X position on the canvas, in pixels. */
  xpos: number;
  /** Y position on the canvas, in pixels. */
  ypos: number;
  /** Box width in data units (drags only). */
  w?: number;
  /** Box height in data units (drags only). */
  h?: number;
  /** Box width in pixels (drags only). */
  wpxl?: number;
  /** Box height in pixels (drags only). */
  hpxl?: number;
  /** Whether shift was held. */
  shift?: boolean;
  originalEvent?: MouseEvent;
}

/** `boxadd` and `boxremove`. `box` is the plugin's live object. */
export interface BoxEvent extends Event {
  box: Box;
}

/** `boxmove`, fired when a box is dragged or resized. */
export interface BoxMoveEvent extends BoxEvent {
  source: unknown;
  action: string;
}

/** `boxselect`, fired when boxes are clicked. */
export interface BoxSelectEvent extends Event {
  source: unknown;
  boxes: Box[];
  action: string;
  which: number;
}

/** Event types for known sigplot events; others receive a plain `Event`. */
export interface PlotEventMap {
  mtag: MtagEvent;
  boxadd: BoxEvent;
  boxremove: BoxEvent;
  boxmove: BoxMoveEvent;
  boxselect: BoxSelectEvent;
}

export type PlotEventHandler<K extends string> = (
  event: K extends keyof PlotEventMap ? PlotEventMap[K] : Event,
) => void;

/**
 * Listens for a sigplot event on `plot` while `handler` is set. The handler
 * can change on every render without re-subscribing.
 */
export function usePlotListener<K extends string>(
  plot: Plot | null,
  type: K,
  handler: PlotEventHandler<K> | null | undefined,
): void {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });

  const enabled = handler != null;
  useEffect(() => {
    if (!plot || !enabled) return;
    const listener = (event: Event) => {
      latest.current?.(event as Parameters<PlotEventHandler<K>>[0]);
    };
    plot.addListener(type, listener);
    return () => plot.removeListener(type, listener);
  }, [plot, type, enabled]);
}

/**
 * Listens for a sigplot event (e.g. `'mtag'`, `'zoom'`, `'boxadd'`) on the
 * parent plot. Must be used inside `<SigPlot>`.
 *
 *   usePlotEvent('zoom', (event) => console.log(event));
 */
export function usePlotEvent<K extends string>(
  type: K,
  handler: PlotEventHandler<K> | null | undefined,
): void {
  usePlotListener(usePlot(), type, handler);
}
