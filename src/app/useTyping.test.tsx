// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useTyping } from './useTyping';

function Page() {
  useTyping();
  const [open, setOpen] = useState(true);
  return (
    <>
      {open && <input aria-label="Name" />}
      <button type="button" onClick={() => setOpen(false)}>
        Schließen
      </button>
    </>
  );
}

afterEach(cleanup);

describe('the bar while typing', () => {
  it('comes back when the field disappears with its window', async () => {
    const { getByLabelText, getByText } = render(<Page />);
    const root = document.documentElement;
    act(() => getByLabelText('Name').focus());
    expect(root.classList.contains('is-typing')).toBe(true);
    // A tap on X closes the sheet while the field still holds the focus.
    act(() => getByText('Schließen').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(root.classList.contains('is-typing')).toBe(false);
  });
});
