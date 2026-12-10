import { RouterProvider } from 'react-router';
import { StoreProvider } from '../data/StoreContext';
import { DemoSeed } from '../demo/DemoSeed';
import { router } from './router';
import { ToastProvider } from './Toast';

export function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        {import.meta.env.MODE === 'demo' ? (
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
