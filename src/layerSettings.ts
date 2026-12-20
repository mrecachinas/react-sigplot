import type { DataHeader, LayerId, LayerOptions, Plot } from './plot.js';
import { copyOf, sameValue } from './utils.js';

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
  if (header?.type === 2000 || subsize !== undefined) {
    if (!subsize || !Number.isSafeInteger(subsize) || subsize < 1) {
      throw new RangeError(
        'A raster stream requires a positive integer subsize',
      );
    }
  }
  if (header?.type !== 2000 && (subsize ?? 1) === 1) {
    settings.framesize ??= 1024;
  }
  return settings;
}

export function updateSettings(
  plot: Plot,
  id: LayerId,
  previous?: LayerOptions,
  next?: LayerOptions,
) {
  if (!next || previous === next) return;
  // Reapplying framesize or drawmode reallocates sigplot's stream buffers.
  const changes: LayerOptions = {};
  for (const [key, value] of Object.entries(next)) {
    if (!sameValue(previous?.[key], value, key)) changes[key] = value;
  }
  if (!Object.keys(changes).length) return;
  const layer = plot.get_layer(id);
  if (!layer) return;
  const settings = layerSettings(changes);
  // 3.1.7 reads null.decay before reaching its maxhold reset branch.
  if (changes.maxhold === null) {
    layer.maxhold = undefined;
    layer.mhpoint = undefined;
    layer.mhptr = undefined;
  }
  if ('user_data' in changes) layer.user_data = changes.user_data;
  if (settings) layer.change_settings(settings);
  plot.refresh();
}
