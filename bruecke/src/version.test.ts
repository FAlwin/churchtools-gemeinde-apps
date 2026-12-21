import { describe, expect, it } from 'vitest';
import { VERSION, versionAus } from './version';

describe('Version der Brücke (A17-6b)', () => {
  it('die fest eingesetzte Version gewinnt – package.json wird dann gar nicht gelesen', () => {
    let gelesen = 0;
    expect(versionAus('1.2.3-rc1', () => (gelesen++, '0.1.0'))).toBe('1.2.3-rc1');
    expect(gelesen).toBe(0);
  });

  it('ohne fest eingesetzte Version (Start aus dem Repo): aus package.json', () => {
    expect(versionAus(undefined, () => '0.1.0')).toBe('0.1.0');
    expect(versionAus('', () => '0.1.0')).toBe('0.1.0');
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
