import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type MtagEvent, usePlotListener } from './events.js';
import type { Plot, PlotOptions } from './plot.js';
import { SigPlotContext } from './SigPlotContext.js';
import { useRuntime } from './useRuntime.js';
import { copyOf, propChanged } from './utils.js';

export interface SigPlotProps {
  children?: ReactNode;
  height?: number;
  width?: number;
  display?: CSSProperties['display'];
  styles?: CSSProperties;
  /** Plot settings, passed to the `Plot` constructor and `change_settings`. */
  options?: PlotOptions;
  /**
   * Called on a mouse "tag": a click, or a ctrl/⌘-drag, which also reports
   * the box size in `w`/`h`.
   */
  onMtag?: (event: MtagEvent) => void;
  /** Receives the underlying sigplot `Plot` instance (or `null`). */
  ref?: Ref<Plot | null>;
}

const DEFAULT_OPTIONS: PlotOptions = {
  all: true,
  expand: true,
  autol: 100,
  autohide_panbars: true,
};

/**
 * Creates a sigplot `Plot` and provides it to child layer and plugin
 * components via context. Children render no DOM of their own; they drive
 * the plot imperatively.
 */
export default function SigPlot({
  children,
  height = 300,
  width = 300,
  display = 'inline-block',
  styles,
  options = DEFAULT_OPTIONS,
  onMtag,
  ref,
}: SigPlotProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const runtime = useRuntime();
  const [plot, setPlot] = useState<Plot | null>(null);
  const applied = useRef({ height, width, options });

  useImperativeHandle<Plot | null, Plot | null>(ref, () => plot, [plot]);
  usePlotListener(plot, 'mtag', onMtag);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the Plot is created once per mount; later size/option changes are applied by the effect below
  useEffect(() => {
    const element = elementRef.current;
    if (!element || !runtime) return;
    const instance = new runtime.Plot(element, copyOf(options));
    applied.current = { height, width, options };
    setPlot(instance);
    // No setPlot(null) here: a state update from an unmounting component
    // stays queued inside React and keeps the Plot alive until its next render
    return () => {
      // sigplot has no destroy(): detach its window/document listeners and
      // drop the canvases it injected so the element can be reused
      instance.disable_listeners();
      element.replaceChildren();
      runtime.releaseDetachedContext();
    };
  }, [runtime]);

  // Resize before paint. checkresize() clears the canvas and redraws on the
  // next animation frame, which still precedes this paint; from a passive
  // effect the browser can paint the resized container first, which flickers.
  useLayoutEffect(() => {
    if (!plot) return;
    const prev = applied.current;
    if (height === prev.height && width === prev.width) return;
    applied.current = { ...prev, height, width };
    plot.checkresize();
  }, [plot, height, width]);

  useEffect(() => {
    if (!plot || !propChanged(applied.current.options, options)) return;
    applied.current = { ...applied.current, options };
    plot.change_settings(copyOf(options));
  }, [plot, options]);

  return (
    <div style={{ height, width, display, ...styles }} ref={elementRef}>
      <SigPlotContext.Provider value={plot}>
        {plot ? children : null}
      </SigPlotContext.Provider>
    </div>
  );
}
