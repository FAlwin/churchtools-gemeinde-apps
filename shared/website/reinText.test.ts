// @vitest-environment jsdom
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { describe, expect, it } from 'vitest';
import { reinTextZuHtml } from './reinText';

/** Die Links der Ausgabe als `[Adresse, Text]` – gelesen vom echten HTML-Parser, nicht per Muster. */
function links(html: string): [string | null, string | null][] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return [...doc.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.textContent]);
}

describe('reinTextZuHtml – Absätze und Umbrüche', () => {
  it('Leerzeilen trennen Absätze, einzelne Zeilenumbrüche werden <br>', () => {
    expect(reinTextZuHtml('Liebe Gemeinde,\n\nam Samstag.\nBis dann!')).toBe(
      '<p>Liebe Gemeinde,</p><p>am Samstag.<br>Bis dann!</p>',
    );
  });

  it('\\r\\n und \\r gelten wie \\n; mehrere Leerzeilen und Leerraum drumherum ergeben keine leeren Absätze', () => {
    expect(reinTextZuHtml('a\r\n\r\n\r\nb\r\nc')).toBe('<p>a</p><p>b<br>c</p>');
    expect(reinTextZuHtml('\n\n  a  \n \t \n\n')).toBe('<p>a</p>');
    expect(reinTextZuHtml('   \n  ')).toBe('');
    expect(reinTextZuHtml('')).toBe('');
  });

  it('kein Markdown: Sternchen, Rauten, eckige Klammern und Listenstriche bleiben, wie sie sind', () => {
    const html = reinTextZuHtml(
      '**fett** und _schräg_\n# Überschrift\n- Punkt\n[Text](https://a.de)',
    );
    expect(html).not.toMatch(/<(strong|em|h1|ul|li)\b/);
    expect(html).toContain('**fett** und _schräg_');
    expect(html).toContain('# Überschrift');
    expect(html).toContain('- Punkt');
    // Die Adresse in der Klammer wird trotzdem erkannt – aber das Markdown-Muster ist keins.
    expect(html).toContain('[Text](');
  });

  it('alles wird geschützt: Tags und Anführungszeichen aus dem Text bleiben Text', () => {
    const html = reinTextZuHtml('<script>alert(1)</script> "a" & b');
    expect(html).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt; "a" &amp; b</p>');
  });
});

describe('reinTextZuHtml – Adressen', () => {
  it('http und https werden zum Link, Groß-/Kleinschreibung egal, mit rel="noopener"', () => {
    const html = reinTextZuHtml('Siehe https://beispiel.de/a und HTTP://Beispiel.de/B.');
    expect(links(html)).toEqual([
      ['https://beispiel.de/a', 'https://beispiel.de/a'],
      ['HTTP://Beispiel.de/B', 'HTTP://Beispiel.de/B'],
    ]);
    expect(html).toContain('rel="noopener"');
  });

  it('Satzzeichen am Ende gehören nicht zur Adresse', () => {
    for (const z of ['.', ',', ';', ':', '!', '?', '"', '“', '”', '.”', '?!']) {
      const html = reinTextZuHtml(`Mehr unter https://beispiel.de/seite${z} Danke`);
      expect(links(html), z).toEqual([['https://beispiel.de/seite', 'https://beispiel.de/seite']]);
      // Das Zeichen steht weiter im Text, nur nicht im Link.
      expect(html, z).toContain(`</a>${z} Danke`);
    }
  });

  it('eine schließende Klammer gehört nur dazu, wenn die Adresse selbst eine öffnende hat', () => {
    expect(links(reinTextZuHtml('(siehe https://beispiel.de/a)'))).toEqual([
      ['https://beispiel.de/a', 'https://beispiel.de/a'],
    ]);
    expect(links(reinTextZuHtml('https://beispiel.de/wiki/Kreis_(Geometrie)'))).toEqual([
      ['https://beispiel.de/wiki/Kreis_(Geometrie)', 'https://beispiel.de/wiki/Kreis_(Geometrie)'],
    ]);
    expect(links(reinTextZuHtml('(https://beispiel.de/wiki/Kreis_(Geometrie))'))).toEqual([
      ['https://beispiel.de/wiki/Kreis_(Geometrie)', 'https://beispiel.de/wiki/Kreis_(Geometrie)'],
    ]);
  });

  it('das & in der Adresse stimmt: im Attribut &amp;, als Wert wieder &', () => {
    const html = reinTextZuHtml('https://beispiel.de/s?a=1&b=2&c=3');
    expect(html).toContain('href="https://beispiel.de/s?a=1&amp;b=2&amp;c=3"');
    expect(links(html)).toEqual([
      ['https://beispiel.de/s?a=1&b=2&c=3', 'https://beispiel.de/s?a=1&b=2&c=3'],
    ]);
  });

  it('javascript:, data: und Adressen ohne http(s) werden nie zum Link', () => {
    for (const t of [
      'javascript:alert(1)',
      'data:text/html,hi',
      'mailto:a@b.de',
      'ftp://a.de/x',
      '//a.de',
      'www.beispiel.de',
    ]) {
      const html = reinTextZuHtml(`Klick ${t} hier`);
      expect(links(html), t).toEqual([]);
      expect(html, t).toContain(`Klick ${t.replace(/&/g, '&amp;')} hier`);
    }
    // Auch mitten in einer Adresse: nur der http-Teil ist ein Link.
    expect(links(reinTextZuHtml('javascript:alert(1)//https://beispiel.de/x'))).toEqual([
      ['https://beispiel.de/x', 'https://beispiel.de/x'],
    ]);
  });

  it('eine Adresse mit Anführungszeichen oder spitzen Klammern bricht nicht aus dem Attribut aus', () => {
    const html = reinTextZuHtml('https://beispiel.de/"><img src=x onerror=alert(1)>');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('img').length).toBe(0);
    expect(doc.querySelectorAll('[onerror]').length).toBe(0);
  });

  it('mehrere Adressen in einer Zeile und über mehrere Zeilen', () => {
    const html = reinTextZuHtml('https://a.de, https://b.de\nund https://c.de.');
    expect(links(html).map(([h]) => h)).toEqual(['https://a.de', 'https://b.de', 'https://c.de']);
  });
});
