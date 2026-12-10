import { describe, expect, it } from 'vitest';
import { euro, formatEuro, formatEuroShort, formatEuroWhole, parseEuro, toInputValue } from './money';

const N = ' ';

describe('formatEuro', () => {
  it('writes German amounts', () => {
    expect(formatEuro(123456)).toBe(`1.234,56${N}€`);
    expect(formatEuro(0)).toBe(`0,00${N}€`);
    expect(formatEuro(5)).toBe(`0,05${N}€`);
    expect(formatEuro(-550)).toBe(`−5,50${N}€`);
    expect(formatEuro(351200)).toBe(`3.512,00${N}€`);
    expect(formatEuro(100000000)).toBe(`1.000.000,00${N}€`);
    expect(formatEuro(15000, { sign: true })).toBe(`+150,00${N}€`);
  });
  it('rounds to whole euros where asked', () => {
    expect(formatEuroWhole(9164)).toBe(`92${N}€`);
    expect(formatEuroWhole(140000)).toBe(`1.400${N}€`);
    expect(formatEuroWhole(-30)).toBe(`0${N}€`);
    expect(formatEuroShort(30000)).toBe(`300${N}€`);
    expect(formatEuroShort(2380)).toBe(`23,80${N}€`);
  });
  it('refuses fractions of a cent', () => {
    expect(() => formatEuro(1.5)).toThrow();
  });
});

describe('parseEuro', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234.56', 123456],
    ['1.234', 123400],
    ['23,80 €', 2380],
    [' 0,05 ', 5],
    [',5', 50],
    ['4.651,50', 465150],
  ])('reads %s', (input, cents) => expect(parseEuro(input)).toBe(cents));

  it.each(['', 'abc', '12,345', '1,2,3', '12.3.4', '-5', '1.23.456'])('refuses %s', (input) => expect(parseEuro(input)).toBeNull());

  it('reads negative amounts only where allowed', () => {
    expect(parseEuro('-5,50', { allowNegative: true })).toBe(-550);
    expect(parseEuro('−5,50', { allowNegative: true })).toBe(-550);
  });

  it('writes values for fields that read back the same', () => {
    for (const c of [0, 5, 2380, 123456, -550]) expect(parseEuro(toInputValue(c), { allowNegative: true })).toBe(c);
  });

  it('turns euros into whole cents without float errors', () => {
    expect(euro(1680.6)).toBe(168060);
    expect(euro(0.1 + 0.2)).toBe(30);
    expect(euro(4651.5)).toBe(465150);
  });
});
