import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrayLayer,
  type Box,
  BoxesPlugin,
  type BoxesPluginInstance,
  HrefLayer,
  PipeLayer,
  type Plot,
  SigPlot,
} from '../src';

const PLOT_OPTIONS = { autol: 1 };
const RASTER_HEADER = { type: 2000, subsize: 100 };
const PIPE_HEADER = { type: 2000, subsize: 1000 };
const HREF = new URL('../__tests__/dat/penny.prm', import.meta.url).href;
const BOX_OPTIONS = {
  enableSelect: true,
  enableMove: true,
  enableResize: true,
  fill: true,
};

function createFrame() {
  const raster = Float32Array.from({ length: 100_000 }, Math.random);
  return {
    raster,
    samples: raster.subarray(raster.length - PIPE_HEADER.subsize),
  };
}

const Penny = memo(function Penny({ width }: { width: number }) {
  const plot = useRef<Plot>(null);
  const [plugin, setPlugin] = useState<BoxesPluginInstance | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [selected, setSelected] = useState('');
  const active = boxes.find((box) => box.id === selected) ?? boxes.at(-1);
  const update = (box: Box) => {
    setBoxes((prev) => prev.map((b) => (b.id === box.id ? box : b)));
    setSelected(box.id);
  };

  return (
    <section aria-label="Penny image">
      <SigPlot ref={plot} width={width} styles={{ maxWidth: '100%' }}>
        <HrefLayer href={HREF} />
        <BoxesPlugin
          ref={setPlugin}
          options={BOX_OPTIONS}
          addOnMtag
          onAdd={(box) => {
            setBoxes((prev) => [...prev, box]);
            setSelected(box.id);
          }}
          onRemove={(box) =>
            setBoxes((prev) => prev.filter((b) => b.id !== box.id))
          }
          onMove={update}
          onSelect={(items) => setSelected(items[0]?.id ?? '')}
        />
      </SigPlot>
      <p>Ctrl/⌘-drag on the penny to draw a box, or use the controls below.</p>
      <div className="controls">
        <button
          type="button"
          disabled={!plugin}
          onClick={() => plugin?.addBox({ x: 48, y: 48, w: 32, h: 32 })}
        >
          Add box
        </button>
        <button
          type="button"
          disabled={!active}
          onClick={() => plugin?.clearBoxes()}
        >
          Clear boxes
        </button>
      </div>
      {active && (
        <form
          className="controls"
          onSubmit={(event) => {
            event.preventDefault();
            const box = plugin?.getBoxes().find((b) => b.id === active.id);
            if (!box) return;
            const values = new FormData(event.currentTarget);
            for (const key of ['x', 'y', 'w', 'h'] as const)
              box[key] = Number(values.get(key));
            plot.current?.refresh();
            update({ ...box });
          }}
        >
          <label>
            Box
            <select
              value={active.id}
              onChange={(event) => setSelected(event.target.value)}
            >
              {boxes.map((box, i) => (
                <option key={box.id} value={box.id}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          {(['x', 'y', 'w', 'h'] as const).map((key) => (
            <label key={key}>
              {{ x: 'X', y: 'Y', w: 'Width', h: 'Height' }[key]}
              <input
                key={`${active.id}:${active[key]}`}
                type="number"
                name={key}
                required
                step="any"
                min={key === 'x' || key === 'y' ? 0 : 1}
                max="128"
                defaultValue={active[key]}
              />
            </label>
          ))}
          <button type="submit">Apply</button>
        </form>
      )}
    </section>
  );
});

export default function App() {
  const [frames] = useState(() => [createFrame(), createFrame()]);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const current = frames[tick % 2];
  const next = frames[(tick + 1) % 2];

  useEffect(() => {
    if (paused) return;
    // Fill the inactive buffer so the plot always receives a new reference.
    const frame = requestAnimationFrame(() => {
      next.raster.set(current.raster.subarray(next.samples.length));
      for (let i = 0; i < next.samples.length; i++)
        next.samples[i] = Math.random();
      setTick((t) => t + 1);
    });
    return () => cancelAnimationFrame(frame);
  }, [current, next, paused]);

  return (
    <main>
      <header>
        <h1>react-sigplot</h1>
        <button type="button" onClick={() => setPaused(!paused)}>
          {paused ? 'Resume' : 'Pause'}
        </button>
      </header>
      <div className="plots">
        <SigPlot options={PLOT_OPTIONS} height={Math.max(200, 300 - tick)}>
          <ArrayLayer data={current.samples} />
        </SigPlot>
        <SigPlot>
          <ArrayLayer options={RASTER_HEADER} data={current.raster} />
        </SigPlot>
        <SigPlot>
          <PipeLayer options={PIPE_HEADER} data={current.samples} />
        </SigPlot>
        <Penny width={Math.min(350, 300 + tick)} />
      </div>
    </main>
  );
}
