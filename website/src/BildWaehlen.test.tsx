// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { ablageBilderAus, type AblageBild } from '@shared/website/bilder';
import { bausteinSchema, type Baustein } from '@shared/website/modell';
import { BEISPIELE, seite } from '@shared/website/website.testdaten';
import * as A from './bildablage';
import { BilderProvider } from './BilderProvider';
import { BausteinFelder } from './BausteinFelder';

vi.mock('./bildablage', () => ({
  bilderLageLesen: vi.fn(),
  bilderNeuLesen: vi.fn(),
  bildHochladen: vi.fn(),
}));
const a = vi.mocked(A);

afterEach(cleanup);

const ORT = { modul: 7, kategorie: 20 };
const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's1' };
const hashZu = (id: number) => id.toString(16).padStart(8, '0').repeat(4);
/** Ein Eintrag der Dateiliste, wie ChurchTools ihn liefert – die Fenster arbeiten mit dem, was `ablageBilderAus` daraus macht. */
const roh = (id: number, name: string, angelegt: string, w = 3000, h = 2000) => ({
  id,
  name,
  imageUrl: `https://ct.example/images/${id}/${hashZu(id)}`,
  imageMetadata: { width: w, height: h },
  size: 1000,
  meta: { createdDate: angelegt },
});
const LISTE: AblageBild[] = ablageBilderAus([
  roh(1, 'alt.jpg', '2026-12-01T10:00:00Z', 1600, 1067),
  roh(3, 'mitte.jpg', '2026-12-05T10:00:00Z'),
  roh(2, 'neu.jpg', '2026-12-11T09:11:33Z', 3000, 3000),
  { id: 9, name: 'Quicksand.woff2', fileUrl: 'x' }, // kein Bild
]);
const lage = (bilder: AblageBild[] = LISTE) => ({ ablage: ABLAGE, bilder, schriften: [] });
const eigene = (name: string) => LISTE.find((b) => b.name === name)!;

const SEITEN = [seite({ id: 's1', titel: 'Start', pfad: 'start' })];
function zeigen(b: Baustein) {
  const onAendern = vi.fn();
  render(
    <BilderProvider ort={ORT}>
      <BausteinFelder
        baustein={b}
        kontext={{ seiten: SEITEN, seite: SEITEN[0], htmlErlaubt: true }}
        onAendern={onAendern}
      />
    </BilderProvider>,
  );
  const letzter = () => {
    const x = onAendern.mock.calls.at(-1)?.[0] as Baustein;
    expect(bausteinSchema.safeParse(x).success, JSON.stringify(x)).toBe(true);
    return x;
  };
  return { onAendern, letzter };
}
const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
const fenster = () => screen.getByRole('dialog', { name: 'Bild wählen' });
const kachel = (name: string) => within(fenster()).getByRole('button', { name });
const uebernehmen = () => within(fenster()).getByRole('button', { name: /übernehmen/i });

beforeEach(() => {
  a.bilderLageLesen.mockReset().mockResolvedValue(lage());
  a.bildHochladen.mockReset();
});

