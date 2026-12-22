import { memo, useEffect, useState } from 'react';
import { ArrayLayer, BoxesPlugin, HrefLayer, PipeLayer, SigPlot } from '../src';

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
  return (
    <section aria-label="Penny image">
      <SigPlot width={width} styles={{ maxWidth: '100%' }}>
        <HrefLayer href={HREF} />
        <BoxesPlugin options={BOX_OPTIONS} addOnMtag />
      </SigPlot>
      <p>Ctrl/⌘-drag on the penny to draw a box.</p>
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
