import { RouterProvider } from 'react-router';
import { StoreProvider } from '../data/StoreContext';
import { DemoSeed } from '../demo/DemoSeed';
import { router } from './router';
import { ToastProvider } from './Toast';
import { SHOWS_EXAMPLE } from './preview';

export function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        {SHOWS_EXAMPLE ? (
          <DemoSeed>
            <RouterProvider router={router} />
          </DemoSeed>
        ) : (
          <RouterProvider router={router} />
        )}
      </StoreProvider>
    </ToastProvider>
  );
}
