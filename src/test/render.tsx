import 'fake-indexeddb/auto';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ToastProvider } from '../app/Toast';
import { HaushalterDB, replaceAll } from '../data/db';
import { StoreProvider } from '../data/StoreContext';
import type { Household } from '../domain/model';
import type { ReactNode } from 'react';

let n = 0;

/** Renders a page with a household in a fresh database, at a path. */
export async function renderPage(h: Household | undefined, path: string, routes: { path: string; element: ReactNode }[]) {
  const db = new HaushalterDB(`test-${n++}`);
  if (h) await replaceAll(db, h);
  const router = createMemoryRouter(
    [...routes, { path: '*', element: <p>Andere Seite</p> }],
    { initialEntries: [path] },
  );
  const utils = render(
    <ToastProvider>
      <StoreProvider db={db}>
        <RouterProvider router={router} />
      </StoreProvider>
    </ToastProvider>,
  );
  return { ...utils, db, router };
}
