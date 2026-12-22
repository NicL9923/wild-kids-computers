// @vitest-environment jsdom
import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HOME_PATH } from '../app/paths.ts';
import { ExitControl } from './ShellControls.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

afterEach(cleanup);

async function renderExit() {
  // The same exit stays on screen, as the next screen's exit sits under the pointer.
  const root = createRootRoute({
    component: () => (
      <>
        <ExitControl to={HOME_PATH} label={controls.backToMeadow} />
        <Outlet />
      </>
    ),
    notFoundComponent: () => null,
  });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ['/start'] }) });
  render(<RouterProvider router={router} />);
  const exit = await screen.findByRole('button', { name: controls.backToMeadow.text });
  return { exit, path: () => router.state.location.pathname };
}

describe('the exit control', () => {
  it.each([
    ['a click', 1],
    ['the keyboard', 0],
  ])('leaves on %s', async (_how, detail) => {
    const { exit, path } = await renderExit();
    fireEvent.click(exit, { detail });
    await waitFor(() => expect(path()).toBe(HOME_PATH));
  });

  it('does not leave a second screen on the second half of a double click', async () => {
    const { exit, path } = await renderExit();
    fireEvent.click(exit, { detail: 2 });
    fireEvent.click(exit, { detail: 3 });
    await Promise.resolve();
    expect(path()).toBe('/start');
  });
});
