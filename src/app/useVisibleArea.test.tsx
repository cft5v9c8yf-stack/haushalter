// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useVisibleArea } from './useVisibleArea';

afterEach(cleanup);

/** A stand-in for the visual viewport: iOS shrinks it when the keyboard opens. */
class FakeViewport extends EventTarget {
  offsetTop = 0;
  height = 800;
  open(height: number, offsetTop: number) {
    this.height = height;
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event('resize'));
  }
}

function Layer({ win }: { win: Window }) {
  const ref = useRef<HTMLDivElement>(null);
  useVisibleArea(ref, win);
  return <div ref={ref} data-testid="layer" />;
}

describe('a sheet and the keyboard', () => {
  it('keeps the layer in the visible part of the screen', () => {
    const vv = new FakeViewport();
    const win = Object.create(window, { visualViewport: { value: vv } }) as Window;
    const { getByTestId } = render(<Layer win={win} />);
    const layer = getByTestId('layer');
    expect(layer.style.height).toBe('800px');
    vv.open(460, 120);
    expect(layer.style.top).toBe('120px');
    expect(layer.style.height).toBe('460px');
    expect(layer.style.bottom).toBe('auto');
  });

  it('leaves the layer alone where there is no visual viewport', () => {
    const win = Object.create(window, { visualViewport: { value: null } }) as Window;
    const { getByTestId } = render(<Layer win={win} />);
    expect(getByTestId('layer').style.height).toBe('');
  });
});
