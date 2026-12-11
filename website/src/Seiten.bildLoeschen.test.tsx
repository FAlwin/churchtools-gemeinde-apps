// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { FreigabeKategorien } from './daten';
import type { OnlineKategorie } from '@shared/website/freigabe';
import type { WebsiteStand } from '@shared/website/speicher';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR, type Zugang } from '@shared/website/zugang';
import { menue, seite } from '@shared/website/website.testdaten';
import * as D from './daten';
import { Seiten } from './Seiten';

/** „Löschen“ im Fenster „Bild wählen“ gibt es nur für die Leitung der Website (E-W34): Seiten reicht es nur dann an den Anbieter. */
const angebote: (FreigabeKategorien | undefined)[] = [];
vi.mock('./BilderProvider', () => ({
  BilderProvider: ({
    loeschen,
    children,
  }: {
    loeschen?: FreigabeKategorien;
    children: unknown;
  }) => {
    angebote.push(loeschen);
    return children;
  },
}));
vi.mock('./daten', () => ({
  ladeWebsite: vi.fn(),
  ladeOnline: vi.fn(),
  speichereSeite: vi.fn(),
  loescheSeite: vi.fn(),
  speichereMenue: vi.fn(),
  beginneBearbeiten: vi.fn(),
  beendeBearbeiten: vi.fn(),
}));
const d = vi.mocked(D);

const KAT = {
  modul: 7,
  entwuerfe: 20,
  veroeffentlicht: 21,
  untergruppen: [{ gruppe: 347, kategorie: 117 }],
};
const START = seite({ id: 's', titel: 'Willkommen', pfad: 'start', startseite: true });
const JUGENDSEITE = seite({ id: 'j', titel: 'Jugendabend', pfad: 'jugendabend', bereich: 347 });
const stand = (): WebsiteStand => ({
  seiten: [START, JUGENDSEITE],
  menue: menue([]),
  einstellungen: null,
  probleme: [],
  verwaist: 0,
  sperren: {},
  einstellungenSperre: null,
  status: {},
  staende: [],
});
const leer = (bereich: number | null, kategorie: number): OnlineKategorie => ({
  bereich,
  kategorie,
  stand: stand(),
});

async function zeigen(zugang: Zugang, titel = 'Willkommen') {
  angebote.length = 0;
  render(
    <Seiten
      ort={{ modul: 7, kategorie: 20 }}
      gemeinde="ECG"
      ich={{ person: 5, name: 'Rita', fenster: 'f1' }}
      rechte={{ html: false, menue: false }}
      freigabe={{
        zugang,
        veroeffentlicht: 21,
        untergruppen: KAT.untergruppen,
        gruppe: 344,
        onGeaendert: vi.fn(),
      }}
    />,
  );
  const liste = await screen.findByRole('complementary', { name: 'Seiten' });
  fireEvent.click(within(liste).getByText(titel));
  await waitFor(() => expect(angebote.length).toBeGreaterThan(0));
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  d.ladeWebsite.mockResolvedValue(stand());
  d.ladeOnline.mockResolvedValue([leer(null, 21), leer(347, 117)]);
  d.beginneBearbeiten.mockResolvedValue({ art: 'ok', seite: START, menue: null });
  d.beendeBearbeiten.mockResolvedValue(undefined);
});

describe('Seiten reicht „Löschen“ nur an die Leitung der Website weiter', () => {
  it('Leitung der Website: die Kategorien aller Bereiche – dort kann ein Bild stecken', async () => {
    await zeigen(WEBSITE_LEITUNG);
    expect(angebote.at(-1)).toEqual(KAT);
  });

  it('Redakteur der Website: kein Löschen', async () => {
    await zeigen(WEBSITE_REDAKTEUR);
    expect(angebote.every((a) => a === undefined)).toBe(true);
  });

  it('Leitung einer Untergruppe: kein Löschen', async () => {
    await zeigen({ sieht: [347], leitet: [347] }, 'Jugendabend');
    expect(angebote.every((a) => a === undefined)).toBe(true);
  });
});