describe('Bild wählen', () => {
  it('Wahl + „Übernehmen“ setzt das Bild im Baustein – mit Kennung und Maßen', async () => {
    const t = zeigen(BEISPIELE.bild('b1'));
    // ein Platzhalter: nur „Bild wählen“, kein Dateiname
    fireEvent.click(knopf('Bild wählen'));
    fireEvent.click(await within(fenster()).findByRole('button', { name: 'neu.jpg' }));
    fireEvent.click(uebernehmen());
    expect(t.letzter()).toMatchObject({ bild: eigene('neu.jpg').bild });
    expect((t.letzter() as { bild: { breite: number } }).bild.breite).toBe(3000);
    expect(screen.queryByRole('dialog')).toBeNull(); // das Fenster ist zu
  });

  it('„Übernehmen“ ist ohne Wahl gesperrt, mit Wahl frei', async () => {
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    expect(uebernehmen()).toHaveProperty('disabled', true);
    fireEvent.click(kachel('mitte.jpg'));
    expect(uebernehmen()).toHaveProperty('disabled', false);
  });

  it('Doppelklick auf eine Kachel übernimmt gleich', async () => {
    const t = zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    const k = await within(fenster()).findByRole('button', { name: 'mitte.jpg' });
    fireEvent.click(k);
    fireEvent.doubleClick(k);
    expect(t.letzter()).toMatchObject({ bild: eigene('mitte.jpg').bild });
  });

  it('neueste zuerst, Nicht-Bilder fehlen; die Leiste nennt Name, Maße und Datum des gewählten', async () => {
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    const namen = within(fenster())
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
      .filter((n): n is string => n !== null && n.endsWith('.jpg'));
    expect(namen).toEqual(['neu.jpg', 'mitte.jpg', 'alt.jpg']);
    expect(within(fenster()).queryByRole('button', { name: /woff2/ })).toBeNull();
    fireEvent.click(kachel('alt.jpg'));
    expect(fenster().textContent).toMatch(
      /alt\.jpg · 1600 × 1067 · hochgeladen am \d\d\.\d\d\.\d{4}/,
    );
    expect(kachel('alt.jpg').getAttribute('aria-pressed')).toBe('true');
  });

  it('Abbrechen lässt den Baustein unberührt', async () => {
    const t = zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    fireEvent.click(await within(fenster()).findByRole('button', { name: 'neu.jpg' }));
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Abbrechen' }));
    expect(t.onAendern).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leere Ablage: der Hinweis aus dem Entwurf, Hochladen bleibt da', async () => {
    a.bilderLageLesen.mockResolvedValue(lage([]));
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByText(/Noch keine Bilder in der Ablage/);
    expect(fenster().textContent).toContain('Lade das erste hoch.');
    expect(within(fenster()).getByRole('button', { name: 'Hochladen' })).toBeTruthy();
  });

  it('Ablage nicht eingerichtet: ruhiger Hinweis, kein Hochladen', async () => {
    a.bilderLageLesen.mockResolvedValue({ ablage: null, bilder: [], schriften: [] });
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByText(/Die Bildablage ist noch nicht eingerichtet/);
    expect(fenster().textContent).toContain('„Wer darf was“ mit „Rechte setzen“');
    expect(within(fenster()).queryByRole('button', { name: 'Hochladen' })).toBeNull();
    expect(uebernehmen()).toHaveProperty('disabled', true);
  });

  it('Lesefehler: Meldung mit „Erneut versuchen“ – und NICHT der Hinweis „nicht eingerichtet“', async () => {
    a.bilderLageLesen.mockRejectedValueOnce(new ApiError(504, 'zu langsam'));
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByText(/ChurchTools antwortet gerade nicht/);
    expect(fenster().textContent).not.toContain('nicht eingerichtet');
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Erneut versuchen' }));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
  });
});

