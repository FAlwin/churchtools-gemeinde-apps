import { describe, expect, it } from 'vitest';
import { markdownZuHtml } from './markdown';
import { einstellungenAlsText, einstellungenAusText, istErlaubteAdresse } from './modell';
import { renderBaustein } from './render';
import { baustein, einstellungen, kontext } from './website.testdaten';

describe('Adressen ohne // auf der Website', () => {
  it('Gespeichertes bleibt gültig (sonst wäre die Seite unlesbar), javascript: weiterhin nicht', () => {
    expect(istErlaubteAdresse('https:gemeinde.de')).toBe(true);
    expect(istErlaubteAdresse('javascript:alert(1)')).toBe(false);
  });

  it('wird mit // ausgegeben, nicht relativ', () => {
    expect(markdownZuHtml('[a](https:gemeinde.de)')).toContain('href="https://gemeinde.de/"');
  });
});

describe('Ausgabe und Einstellungen', () => {
  const ohne = 'https:gemeinde.de';
  const mit = 'href="https://gemeinde.de/"';

  it('Knopf', () => {
    const knopf = baustein('knoepfe', {
      knoepfe: [{ text: 'Los', ziel: { art: 'extern', url: ohne }, art: 'haupt' }],
    });
    expect(renderBaustein(knopf, kontext())).toContain(mit);
  });

  it('Video-Adresse', () => {
    const video = { id: 'v', titel: 'Live', datum: '2026-05-03T08:00:00Z', adresse: ohne };
    const k = kontext({ livestream: { aktuell: video, archiv: [] } });
    expect(renderBaustein(baustein('livestream', { zeigen: 'stream' }), k)).toContain(mit);
  });

  it('Kontaktformular: die Einstellungen bleiben lesbar, das Ziel bekommt die Striche', () => {
    const e = einstellungen({ kontaktAdresse: ohne });
    expect(einstellungenAusText(einstellungenAlsText(e)).ok).toBe(true);
    expect(renderBaustein(baustein('kontaktformular'), kontext({ einstellungen: e }))).toContain(
      'action="https://gemeinde.de/"',
    );
  });
});
