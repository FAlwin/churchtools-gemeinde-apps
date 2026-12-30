// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEITE_HTML, SEITE_JS } from './inhalt';

const ADRESSE = 'https://test-ecg-donrath.church.tools';
const PASSWORT = 'Merk-Passwort';
const NAME = '<b>Gemeinde</b> Musterstadt';

/** Die Brücke kennt keine Browser-Typen (sie läuft in Node) – hier nur das, was der Test braucht. */
interface Element {
  value: string;
  textContent: string;
  innerHTML: string;
  disabled: boolean;
  hasAttribute(n: string): boolean;
  setAttribute(n: string, w: string): void;
  removeAttribute(n: string): void;
  dispatchEvent(e: Event): boolean;
  click(): void;
  showModal: () => void;
  close: () => void;
}
const { document } = globalThis as unknown as {
  document: {
    documentElement: Element;
    getElementById(id: string): Element;
    querySelector(s: string): Element;
    querySelectorAll(s: string): Iterable<Element>;
    addEventListener(art: string, f: () => void): void;
  };
};

const el = (id: string) => document.getElementById(id);
const absenden = (id: string) =>
  el(id).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
const ruhe = () => new Promise((ok) => setTimeout(ok, 0));

let gesendet: { pfad: string; rumpf: string }[];
let pruefen: Record<string, unknown>;

/** Die echte Seite mit ihrem echten Skript, dahinter eine nachgebaute Brücke. */
beforeEach(async () => {
  gesendet = [];
  pruefen = { art: 'frage', name: NAME, adresse: ADRESSE, bestaetigung: 'k1' };
  document.documentElement.innerHTML = SEITE_HTML.replace(/<script[^>]*><\/script>/, '');
  // jsdom kennt `showModal`/`close` nicht.
  for (const d of document.querySelectorAll('dialog')) {
    d.showModal = () => d.setAttribute('open', '');
    d.close = () => {
      d.removeAttribute('open');
      d.dispatchEvent(new Event('close'));
    };
  }
  const antworten: Record<string, () => unknown> = {
    '/zustand': () => ({
      phase: 'neu',
      etikett: { text: 'nicht eingerichtet', farbe: 'grau' },
      hinweis: null,
      zeilen: [],
      protokoll: [],
      version: '1',
      adresse: 'http://127.0.0.1:47817',
      port: 47817,
      vorschlag: { churchtools: '', propresenter: null },
    }),
    '/pp-suchen': () => ({ gefunden: { adresse: 'http://127.0.0.1:64375', name: 'Mac' } }),
    '/pruefen': () => pruefen,
    '/einrichten': () => ({ art: 'fehler', text: 'falsch', feld: 'passwort' }),
  };
  const holen = (pfad: string, init: RequestInit = {}) => {
    if (init.method === 'POST') gesendet.push({ pfad, rumpf: init.body as string });
    return Promise.resolve(new Response(JSON.stringify(antworten[pfad]())));
  };
  let start = (): void => undefined;
  vi.spyOn(document, 'addEventListener').mockImplementation((_art, f) => {
    start = f;
  });
  // Das Skript wie im Browser ausführen, aber ohne Takt und mit der nachgebauten Brücke.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function('fetch', 'setInterval', SEITE_JS)(holen, () => 0);
  start();
  await ruhe();
  await ruhe();
  el('f-ct').value = ADRESSE;
  el('f-benutzer').value = 'pbrucke';
  el('f-passwort').value = PASSWORT;
  gesendet = [];
});

describe('Rückfrage auf der Seite', () => {
  it('„Anmelden“ schickt nur die Adresse und zeigt Name und Adresse als Text', async () => {
    absenden('anmelden');
    await ruhe();
    expect(gesendet).toEqual([
      { pfad: '/pruefen', rumpf: JSON.stringify({ churchtools: ADRESSE }) },
    ]);
    expect(el('d-frage').hasAttribute('open')).toBe(true);
    expect(el('d-frage-name').textContent).toBe(NAME);
    expect(el('d-frage-adresse').textContent).toBe(ADRESSE);
  });

  it('erst das Ja schickt das Passwort – mit der Bestätigung', async () => {
    absenden('anmelden');
    await ruhe();
    absenden('d-frage-form');
    await ruhe();
    expect(gesendet[1].pfad).toBe('/einrichten');
    expect(JSON.parse(gesendet[1].rumpf)).toMatchObject({
      churchtools: ADRESSE,
      passwort: PASSWORT,
      bestaetigung: 'k1',
    });
  });

  it('„Zurück“ schickt nichts und lässt alle Felder stehen', async () => {
    absenden('anmelden');
    await ruhe();
    document.querySelector('#d-frage [data-zu]').click();
    absenden('d-frage-form');
    await ruhe();
    expect(gesendet.map((g) => g.pfad)).toEqual(['/pruefen']);
    expect(el('f-passwort').value).toBe(PASSWORT);
    expect(el('f-ct').value).toBe(ADRESSE);
  });

  it('ein Fehler beim Prüfen: Meldung, keine Rückfrage, die Felder bleiben', async () => {
    pruefen = { art: 'fehler', text: 'Bitte noch einmal versuchen.' };
    absenden('anmelden');
    await ruhe();
    expect(el('f-fehler').textContent).toBe('Bitte noch einmal versuchen.');
    expect(el('d-frage').hasAttribute('open')).toBe(false);
    expect(el('f-passwort').value).toBe(PASSWORT);
    expect(el('f-los').disabled).toBe(false);
  });
});

describe('Bühne für ProPresenter', () => {
  it('nennt die Adresse der Bühne und kopiert genau sie', async () => {
    const kopiert: string[] = [];
    vi.stubGlobal('navigator', {
      clipboard: { writeText: (t: string) => Promise.resolve(void kopiert.push(t)) },
    });
    expect(el('b-adresse').textContent).toBe('http://127.0.0.1:47817/buehne');
    el('b-kopieren').click();
    await ruhe();
    vi.unstubAllGlobals();
    expect(kopiert).toEqual(['http://127.0.0.1:47817/buehne']);
  });
});
