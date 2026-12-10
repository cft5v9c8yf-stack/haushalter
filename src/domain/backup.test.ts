import { describe, expect, it } from 'vitest';
import { BACKUP_FORMAT, makeBackup, readBackup } from './backup';
import { exampleDecember10 } from './example';

describe('backup', () => {
  it('reads back exactly what was saved', () => {
    const h = exampleDecember10();
    const text = JSON.stringify(makeBackup(h, '2026-12-10T10:00:00Z', '0.1.0'));
    expect(readBackup(text)).toEqual(h);
  });
  it('keeps its format name', () => {
    expect(BACKUP_FORMAT).toBe('haushalter');
  });
  it('refuses other files with a sentence for the user', () => {
    expect(() => readBackup('nicht json')).toThrow('keine Sicherung');
    expect(() => readBackup('{"format":"tagzeiten"}')).toThrow('keine Sicherung');
    expect(() => readBackup('{"format":"haushalter","version":99,"data":{}}')).toThrow('neueren');
    const h = exampleDecember10();
    const broken = makeBackup(h, 'x', '0.1.0');
    (broken.data.bookings[0] as unknown as Record<string, unknown>).amount = 1.5;
    expect(() => readBackup(JSON.stringify(broken))).toThrow('beschädigt');
  });
});
