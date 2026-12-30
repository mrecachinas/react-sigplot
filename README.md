react-sigplot
===============
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0) [![npm version](https://badge.fury.io/js/react-sigplot.svg)](https://badge.fury.io/js/react-sigplot)

SigPlot wrapper component for React 19.

Install: `npm install --save react-sigplot`

## What is it?

Provides React components that wrap the [SigPlot](https://github.com/LGSInnovations/sigplot) library. Layer components don't render DOM nodes — they perform imperative canvas operations on the parent `<SigPlot>` plot instance via React Context.

## Requirements

- React 19+
- sigplot 3.1.x (installed automatically)

The package can be imported on the server. `<SigPlot>` renders a sized container
during SSR and loads sigplot in the browser after mounting. The plot and plugin
refs are `null` until initialization completes; use a callback ref if you need to
act as soon as an instance is ready.

## Properties

Options props (`options`, `layerOptions`, `overrides`) are compared by value, so inline objects like `options={{ autol: 1 }}` are fine, and only the settings that change are applied. Removing a layer setting restores its default; removing a `<SigPlot>` option leaves it as it was, so set it to its new value instead. `data` and opaque `user_data` metadata are compared by reference: pass a new array to update the plot, and keep the same array to leave it alone.

### \<SigPlot />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`height`|`number`|300|Height of the `div` wrapping SigPlot|
|`width`|`number`|300|Width of the `div` wrapping SigPlot|
|`display`|`string`|inline-block|CSS display type for `div` wrapping SigPlot|
|`styles`|`CSSProperties`|`undefined`|any other CSS Styles as JS object|
|`options`|`PlotOptions`|`{all: true, expand: true, autol: 100, autohide_panbars: true}`|SigPlot `Plot` options (see [Options](#options))|
|`onMtag`|`(event: MtagEvent) => void`|`undefined`|Called on a click, or a ctrl/⌘-drag (which also reports the box size in `w`/`h`)|
|`ref`|`Ref<Plot \| null>`|`undefined`|Receives the underlying sigplot `Plot` instance|

### \<ArrayLayer />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`data`|`number[] \| TypedArray \| ArrayBuffer`, or an array of rows|`undefined`|Values to plot; an array of rows (plain or typed arrays) plots a 2-D raster|
|`options`|`object`|`undefined`|SigPlot data header|
|`layerOptions`|`object`|`undefined`|SigPlot `Layer` options|

### \<PipeLayer />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`data`|`number[] \| TypedArray \| ArrayBuffer`|`undefined`|Next chunk of data. React can skip chunks that arrive faster than it renders; see [Streaming](#streaming).|
|`ref`|`Ref<PipeLayerHandle \| null>`|`undefined`|Receives a handle whose `push(chunk)` plots data right away|
|`options`|`DataHeader`|`undefined`|Raw buffers are decoded using `format` (`SF` for Float32 by default). For rasters supply `type: 2000` and a positive integer `subsize`. Changing the type, format, or units, or removing a field, restarts the stream.|
|`layerOptions`|`LayerOptions`|`undefined`|1-D streams default to `framesize: 1024`. Changing the frame size or draw mode resets the history; changing color preserves it.|

### \<HrefLayer />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`href`|`string`|required|URL or path to a bluefile or MATLAB file; changing it replaces the layer|
|`onload`|`(hcb, layerId) => void`|`null`|The latest callback runs when the file loads. Replaced or unmounted requests are ignored.|
|`options`|`object`|`undefined`|SigPlot `Layer` options|

### \<BlueLayer />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`data`|`object`|required|Bluefile header control block (HCB)|
|`options`|`DataHeader`|`undefined`|Overrides applied on mount, when `data` is replaced, and when the overrides change|
|`layerOptions`|`object`|`undefined`|SigPlot `Layer` options|

### \<WebsocketLayer />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`wsurl`|`string`|required|URL to the websocket server; changing it reconnects|
|`overrides`|`object`|`undefined`|SigPlot data header overrides, read when the connection opens. The server can also send header fields, such as `subsize`, as JSON text messages.|
|`options`|`LayerOptions`|`undefined`|1-D streams default to `framesize: 1024`. Frame sizes must be positive integers.|

### \<Plugin />

|Property|Type|Default|Explanation|
|---|---|---|---|
|`plugin`|`PlotPlugin`|required|A sigplot plugin instance|
|`zorder`|`number`|topmost|Render order among plugins (must be > 0)|

### \<LayerPlugin />

Attaches a plugin to the layer it's nested in instead of the whole plot. Works in every layer component above. See [Highlighting part of a layer](#highlighting-part-of-a-layer).

|Property|Type|Default|Explanation|
|---|---|---|---|
|`plugin`|`PlotLayerPlugin`|required|An object with `init(layer, plot)` and an optional `dispose(layer, plot)`. Compared by reference, so keep it in a constant or `useMemo`.|

sigplot has no layer plugins of its own, so this isn't the interface that sigplot's plugins, such as `BoxesPlugin`, implement; use `<Plugin>` for those. `init` runs again when a prop change makes sigplot replace the layer, after `dispose` for the old one. For `HrefLayer` it runs once the file loads. Type 2000 data drawn with `layerType: '1D'` has a layer per row, each with its own calls.

### \<BoxesPlugin />

Draws boxes on the plot with sigplot's boxes plugin.

|Property|Type|Default|Explanation|
|---|---|---|---|
|`options`|`BoxesPluginOptions`|`undefined`|Plugin-wide defaults (`enableSelect`, `enableMove`, `enableResize`, `fill`, `strokeStyle`, …); changes apply to existing boxes|
|`addOnMtag`|`boolean`|`false`|Add a box when the user ctrl/⌘-drags a region|
|`onAdd`|`(box: Box) => void`|`undefined`|Called when a box is added|
|`onRemove`|`(box: Box) => void`|`undefined`|Called when a box is removed|
|`onMove`|`(box: Box) => void`|`undefined`|Called after the user moves or resizes a box|
|`onSelect`|`(boxes: Box[]) => void`|`undefined`|Called with the boxes under a click|
|`zorder`|`number`|topmost|Render order among plugins; changing it recreates the plugin and clears its boxes|
|`ref`|`Ref<BoxesPluginInstance \| null>`|`undefined`|Receives the plugin, for `addBox`, `removeBox`, `clearBoxes`, and `getBoxes`|

Callbacks receive copies of this plugin's own boxes, so they're safe to keep in React state.

### Hooks and types

- **`usePlot()`** — Returns the parent `Plot` instance from context. Use this in custom layer or plugin components.
- **`usePlotEvent(type, handler)`** — Listens for a sigplot event (`'mtag'`, `'zoom'`, `'boxadd'`, …) on the parent plot. The handler can change on every render without re-subscribing.
- **`SigPlotContext`** — The React context providing the `Plot` instance.
- Types: `Plot`, `PipeLayerHandle`, `PlotLayer`, `PlotPlugin`, `PlotLayerPlugin`, `Highlight`, `LayerId`, `PlotData`, `PlotOptions`, `DataHeader`, `LayerOptions`, `BlueHeader`, `HrefOnload`, `Box`, `BoxesPluginOptions`, `BoxesPluginInstance`, `MtagEvent`, `PlotEventMap`, and each component's `*Props`.

### Options

`PlotOptions`, `DataHeader`, and `LayerOptions` list the settings sigplot 3.x reads, with editor autocomplete and docs. Settings that aren't listed are still accepted.

sigplot reads some plot settings only when the plot is created and others only when `options` changes. Each is marked in its doc comment. For example, hide the grid with `nogrid` at creation, or toggle it later with `grid`.

## Usage

### Basic

```tsx
import { useState } from 'react';
import { ArrayLayer, HrefLayer, PipeLayer, SigPlot } from 'react-sigplot';

const PLOT_OPTIONS = { autol: 1 };
const PIPE_HEADER = { type: 2000, subsize: 1000 };

function App() {
  const [data, setData] = useState<number[]>([]);

  return (
    <div>
      <SigPlot options={PLOT_OPTIONS}>
        <ArrayLayer data={data} />
      </SigPlot>
      <SigPlot>
        <PipeLayer options={PIPE_HEADER} data={data} />
      </SigPlot>
      <SigPlot>
        <HrefLayer href="/path/to/file.tmp" />
      </SigPlot>
    </div>
  );
}
```

### Accessing the Plot

```tsx
import { useRef } from 'react';
import { type Plot, SigPlot } from 'react-sigplot';

function App() {
  const plotRef = useRef<Plot | null>(null);
  return <SigPlot ref={plotRef} />;
}
```

### Streaming

React batches state updates, so if two chunks arrive before the next render, setting `data` for both only plots the second one. To plot every sample, push chunks through the ref, which also skips the render:

```tsx
import { useEffect, useRef } from 'react';
import { PipeLayer, type PipeLayerHandle, SigPlot } from 'react-sigplot';

function Stream({ url }: { url: string }) {
  const pipe = useRef<PipeLayerHandle | null>(null);

  useEffect(() => {
    const socket = new WebSocket(url);
    socket.binaryType = 'arraybuffer';
    socket.onmessage = (event) => pipe.current?.push(event.data);
    return () => socket.close();
  }, [url]);

  return (
    <SigPlot>
      <PipeLayer ref={pipe} options={{ format: 'SF' }} />
    </SigPlot>
  );
}
```

The ref is `null` until the plot has loaded. Setting `data` works well when only the latest chunk matters.

### Drawing boxes

```tsx
import { useRef, useState } from 'react';
import {
  type Box,
  BoxesPlugin,
  type BoxesPluginInstance,
  SigPlot,
} from 'react-sigplot';

const BOX_OPTIONS = { enableSelect: true, enableMove: true, enableResize: true };

function App() {
  const boxes = useRef<BoxesPluginInstance | null>(null);
  const [added, setAdded] = useState<Box[]>([]);

  return (
    <>
      <SigPlot>
        <BoxesPlugin
          ref={boxes}
          options={BOX_OPTIONS}
          addOnMtag
          onAdd={(box) => setAdded((prev) => [...prev, box])}
        />
      </SigPlot>
      <button type="button" onClick={() => boxes.current?.addBox({ x: 0, y: 1, w: 100, h: 0.5 })}>
        Add box
      </button>
      <button type="button" onClick={() => boxes.current?.clearBoxes()}>
        Clear
      </button>
      <p>{added.length} boxes added</p>
    </>
  );
}
```

### Highlighting part of a layer

Highlights recolor a range of one 1-D layer. The other layers aren't affected.

```tsx
import { useMemo } from 'react';
import {
  ArrayLayer,
  type Highlight,
  LayerPlugin,
  type PlotLayerPlugin,
  SigPlot,
} from 'react-sigplot';

function HighlightRange({ xstart, xend, color }: Highlight) {
  const plugin = useMemo<PlotLayerPlugin>(() => {
    const highlight = { xstart, xend, color };
    return {
      init: (layer) => layer.add_highlight?.(highlight),
      dispose: (layer) => layer.remove_highlight?.(highlight),
    };
  }, [xstart, xend, color]);
  return <LayerPlugin plugin={plugin} />;
}

function App({ signal, noise }: { signal: number[]; noise: number[] }) {
  return (
    <SigPlot>
      <ArrayLayer data={signal}>
        <HighlightRange xstart={10} xend={20} color="red" />
      </ArrayLayer>
      <ArrayLayer data={noise} />
    </SigPlot>
  );
}
```

### Custom layer with usePlot

Layer IDs are UUID strings, so removing one layer never affects another.

```tsx
import { useEffect, useRef } from 'react';
import { type LayerId, usePlot } from 'react-sigplot';

function MyLayer({ data }: { data: number[] }) {
  const plot = usePlot();
  const layer = useRef<LayerId | null>(null);
  const applied = useRef(data);

  // Create the layer once per plot, from the most recently applied data
  useEffect(() => {
    const id = plot.overlay_array(applied.current);
    layer.current = id;
    return () => {
      plot.remove_layer(id);
      layer.current = null;
    };
  }, [plot]);

  // Apply later data changes to the existing layer
  useEffect(() => {
    if (layer.current && data !== applied.current) {
      applied.current = data;
      plot.reload(layer.current, data);
    }
  }, [plot, data]);

  return null;
}
```

## Development

```bash
npm install
npm run dev       # Start Vite dev server with example app
npm test          # Run tests
npm run lint      # Lint and format check (Biome)
npm run typecheck # Type check src, tests, and example
npm run build     # Build library (ESM + CommonJS + type declarations)
```

## Migrating from 0.x

### Layer base class removed

The `Layer` abstract class has been removed. In 0.x, you could extend `Layer` to create custom layers:

```jsx
// 0.x — no longer supported
import { Layer } from 'react-sigplot';

class MyLayer extends Layer {
  componentDidMount() {
    this.layer = this.plot.overlay_array(this.props.data);
  }
}
```

In 1.x, write a function component that uses the `usePlot()` hook (see [Custom layer with usePlot](#custom-layer-with-useplot)).

### Children no longer receive a `plot` prop

0.x cloned every child of `<SigPlot>` with an injected `plot` prop. 1.x provides the plot through context instead, so components that read `props.plot` should call `usePlot()`.

### Plugin is now a component

The `Plugin` abstract class has been replaced by a `<Plugin plugin={instance} zorder={n} />` component. Pass a sigplot plugin instance instead of subclassing.

### Accessing the Plot

In 0.x a ref to `<SigPlot>` exposed the class instance, so the plot was at `ref.current.plot`. In 1.x the ref receives the `Plot` directly: `ref.current`.

sigplot now loads after the first render, so the ref is still `null` in a parent's mount effect. Use a callback ref, or a child component with `usePlot()`, for one-time setup.

### Streaming with `<PipeLayer data>`

React 16 rendered every state update made outside its own event handlers, so setting `data` from a WebSocket or timer plotted each chunk. React 18 and later batch those updates and skip the chunks in between. If your data can arrive faster than React renders, switch to [pushing through the ref](#streaming).

### sigplot 3.x

react-sigplot now depends on sigplot `~3.1.7`. The old `^2.0.0-rc20` range actually resolved to `2.0.0-rc9`, because npm sorts prerelease tags as strings (`rc9` > `rc20`).

- The `overlay_*` methods return string layer UUIDs instead of numeric indexes, and `reload`/`push` throw if given a number.
- A file that fails to load is logged instead of shown in an `alert()`.

### Other changes

- **React 19+ required** — legacy context (`contextTypes`) is no longer supported by React, and `prop-types` is no longer a peer dependency.
- **Required props** — `href` (`HrefLayer`), `wsurl` (`WebsocketLayer`), and `data` (`BlueLayer`) no longer default to empty values.
- **Layer updates**:
  - `BlueLayer` replaces its layer when given a new header instead of calling `reload`. Its draw order, color, and the zoom are kept.
  - Every layer option can change after mount. 0.x ignored changes to some, such as `display` and `thick`.
  - `WebsocketLayer` reconnects only when `wsurl` changes.
  - A data change sends the header with the same `reload`/`push` call instead of a separate `headermod`.
  - Options objects are compared by value. A new object with the same contents is no longer re-applied, and sigplot receives a copy, so your objects aren't modified.
- **Packaging** — ESM (`dist/react-sigplot.js`) and CommonJS (`dist/react-sigplot.cjs`) builds with type declarations. The UMD build and `window` global are gone (React 19 ships no UMD build), and the `exports` map blocks deep imports such as `react-sigplot/src/...` and `react-sigplot/dist/react-sigplot.js`.
- **`WPipeLayer` removed** — it was never exported from the package entry point.

## Example Preview

![React Sigplot](https://raw.githubusercontent.com/spectriclabs/react-sigplot/master/docs/example.gif)
