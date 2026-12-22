import type {
  DataHeader,
  LayerId,
  LayerOptions,
  NativeLayer,
  Plot,
} from './plot.js';
import { changedKeys, copyOf } from './utils.js';

export function layerSettings(options?: LayerOptions) {
  const settings = copyOf(options);
  if (!settings) return;
  if (settings.maxhold === null) delete settings.maxhold;
  const { framesize } = settings;
  if (
    framesize !== undefined &&
    (!Number.isSafeInteger(framesize) || framesize < 1)
  ) {
    throw new RangeError('framesize must be a positive integer');
  }
  return settings;
}

export function streamSettings(header?: DataHeader, options?: LayerOptions) {
  const settings = layerSettings(options) ?? {};
  const subsize = header?.subsize;
  if (
    subsize !== undefined &&
    (!Number.isSafeInteger(subsize) || subsize < 1)
  ) {
    throw new RangeError('subsize must be a positive integer');
  }
  if (header?.type !== 2000 && (subsize ?? 1) === 1) {
    settings.framesize ??= 1024;
  }
  return settings;
}

/** Whether a header describes a raster (rows of `subsize` elements). */
export function isRaster(header?: DataHeader): boolean {
  return header?.type === 2000 || (header?.subsize ?? 1) > 1;
}

/**
 * Whether going from one header to another takes a new layer. sigplot reads
 * the format and units only when it creates a layer, and can't unset a field.
 */
export function needsNewLayer(prev?: DataHeader, next?: DataHeader): boolean {
  return (
    isRaster(prev) !== isRaster(next) ||
    changedKeys(prev, next).some(
      (key) =>
        next?.[key] === undefined ||
        ['format', 'xunits', 'yunits', 'pipesize'].includes(key),
    )
  );
}

// sigplot copies these onto a new layer, but change_settings ignores them.
const FIELDS = new Set([
  'color',
  'display',
  'fillStyle',
  'line',
  'opacity',
  'radius',
  'symbol',
  'thick',
]);

/**
 * Applies the difference between two sets of layer options to every trace of
 * a layer. Options that were removed go back to their defaults.
 */
export function updateSettings(
  plot: Plot,
  id: LayerId,
  previous?: LayerOptions,
  next?: LayerOptions,
) {
  if (previous === next) return;
  // Reapplying framesize or drawmode reallocates sigplot's stream buffers.
  const keys = changedKeys(previous, next);
  if (!keys.length) return;
  const traces = plot.get_traces(id);
  if (!traces.length) return;
  for (const [row, layer] of traces.entries()) {
    const settings: LayerOptions = {};
    for (const key of keys) {
      const value = next?.[key];
      if (key === 'name') {
        layer.name = traceName(plot, layer, row, next?.name);
      } else if (key === 'user_data') {
        layer.user_data = value;
      } else if (key === 'maxhold' && value == null) {
        // 3.1.7 reads null.decay before reaching its maxhold reset branch.
        layer.maxhold = undefined;
        layer.mhpoint = undefined;
        layer.mhptr = undefined;
      } else if (key === 'framesize') {
        settings.framesize = (value ??
          plot.layer_default(layer, key)) as number;
      } else if (FIELDS.has(key)) {
        layer[key] = value ?? plot.layer_default(layer, key);
      } else {
        settings[key] = value ?? resetValue(plot, layer, key);
      }
    }
    layer.change_settings(copyOf(settings));
    // These clear the buffer, which only a pipe refills.
    if (settings.framesize || settings.drawmode) {
      plot.reread(layer, next?.framesize);
    }
  }
  if (keys.includes('display') || keys.includes('framesize')) plot.fit_layers();
  else plot.refresh();
}

function resetValue(plot: Plot, layer: NativeLayer, key: string) {
  if (key === 'drawmode') return 'scrolling';
  if (key === 'drawdirection') return 'vertical';
  if (key === 'xcmp') return plot.layer_default(layer, key);
  return undefined;
}

/** Names a trace the way sigplot does when it creates the layer. */
function traceName(
  plot: Plot,
  layer: NativeLayer,
  row: number,
  name?: string | string[],
) {
  // Rows of type 2000 data drawn as separate 1-D traces are numbered.
  const numbered = 'ypoint' in layer && layer.hcb.class === 2;
  if (!numbered) return name ?? (plot.layer_default(layer, 'name') as string);
  if (Array.isArray(name) && name[row]) return name[row];
  const base = Array.isArray(name) ? undefined : name;
  const suffix = String(row + 1).padStart(3, '0');
  return `${base ?? plot.layer_default(layer, 'name')}.${suffix}`;
}
