// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { PotTile } from './PotTile';

afterEach(cleanup);

const show = (rest: number, budget: number) =>
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <PotTile to="/toepfe/a" name="Haushalt" rest={rest} budget={budget} /> }])} />).container;

describe('PotTile', () => {
  it('is filled as far as money is still in the pot', () => {
    const c = show(10300, 15000);
    expect((c.querySelector('.pot-tile-fill') as HTMLElement).style.height).toBe('68.7%');
    expect(c.textContent).toMatch(/103.€von 150.€/);
    expect(c.querySelector('a')!.getAttribute('href')).toBe('/toepfe/a');
  });

  it('over the plan is empty and says by how much, without red', () => {
    const c = show(-1200, 28000);
    expect(c.querySelector('.pot-tile-fill')).toBeNull();
    expect(c.textContent).toMatch(/0.€12.€ über dem Plan/);
    expect(c.querySelector('.over')).toBeNull();
  });
});
