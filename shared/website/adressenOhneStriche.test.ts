import { describe, expect, it } from 'vitest';
import { markdownZuHtml } from './markdown';
import { istErlaubteAdresse } from './modell';

describe('Adressen ohne // auf der Website', () => {
  it('Gespeichertes bleibt gültig (sonst wäre die Seite unlesbar), javascript: weiterhin nicht', () => {
    expect(istErlaubteAdresse('https:gemeinde.de')).toBe(true);
    expect(istErlaubteAdresse('javascript:alert(1)')).toBe(false);
  });

  it('wird mit // ausgegeben, nicht relativ', () => {
    expect(markdownZuHtml('[a](https:gemeinde.de)')).toContain('href="https://gemeinde.de/"');
  });
});
