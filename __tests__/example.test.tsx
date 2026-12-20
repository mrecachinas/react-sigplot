import { fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../example/App';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('loads on demand, respects reduced motion and lets users edit boxes without dragging', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {});
  const { container, getByRole, getByLabelText, queryByLabelText, unmount } =
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  const button = (name: string) => getByRole('button', { name });
  expect(button('Resume')).toBeDefined();
  await waitFor(() =>
    expect(button('Add box').hasAttribute('disabled')).toBe(false),
  );
  fireEvent.click(button('Resume'));
  const trace = container.querySelector<HTMLElement>('.plots > div');
  await waitFor(() => expect(trace?.style.height).not.toBe('300px'));
  fireEvent.click(button('Pause'));
  fireEvent.click(button('Add box'));
  fireEvent.change(getByLabelText('Width'), { target: { value: '20' } });
  fireEvent.click(button('Apply'));
  fireEvent.click(button('Add box'));
  const select = getByLabelText('Box') as HTMLSelectElement;
  fireEvent.change(select, { target: { value: select.options[0].value } });
  expect((getByLabelText('Width') as HTMLInputElement).value).toBe('20');
  fireEvent.click(button('Clear boxes'));
  expect(queryByLabelText('Box')).toBeNull();
  unmount();
});
