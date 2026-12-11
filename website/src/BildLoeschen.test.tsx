// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError, Unklar } from '@ui/ct/fehler';
import {
  ablageBildLoeschen,
  ablageBilderAus,
  ablageBilderLesen,
  type AblageBild,
  type AblagePort,
} from '@shared/website/bilder';
import {
  DIESER_BAUSTEIN,
  bildBenutzung,
  benutztText,
  type Benutzung,
} from '@shared/website/bildBenutzung';
import type { Baustein } from '@shared/website/modell';
import { BEISPIELE } from '@shared/website/website.testdaten';
import * as A from './bildablage';
import * as D from './daten';
import { BilderProvider } from './BilderProvider';
import { BausteinFelder } from './BausteinFelder';

vi.mock('./bildablage', () => ({
  bilderLageLesen: vi.fn(),
  bilderNeuLesen: vi.fn(),
  bildHochladen: vi.fn(),
  bildLoeschen: vi.fn(),
}));
vi.mock('./daten', () => ({ ladeBenutzung: vi.fn() }));
const a = vi.mocked(A);
const d = vi.mocked(D);

afterEach(cleanup);

const ORT = { modul: 7, kategorie: 20 };
const KATEGORIEN = { modul: 7, entwuerfe: 20, veroeffentlicht: 21 };
const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's1' };
const hashZu = (id: number) => id.toString(16).padStart(8, '0').repeat(4);
const roh = (id: number, name: string, angelegt: string) => ({
  id,
  name,
  imageUrl: `https://ct.example/images/${id}/${hashZu(id)}`,
  imageMetadata: { width: 3000, height: 2000 },
  size: 1000,
  meta: { createdDate: angelegt },
});
const ROH = [roh(1, 'alt.jpg', '2026-12-01T10:00:00Z'), roh(2, 'neu.jpg', '2026-12-11T09:00:00Z')];

/** Die Ablage, wie ChurchTools sie führt – das Löschen läuft durch die ECHTE Regel (`ablageBildLoeschen`) mit diesem Nachbau. */
let liste: unknown[];
let loeschSchritt: (pfad: string) => void;
const loescht: string[] = [];
const port: AblagePort = {
  lesen: () => Promise.resolve(structuredClone(liste)),
  hochladen: () => Promise.reject(new Error('nicht gebraucht')),
  loeschen: (pfad) => {
    loescht.push(pfad);
    loeschSchritt(pfad);
    return Promise.resolve(null);
  },
  fehler: (status, meldung) =>
    status === 502 ? new Unklar(meldung) : new ApiError(status, meldung),
};

/** Ein Bild-Baustein – mit dem gewählten Bild, sonst noch dem Platzhalter. */
const baustein = (gewaehlt?: AblageBild): Baustein => ({
  ...BEISPIELE.bild('b1'),
  ...(gewaehlt ? { bild: gewaehlt.bild } : {}),
});

function zeigen(mitLoeschen: boolean, gewaehlt?: AblageBild) {
  render(
    <BilderProvider ort={ORT} loeschen={mitLoeschen ? KATEGORIEN : undefined}>
      <BausteinFelder
        baustein={baustein(gewaehlt)}
        kontext={{ seiten: [], seite: undefined as never, htmlErlaubt: true }}
        onAendern={vi.fn()}
      />
    </BilderProvider>,
  );
}
const fenster = () => screen.getByRole('dialog', { name: 'Bild wählen' });
const oeffnen = async () => {
  fireEvent.click(screen.getByRole('button', { name: /Bild wählen|Ändern/ }));
  await within(fenster()).findByRole('button', { name: 'neu.jpg' });
};
const waehlen = (name: string) => fireEvent.click(within(fenster()).getByRole('button', { name }));
const loeschenKnopf = () => within(fenster()).queryByRole('button', { name: 'Löschen' });
const benutzung = (b: Benutzung) => d.ladeBenutzung.mockResolvedValue(b);

beforeEach(() => {
  liste = structuredClone(ROH);
  loescht.length = 0;
  loeschSchritt = (pfad) => {
    const id = Number(/\/files\/(\d+)$/.exec(pfad)![1]);
    liste = liste.filter((e) => (e as { id: number }).id !== id);
  };
  a.bilderLageLesen.mockReset().mockImplementation(async () => ({
    ablage: ABLAGE,
    bilder: ablageBilderAus(liste),
    schriften: [],
  }));
  a.bildLoeschen
    .mockReset()
    .mockImplementation(async (_ablage, bild, pruefen) =>
      ablageBildLoeschen(port, ABLAGE, bild, pruefen),
    );
  d.ladeBenutzung.mockReset();
});

