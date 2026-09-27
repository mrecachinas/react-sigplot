import { useEffect, useState } from 'react';
import { ArrayLayer, BoxesPlugin, HrefLayer, PipeLayer, SigPlot } from '../src';

// Options are compared by reference, so keep them stable between renders
const PLOT_OPTIONS = { autol: 1 };
const RASTER_HEADER = { type: 2000, subsize: 100 };
const PIPE_HEADER = { type: 2000, subsize: 1000 };
const HREF = 'https://sigplot.lgsinnovations.com/dat/penny.prm';
const BOX_OPTIONS = {
  enableSelect: true,
  enableMove: true,
  enableResize: true,
  fill: true,
};

export default function App() {
  const [rasterData, setRasterData] = useState<number[]>([]);
  const [rasterData2D, setRasterData2D] = useState<number[][]>([]);
  const [width, setWidth] = useState(300);
  const [height, setHeight] = useState(300);

  useEffect(() => {
    const interval = setInterval(() => {
      const random: number[] = [];
      const random2D: number[][] = [];
      for (let i = 0; i < 1000; i += 1) {
        random.push(Math.random());
        const tmp: number[] = [];
        for (let j = 0; j < 100; j += 1) {
          tmp.push(Math.random());
        }
        random2D.push(tmp);
      }
      setRasterData(random);
      setRasterData2D(random2D);
      setWidth((w) => (w > 350 ? w : w + 1));
      setHeight((h) => (h < 200 ? h : h - 1));
    }, 16);

    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <SigPlot options={PLOT_OPTIONS} height={height}>
        <ArrayLayer data={rasterData} />
      </SigPlot>
      <SigPlot>
        <ArrayLayer options={RASTER_HEADER} data={rasterData2D} />
      </SigPlot>
      <SigPlot>
        <PipeLayer options={PIPE_HEADER} data={rasterData} />
      </SigPlot>
      <SigPlot width={width}>
        <HrefLayer href={HREF} />
        <BoxesPlugin options={BOX_OPTIONS} addOnMtag />
      </SigPlot>
      <p style={{ color: '#aaa', textAlign: 'center' }}>
        Ctrl/⌘-drag on the penny to draw a box, then drag it to move or resize.
      </p>
    </div>
  );
}
