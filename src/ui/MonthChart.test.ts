import { describe, expect, it } from 'vitest';
import { niceSteps } from './MonthChart';

describe('the axis of the month chart', () => {
  it('ends on a clean number in about four steps, in whole euros', () => {
    expect(niceSteps(4950)).toEqual({ step: 2000, top: 6000 });
    expect(niceSteps(39910)).toEqual({ step: 10000, top: 40000 });
    expect(niceSteps(123456)).toEqual({ step: 50000, top: 150000 });
    expect(niceSteps(0)).toEqual({ step: 10000, top: 10000 });
    expect(niceSteps(80)).toEqual({ step: 100, top: 100 });
  });
});