describe('„Löschen“ im Fenster „Bild wählen“ (E-W34)', () => {
  it('nur die Leitung der Website sieht den Knopf – ohne `loeschen` im Anbieter gibt es ihn nicht', async () => {
    benutzung({ art: 'frei' });
    zeigen(false);
    await oeffnen();
    waehlen('neu.jpg');
    expect(loeschenKnopf()).toBeNull();
    expect(d.ladeBenutzung).not.toHaveBeenCalled();
    cleanup();
    zeigen(true);
    await oeffnen();
    expect(loeschenKnopf()).not.toBeNull();
  });

  it('ohne Wahl gesperrt; benutzt → gesperrt und die Infozeile nennt die Seiten', async () => {
    benutzung({ art: 'benutzt', wo: ['Start', 'Über uns'] });
    zeigen(true);
    await oeffnen();
    expect(loeschenKnopf()).toHaveProperty('disabled', true);
    waehlen('neu.jpg');
    await within(fenster()).findByText(
      /Wird benutzt auf: „Start“, „Über uns“ – löschen lässt es sich erst/,
    );
    expect(loeschenKnopf()).toHaveProperty('disabled', true);
  });

  it('aus einem Baustein heraus heißt das Bild im Baustein weiter „Dieser Baustein“ (Vorgabe des Namens)', async () => {
    d.ladeBenutzung.mockImplementation(async (_o, bildId, ausserdem, name) =>
      bildBenutzung(bildId, [], ausserdem, name),
    );
    const bild = ablageBilderAus(ROH).find((b) => b.name === 'neu.jpg')!;
    zeigen(true, bild);
    await oeffnen();
    await within(fenster()).findByText(benutztText([DIESER_BAUSTEIN]));
    // Aus einem Baustein kommt kein Name mit – die Regel nimmt ihre Vorgabe.
    expect(d.ladeBenutzung).toHaveBeenCalledWith(
      KATEGORIEN,
      bild.bild.id,
      [bild.bild.id],
      undefined,
    );
  });

  it('unbenutzt → „Noch nirgends benutzt.“ und der Knopf ist frei', async () => {
    benutzung({ art: 'frei' });
    zeigen(true);
    await oeffnen();
    waehlen('neu.jpg');
    await within(fenster()).findByText('Noch nirgends benutzt.');
    expect(loeschenKnopf()).toHaveProperty('disabled', false);
  });

  it('die Benutzung lässt sich nicht lesen → gesperrt mit Hinweis, nie „frei“', async () => {
    d.ladeBenutzung.mockRejectedValue(new ApiError(504, 'Zeitüberschreitung'));
    zeigen(true);
    await oeffnen();
    waehlen('neu.jpg');
    await within(fenster()).findByText(
      /Ob das Bild noch benutzt wird, lässt sich gerade nicht prüfen\./,
    );
    expect(loeschenKnopf()).toHaveProperty('disabled', true);
  });

  it('das Bild, das gerade im Baustein steckt, zählt als benutzt (`ausserdem`)', async () => {
    benutzung({ art: 'frei' });
    const bilder = ablageBilderAus(ROH);
    zeigen(
      true,
      bilder.find((b) => b.name === 'neu.jpg'),
    );
    await oeffnen();
    await waitFor(() => expect(d.ladeBenutzung).toHaveBeenCalled());
    expect(d.ladeBenutzung.mock.calls[0][2]).toEqual([
      bilder.find((b) => b.name === 'neu.jpg')!.bild.id,
    ]);
  });

  it('Löschen: Rückfrage → frisch prüfen → DELETE /files/<id> → das Bild ist aus der Liste verschwunden', async () => {
    benutzung({ art: 'frei' });
    zeigen(true);
    await oeffnen();
    waehlen('neu.jpg');
    await within(fenster()).findByText('Noch nirgends benutzt.');
    fireEvent.click(loeschenKnopf()!);
    const frage = screen.getByRole('alertdialog', { name: 'Bild löschen?' });
    expect(frage.textContent).toContain(
      '„neu.jpg“ verschwindet aus der Bildablage. Das lässt sich nicht rückgängig machen.',
    );
    d.ladeBenutzung.mockClear();
    fireEvent.click(within(frage).getByRole('button', { name: 'Löschen' }));
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog', { name: 'Bild löschen?' })).toBeNull(),
    );
    expect(d.ladeBenutzung).toHaveBeenCalled(); // direkt vor dem Löschen noch einmal gefragt
    expect(loescht).toEqual(['/files/2']);
    expect(within(fenster()).queryByRole('button', { name: 'neu.jpg' })).toBeNull();
    expect(within(fenster()).getByRole('button', { name: 'alt.jpg' })).toBeTruthy();
  });

  it('zwischenzeitlich benutzt: die frische Prüfung beim Löschen stoppt es – nichts wird gelöscht', async () => {
    benutzung({ art: 'frei' });
    zeigen(true);
    await oeffnen();
    waehlen('neu.jpg');
    await within(fenster()).findByText('Noch nirgends benutzt.');
    fireEvent.click(loeschenKnopf()!);
    benutzung({ art: 'benutzt', wo: ['Neue Seite'] }); // jemand hat das Bild inzwischen eingesetzt
    fireEvent.click(
      within(screen.getByRole('alertdialog', { name: 'Bild löschen?' })).getByRole('button', {
        name: 'Löschen',
      }),
    );
    await screen.findByText(/wurde nicht gelöscht\. Wird benutzt auf: „Neue Seite“/);
    expect(loescht).toEqual([]);
    expect(within(fenster()).getByRole('button', { name: 'neu.jpg' })).toBeTruthy();
  });

  it('204, aber das Bild steht noch in der Liste → Meldung statt Erfolg, die Kachel bleibt', async () => {
    benutzung({ art: 'frei' });
    loeschSchritt = () => {}; // ChurchTools meldet „gelöscht“ und löscht nichts
    zeigen(true);
    await oeffnen();
    waehlen('neu.jpg');
    await within(fenster()).findByText('Noch nirgends benutzt.');
    fireEvent.click(loeschenKnopf()!);
    fireEvent.click(
      within(screen.getByRole('alertdialog', { name: 'Bild löschen?' })).getByRole('button', {
        name: 'Löschen',
      }),
    );
    await screen.findByText(/es steht aber noch in der Bildablage/);
    expect(within(fenster()).getByRole('button', { name: 'neu.jpg' })).toBeTruthy();
  });
});

describe('Quelltext-Probe: der Port liest die Liste wirklich (Nachbau stimmt mit dem Erzeuger)', () => {
  it('ablageBilderLesen über den Nachbau liefert beide Bilder', async () => {
    liste = structuredClone(ROH);
    expect((await ablageBilderLesen(port, ABLAGE)).map((b) => b.name)).toEqual([
      'neu.jpg',
      'alt.jpg',
    ]);
  });
});
