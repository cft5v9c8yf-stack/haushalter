// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PotLine } from './PotLine';

afterEach(cleanup);
const plain = (s: string | null) => (s ?? '').replace(/ /g, ' ');

describe('Topf in einer Zeile', () => {
  it('shows what is left of the sum', () => {
    const { container } = render(<PotLine name="Lebensmittel" rest={28800} budget={90000} />);
    expect(plain(container.textContent)).toBe('Lebensmittel288 € von 900 €');
  });

  it('over the plan: what was spent of the sum, and in grey how much over', () => {
    const { container } = render(<PotLine name="Haushalt" rest={-1000} budget={15000} />);
    expect(plain(container.querySelector('.pot-line-amount')!.textContent)).toBe('160 € ausgegeben von 150 €');
    const note = container.querySelector('.pot-line-note')!;
    expect(plain(note.textContent)).toBe('10 € über dem Plan');
    expect(note.classList.contains('over')).toBe(true);
  });
});
