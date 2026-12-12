// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCROLL_REST, useScrollAside } from './useScrollAside';

function Probe() {
  useScrollAside();
  return null;
}

const scrollTo = (y: number) => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  window.dispatchEvent(new Event('scroll'));
};

afterEach(() => vi.useRealTimers());

describe('the bar while scrolling', () => {
  it('steps aside while the page moves and comes back when it rests', () => {
    vi.useFakeTimers();
    render(<Probe />);
    const root = document.documentElement;
    scrollTo(0);
    scrollTo(5);
    expect(root.classList.contains('is-scrolling')).toBe(false);
    scrollTo(40);
    expect(root.classList.contains('is-scrolling')).toBe(true);
    vi.advanceTimersByTime(SCROLL_REST - 50);
    scrollTo(80);
    vi.advanceTimersByTime(SCROLL_REST - 50);
    expect(root.classList.contains('is-scrolling')).toBe(true);
    vi.advanceTimersByTime(60);
    expect(root.classList.contains('is-scrolling')).toBe(false);
  });
});