describe('Hochladen im Fenster', () => {
  const hochladen = (dateien: File[]) =>
    fireEvent.change(within(fenster()).getByTestId('bild-datei'), { target: { files: dateien } });
  const NEU: AblageBild = ablageBilderAus([
    roh(7, 'frisch.jpg', '2026-12-12T10:00:00Z', 2400, 1600),
  ])[0];

  it('Kachel „Lädt hoch …“ mit Fortschritt; danach ist das Bild gewählt und „Übernehmen“ frei', async () => {
    let fertig: (r: { neu: AblageBild; liste: AblageBild[] }) => void = () => {};
    let fortschritt: (n: number) => void = () => {};
    a.bildHochladen.mockImplementation((_ablage, _datei, f) => {
      fortschritt = f ?? (() => {});
      return new Promise((r) => (fertig = r));
    });
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    hochladen([new File(['x'], 'frisch.jpg', { type: 'image/jpeg' })]);
    await within(fenster()).findByText(/Lädt hoch/);
    fortschritt(0.5);
    await waitFor(() => expect(fenster().querySelector<HTMLElement>('i')?.style.width).toBe('50%'));
    expect(uebernehmen()).toHaveProperty('disabled', true); // solange es läuft
    fertig({ neu: NEU, liste: [NEU, ...LISTE] });
    await waitFor(() => expect(kachel('frisch.jpg').getAttribute('aria-pressed')).toBe('true'));
    expect(uebernehmen()).toHaveProperty('disabled', false);
    expect(within(fenster()).queryByText(/Lädt hoch/)).toBeNull();
  });

  it('ein Fehler (z. B. SVG) steht oben im Fenster und liest die Liste leise neu', async () => {
    a.bildHochladen.mockRejectedValue(
      new ApiError(
        422,
        '„Plan.svg“ lässt sich nicht verwenden – bitte ein Foto oder Bild als JPEG, PNG oder WebP (am iPhone auch HEIC).',
      ),
    );
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    const gelesen = a.bilderLageLesen.mock.calls.length;
    hochladen([new File(['x'], 'Plan.svg', { type: 'image/svg+xml' })]);
    await within(fenster()).findByText(/„Plan\.svg“ lässt sich nicht verwenden/);
    await waitFor(() => expect(a.bilderLageLesen.mock.calls.length).toBeGreaterThan(gelesen));
    expect(uebernehmen()).toHaveProperty('disabled', true);
  });

  it('mehrere Dateien auf einmal gehen nacheinander', async () => {
    const reihenfolge: string[] = [];
    a.bildHochladen.mockImplementation((_a, datei) => {
      reihenfolge.push(datei.name);
      return Promise.resolve({ neu: NEU, liste: [NEU, ...LISTE] });
    });
    zeigen(BEISPIELE.bild('b1'));
    fireEvent.click(knopf('Bild wählen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    hochladen([
      new File(['x'], 'eins.jpg', { type: 'image/jpeg' }),
      new File(['x'], 'zwei.jpg', { type: 'image/jpeg' }),
    ]);
    await waitFor(() => expect(reihenfolge).toEqual(['eins.jpg', 'zwei.jpg']));
  });
});

describe('Galerie: Mehrfachwahl (E-W37)', () => {
  it('die Kacheln zählen in Wahl-Reihenfolge, der Knopf heißt „<n> übernehmen“, alle kommen in dieser Reihenfolge dazu', async () => {
    const g = BEISPIELE.galerie('g1') as Extract<Baustein, { typ: 'galerie' }>;
    const t = zeigen(g);
    fireEvent.click(knopf('Bilder hinzufügen'));
    await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    expect(uebernehmen().textContent).toBe('Übernehmen');
    expect(uebernehmen()).toHaveProperty('disabled', true);
    fireEvent.click(kachel('alt.jpg'));
    fireEvent.click(kachel('neu.jpg'));
    fireEvent.click(kachel('mitte.jpg'));
    expect(kachel('alt.jpg').textContent).toBe('1');
    expect(kachel('neu.jpg').textContent).toBe('2');
    expect(kachel('mitte.jpg').textContent).toBe('3');
    fireEvent.click(kachel('neu.jpg')); // abwählen: die Zählung rückt auf
    expect(kachel('mitte.jpg').textContent).toBe('2');
    fireEvent.click(kachel('neu.jpg'));
    expect(uebernehmen().textContent).toBe('3 übernehmen');
    fireEvent.click(uebernehmen());
    const bilder = (t.letzter() as typeof g).bilder;
    expect(bilder).toHaveLength(g.bilder.length + 3);
    expect(bilder.slice(-3).map((b) => b.bild.id)).toEqual(
      ['alt.jpg', 'mitte.jpg', 'neu.jpg'].map((n) => eigene(n).bild.id),
    );
    expect(bilder.slice(-3).every((b) => b.alt === '')).toBe(true);
  });

  it('ein Doppelklick übernimmt in der Galerie nicht von selbst', async () => {
    const t = zeigen(BEISPIELE.galerie('g1'));
    fireEvent.click(knopf('Bilder hinzufügen'));
    const k = await within(fenster()).findByRole('button', { name: 'neu.jpg' });
    fireEvent.doubleClick(k);
    expect(t.onAendern).not.toHaveBeenCalled();
  });

  it('„Ändern“ an einem Galerie-Bild tauscht nur dieses (genau eins wählbar)', async () => {
    const g = BEISPIELE.galerie('g1') as Extract<Baustein, { typ: 'galerie' }>;
    const t = zeigen(g);
    fireEvent.click(screen.getAllByRole('button', { name: 'Bild wählen' })[1]);
    fireEvent.click(await within(fenster()).findByRole('button', { name: 'mitte.jpg' }));
    fireEvent.click(uebernehmen());
    const bilder = (t.letzter() as typeof g).bilder;
    expect(bilder[1].bild).toEqual(eigene('mitte.jpg').bild);
    expect(bilder[0].bild).toEqual(g.bilder[0].bild);
  });
});

