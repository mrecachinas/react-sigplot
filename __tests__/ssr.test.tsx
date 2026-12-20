// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ArrayLayer, BoxesPlugin, SigPlot } from '../src';

it('renders the sized container without loading sigplot on the server', () => {
  const html = renderToString(
    <SigPlot width={420}>
      <ArrayLayer data={[1, 2]} />
      <BoxesPlugin />
    </SigPlot>,
  );
  expect(html).toContain('width:420px');
  expect(html).not.toContain('<canvas');
});
