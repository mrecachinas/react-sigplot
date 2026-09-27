import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Plot, type PlotOptions } from './plot.js';
import { SigPlotContext } from './SigPlotContext.js';

export interface SigPlotProps {
  children?: ReactNode;
  height?: number;
  width?: number;
  display?: CSSProperties['display'];
  styles?: CSSProperties;
  /** Plot settings, passed to the `Plot` constructor and `change_settings`. */
  options?: PlotOptions;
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
  ref,
}: SigPlotProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const [plot, setPlot] = useState<Plot | null>(null);
  const applied = useRef({ height, width, options });

  useImperativeHandle<Plot | null, Plot | null>(ref, () => plot, [plot]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the Plot is created once per mount; later size/option changes are applied by the effect below
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const instance = new Plot(element, options);
    applied.current = { height, width, options };
    setPlot(instance);
    return () => {
      // sigplot has no destroy(): detach its window/document listeners and
      // drop the canvases it injected so the element can be reused
      instance.disable_listeners();
      element.replaceChildren();
      setPlot(null);
    };
  }, []);

  useEffect(() => {
    if (!plot) return;
    const prev = applied.current;
    applied.current = { height, width, options };
    if (height !== prev.height || width !== prev.width) {
      plot.checkresize();
    }
    if (options !== prev.options) {
      plot.change_settings(options);
    }
  }, [plot, height, width, options]);

  return (
    <div style={{ height, width, display, ...styles }} ref={elementRef}>
      <SigPlotContext.Provider value={plot}>
        {plot ? children : null}
      </SigPlotContext.Provider>
    </div>
  );
}
