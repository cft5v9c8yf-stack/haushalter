import { describe, expect, it } from 'vitest';
import pkg from '../../package.json' with { type: 'json' };
import { CHANGELOG } from './changelog';

describe('changelog', () => {
  it('begins with the version of package.json', () => {
    expect(CHANGELOG[0]!.version).toBe(pkg.version);
  });
  it('is ordered newest first, without doubles', () => {
    const v = CHANGELOG.map((r) => r.version.split('.').map(Number));
    for (let i = 1; i < v.length; i++) {
      const [a, b] = [v[i - 1]!, v[i]!];
      const newer = a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
      expect(newer).toBeGreaterThan(0);
    }
  });
  it('speaks without emojis and without exclamation', () => {
    for (const r of CHANGELOG)
      for (const c of r.changes) {
        expect(c.text).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(c.text).not.toContain('!');
      }
  });
});