describe('Bildfeld im Baustein', () => {
  const echt = (name: string) => ({ ...BEISPIELE.bild('b1'), bild: eigene(name).bild }) as Baustein;

  it('zeigt Dateiname und Maße aus der Liste und „Ändern“', async () => {
    zeigen(echt('alt.jpg'));
    expect(await screen.findByText('alt.jpg')).toBeTruthy();
    expect(screen.getByText(/1600 × 1067/)).toBeTruthy();
    expect(knopf('Ändern')).toBeTruthy();
  });

  it('fehlt das Bild in der Liste: ruhig „Bild nicht mehr in der Ablage“', async () => {
    a.bilderLageLesen.mockResolvedValue(lage(LISTE.filter((b) => b.name !== 'alt.jpg')));
    zeigen(echt('alt.jpg'));
    expect(await screen.findByText('Bild nicht mehr in der Ablage')).toBeTruthy();
  });

  it('lässt sich die Liste nicht lesen, kommt KEIN „nicht mehr in der Ablage“ – nur die Maße', async () => {
    a.bilderLageLesen.mockRejectedValue(new ApiError(504, 'x'));
    zeigen(echt('alt.jpg'));
    await waitFor(() => expect(a.bilderLageLesen).toHaveBeenCalled());
    await screen.findByText(/1600 × 1067/);
    expect(screen.queryByText('Bild nicht mehr in der Ablage')).toBeNull();
  });
});

describe('„Keine Beschreibung“ (E-W35)', () => {
  it('der Haken setzt das Kennzeichen und sperrt das Feld; ohne Haken fehlt das Kennzeichen wieder', () => {
    const t = zeigen({ ...BEISPIELE.bild('b1'), alt: 'Ein Haus' } as Baustein);
    const feld = screen.getByLabelText('Bildbeschreibung');
    const haken = screen.getByRole('checkbox', {
      name: 'Keine Beschreibung – das Bild zeigt nichts Wichtiges',
    });
    expect(feld).toHaveProperty('disabled', false);
    fireEvent.click(haken);
    expect(t.letzter()).toMatchObject({ ohneBeschreibung: true, alt: 'Ein Haus' }); // der Text bleibt erhalten
  });

  it('ist es gesetzt, ist das Feld gesperrt; abhaken gibt es frei und entfernt das Kennzeichen ganz', () => {
    const t = zeigen({ ...BEISPIELE.bild('b1'), ohneBeschreibung: true } as Baustein);
    expect(screen.getByLabelText('Bildbeschreibung')).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('checkbox', { name: /Keine Beschreibung/ }));
    expect('ohneBeschreibung' in t.letzter()).toBe(false);
  });

  it('gilt auch für Bild + Text und jedes Galerie-Bild', () => {
    const t = zeigen(BEISPIELE.bildText('b2'));
    fireEvent.click(screen.getByRole('checkbox', { name: /Keine Beschreibung/ }));
    expect(t.letzter()).toMatchObject({ ohneBeschreibung: true });
    cleanup();
    const g = zeigen(BEISPIELE.galerie('g1'));
    fireEvent.click(screen.getAllByRole('checkbox', { name: /Keine Beschreibung/ })[1]);
    const bilder = (g.letzter() as Extract<Baustein, { typ: 'galerie' }>).bilder;
    expect(bilder[0].ohneBeschreibung).toBeUndefined();
    expect(bilder[1].ohneBeschreibung).toBe(true);
  });

  it('die Beschreibung bleibt ein Feld mit Platzhalter und Erklärung', () => {
    zeigen(BEISPIELE.bild('b1'));
    expect(screen.getByPlaceholderText('Was ist auf dem Bild zu sehen?')).toBeTruthy();
    expect(
      screen.getByText(
        /Für Menschen, die das Bild nicht sehen – zum Beispiel mit einer Vorlese-Hilfe/,
      ),
    ).toBeTruthy();
  });
});
