import { describe, expect, it } from 'vitest';
import {
  adresseGueltig,
  hinweisLinks,
  hinweisTeile,
  linkEntfernen,
  linkSetzen,
} from './hinweisLinks';

/** F5b – Links in Hinweistexten (Klick-Runde 6, Entwurf f5b-links-v1, Variante A). */

const TEXT = 'Bitte lies die Anmeldebedingungen und das Schutzkonzept.';

describe('Links in Hinweistexten (F5b)', () => {
  it('zerlegt Text und Links – auch mehrere', () => {
    const t =
      'Lies die [Bedingungen](https://ac-zeltlager.de/b) und das [Konzept](https://ecg-donrath.de/k).';
    expect(hinweisTeile(t)).toEqual([
      { art: 'text', text: 'Lies die ' },
      { art: 'link', text: 'Bedingungen', adresse: 'https://ac-zeltlager.de/b' },
      { art: 'text', text: ' und das ' },
      { art: 'link', text: 'Konzept', adresse: 'https://ecg-donrath.de/k' },
      { art: 'text', text: '.' },
    ]);
  });

  it('ohne Link: ein Stück Text, leer: nichts', () => {
    expect(hinweisTeile(TEXT)).toEqual([{ art: 'text', text: TEXT }]);
    expect(hinweisTeile('')).toEqual([]);
  });

  it('nur https wird ein Link – http, javascript: und Adressen ohne Rechnernamen bleiben Text', () => {
    for (const a of [
      'http://ecg-donrath.de',
      'javascript:alert(1)',
      'https://localhost',
      'https://x y.de',
    ])
      expect(hinweisTeile(`[hier](${a})`).every((t) => t.art === 'text')).toBe(true);
    expect(adresseGueltig(' https://ecg-donrath.de/anmeldung?x=1 ')).toBe(true);
    expect(adresseGueltig('https://ecg-donrath.de)')).toBe(false);
  });

  it('Link setzen über die Markierung; der Linktext verliert ] und Zeilenumbrüche', () => {
    const von = TEXT.indexOf('Anmeldebedingungen');
    expect(
      linkSetzen(TEXT, von, von + 18, 'Anmeldebedingungen', ' https://ac-zeltlager.de/b '),
    ).toBe('Bitte lies die [Anmeldebedingungen](https://ac-zeltlager.de/b) und das Schutzkonzept.');
    expect(linkSetzen('x', 0, 1, 'a]b\nc', 'https://a.de')).toBe('[a b c](https://a.de)');
  });

  it('ungültige Adresse oder leerer Text: kein Link (null)', () => {
    expect(linkSetzen(TEXT, 0, 5, 'Bitte', 'http://a.de')).toBeNull();
    expect(linkSetzen(TEXT, 0, 5, '  ', 'https://a.de')).toBeNull();
  });

  it('ändern ersetzt den vorhandenen Link, entfernen lässt den Text stehen', () => {
    const t = 'Siehe [hier](https://a.de) bitte.';
    const [l] = hinweisLinks(t);
    expect(l).toEqual({ von: 6, bis: 26, text: 'hier', adresse: 'https://a.de' });
    expect(linkSetzen(t, l.von, l.bis, 'dort', 'https://b.de')).toBe(
      'Siehe [dort](https://b.de) bitte.',
    );
    expect(linkEntfernen(t, l)).toBe('Siehe hier bitte.');
  });

  it('nackte Adresse wird ein Link – Linktext ist die Adresse (E82)', () => {
    expect(hinweisTeile('Mehr unter https://ac-zeltlager.de/info bitte lesen')).toEqual([
      { art: 'text', text: 'Mehr unter ' },
      {
        art: 'link',
        text: 'https://ac-zeltlager.de/info',
        adresse: 'https://ac-zeltlager.de/info',
      },
      { art: 'text', text: ' bitte lesen' },
    ]);
  });

  it('Satzzeichen am Ende und eine Satz-Klammer gehören nicht zur Adresse', () => {
    for (const ende of ['.', ',', ';', ':', '!', '?', '.)', ')']) {
      const t = `Siehe (https://ecg-donrath.de/k${ende}`;
      const link = hinweisTeile(t).find((x) => x.art === 'link');
      expect(link).toEqual({
        art: 'link',
        text: 'https://ecg-donrath.de/k',
        adresse: 'https://ecg-donrath.de/k',
      });
    }
    expect(hinweisTeile('Ende: https://ecg-donrath.de/k.')).toEqual([
      { art: 'text', text: 'Ende: ' },
      { art: 'link', text: 'https://ecg-donrath.de/k', adresse: 'https://ecg-donrath.de/k' },
      { art: 'text', text: '.' },
    ]);
  });

  it('nackte Adresse neben einem [Text](Adresse)-Link: beide Links, der geklammerte nicht doppelt', () => {
    const t = 'Lies [Bedingungen](https://a.de/b) oder https://c.de/d, danke.';
    expect(hinweisTeile(t)).toEqual([
      { art: 'text', text: 'Lies ' },
      { art: 'link', text: 'Bedingungen', adresse: 'https://a.de/b' },
      { art: 'text', text: ' oder ' },
      { art: 'link', text: 'https://c.de/d', adresse: 'https://c.de/d' },
      { art: 'text', text: ', danke.' },
    ]);
  });

  it('http: und javascript: bleiben Text; https ohne Rechnername auch', () => {
    for (const t of ['http://a.de/x', 'javascript:alert(1)', 'siehe https://localhost/x']) {
      expect(hinweisTeile(t)).toEqual([{ art: 'text', text: t }]);
    }
  });

  it('„ändern/entfernen“ sehen nackte Adressen nicht – nur [..](..)-Links', () => {
    const t = 'https://a.de/x und [B](https://b.de/y)';
    expect(hinweisLinks(t)).toEqual([{ von: 19, bis: 38, text: 'B', adresse: 'https://b.de/y' }]);
  });
});
