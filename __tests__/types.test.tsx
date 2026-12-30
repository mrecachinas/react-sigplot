// Checked by `npm run typecheck`: each @ts-expect-error must stay an error.
import { expectTypeOf, it } from 'vitest';
import type {
  DataHeader,
  LayerOptions,
  MtagEvent,
  Plot,
  PlotEventHandler,
  PlotOptions,
  PlotPlugin,
} from '../src';
import { ArrayLayer, LayerPlugin, SigPlot } from '../src';

it('types known options and allows unlisted ones', () => {
  const plot: PlotOptions = {
    autol: 100,
    cmode: 'MA',
    rubberbox_action: 'select',
    xlab: 'Hz',
    xlabel: (units) => `units ${units}`,
    some_future_option: true,
  };
  // @ts-expect-error rubberbox_action is 'zoom' | 'select' | null
  const badAction: PlotOptions = { rubberbox_action: 'box' };
  // @ts-expect-error autox is 0 | 1 | 2 | 3
  const badAutox: PlotOptions = { autox: 4 };

  const header: DataHeader = { type: 2000, subsize: 1024, format: 'CF' };
  // @ts-expect-error subsize is a number
  const badHeader: DataHeader = { subsize: '1024' };

  const layer: LayerOptions = { name: 'signal', drawmode: 'falling' };
  // @ts-expect-error drawmode is a fixed set of modes
  const badLayer: LayerOptions = { drawmode: 'sideways' };

  expectTypeOf<PlotEventHandler<'mtag'>>()
    .parameter(0)
    .toEqualTypeOf<MtagEvent>();
  expectTypeOf<PlotEventHandler<'zoom'>>().parameter(0).toEqualTypeOf<Event>();

  const usePlotApi = (instance: Plot) => {
    instance.zoom({ x: 0, y: 1 }, { x: 1, y: 0 });
    instance.unzoom();
    instance.rescale();
    instance.redraw();
  };

  void [
    usePlotApi,
    plot,
    badAction,
    badAutox,
    header,
    badHeader,
    layer,
    badLayer,
  ];
  void (
    <SigPlot options={{ nogrid: true }} onMtag={(e) => e.w}>
      <ArrayLayer data={[1]} layerOptions={{ thick: -1 }} />
      <ArrayLayer data={[new Float32Array(2), new Float32Array(2)]} />
    </SigPlot>
  );
});

it('rejects plot-level plugins in a LayerPlugin', () => {
  const plugin = {} as PlotPlugin;
  // @ts-expect-error PlotPlugin.init takes a plot and a canvas
  void (<LayerPlugin plugin={plugin} />);
});
