import { fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../example/App';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('loads sigplot on demand and starts paused with reduced motion', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {});
  const { container, getByRole } = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const trace = container.querySelector<HTMLElement>('.plots > div');
  await waitFor(() => expect(trace?.querySelector('canvas')).not.toBeNull(), {
    timeout: 5000,
  });
  expect(trace?.style.height).toBe('300px');
  fireEvent.click(getByRole('button', { name: 'Resume' }));
  await waitFor(() => expect(trace?.style.height).not.toBe('300px'));
});
