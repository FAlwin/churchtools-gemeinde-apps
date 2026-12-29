// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { parseChordPro } from '@shared/lieder/chordpro';
import { GroessenFarbenFenster } from './GroessenFarbenFenster';
import { setStilKonto, setStilLied, stilKonto, stilLied } from '../utils/blattStil';
import { loadSettings, type SongSettings } from '../utils/chartSettings';
import { lsVersion, setLsVersion } from '../utils/songVersions';
import { liedStart } from '../utils/standardAnsicht';

/**
 * Fenster „Größen und Farben“ (OS4, Variante A): Größen −/+ und Farben je Textart, „Dieses Lied | Alle Lieder“, Augen.
 * Die Hülle spielt das Blatt nach: Einstellungen aus dem Speicher (`loadSettings`), nach jeder Änderung neu gelesen.
 */
const LIED = {
  id: 12,
  title: 'Halleluja',
  author: 'Mia K.',
  originalKey: 'C',
  targetKey: 'C',
  timeSig: '4/4',
  bpm: 120,
  chordpro: '{comment: Vers 1}\n[C]Halle[G]luja\n',
  versions: [],
  documents: [],
  arrangementCount: 1,
} as unknown as SetlistSong;

function Huelle({ festmachen }: { festmachen: (fuerAlle?: boolean) => void }) {
  const [set, setSet] = useState<SongSettings>(() => loadSettings(LIED));
  const neu = () => setSet(loadSettings(LIED));
  return (
    <GroessenFarbenFenster
      song={LIED}
      set={set}
      sections={parseChordPro(LIED.chordpro ?? '')}
      onSetting={(patch) => {
        festmachen();
        if (patch.fontSize !== undefined)
          setLsVersion('fs', 12, 'original', String(patch.fontSize));
        if (patch.lyricsOnly !== undefined)
          setLsVersion('lyrics', 12, 'original', patch.lyricsOnly ? '1' : '0');
        neu();
      }}
      onStilAendern={(aendern, fuerAlle) => {
        festmachen(fuerAlle === true);
        aendern();
        neu();
      }}
      onClose={vi.fn()}
    />
  );
}

function zeige() {
  const festmachen = vi.fn();
  render(<Huelle festmachen={festmachen} />);
  return { festmachen };
}

/** Farbpalette einer Textart aufklappen und eine Farbe wählen. */
function waehle(name: string, farbe: string) {
  fireEvent.click(screen.getByRole('button', { name: `Farbe: ${name}` }));
  const palette = screen.getByRole('radiogroup', { name: `Farbe: ${name}` });
  fireEvent.click(within(palette).getByRole('radio', { name: farbe }));
}

const groesse = (name: string) =>
  within(screen.getByRole('group', { name: `Größe: ${name}` })).getByText(/^\d+$/).textContent;
const mehr = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Größe: ${name} mehr` }));

afterEach(cleanup);
beforeEach(() => localStorage.clear());

describe('GroessenFarbenFenster', () => {
  it('„Dieses Lied“ (Vorgabe) schreibt die Farbe an das Lied, ausdrücklich auch die Vorgabe', () => {
    setStilKonto({ farben: { akkorde: 'Orange' } });
    zeige();
    waehle('Akkorde', 'Schrift');
    // „Schrift“ im Lied schlägt „Orange“ für alle – fiele sie als Vorgabe weg, käme Orange zurück.
    expect(stilLied(12, 'original')).toEqual({ farben: { akkorde: 'Schrift' } });
  });

  it('„Alle Lieder“ zeigt die Werte für alle, schreibt ins Konto; eigene Werte des Lieds bleiben (blauer Punkt)', () => {
    setStilLied(12, 'original', { farben: { titel: 'Rot' } });
    zeige();
    fireEvent.click(screen.getByText('Alle Lieder'));
    expect(screen.getByText('Dieses Lied hat eigene Werte – sie gelten hier weiter.')).toBeTruthy();
    expect(screen.getAllByLabelText('eigener Wert in diesem Lied')).toHaveLength(1);
    // Der Farbpunkt zeigt den Wert für alle (Vorgabe Schrift), nicht das Rot des Lieds.
    fireEvent.click(screen.getByRole('button', { name: 'Farbe: Titel' }));
    const palette = screen.getByRole('radiogroup', { name: 'Farbe: Titel' });
    expect(
      within(palette).getByRole('radio', { name: 'Schrift' }).getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.click(within(palette).getByRole('radio', { name: 'Grün' }));
    expect(stilKonto()).toEqual({ farben: { titel: 'Grün' } });
    expect(stilLied(12, 'original')).toEqual({ farben: { titel: 'Rot' } });
  });

  it('Größe +: die Zahl wächst um 2, gespeichert als Abstand zum Text; Notizen werden vorher festgemacht', () => {
    const { festmachen } = zeige();
    expect(groesse('Titel')).toBe('30'); // heute: Text 12 pt + 6 = 18 pt = 30
    mehr('Titel');
    expect(groesse('Titel')).toBe('32');
    expect(stilLied(12, 'original')).toEqual({ groessen: { titel: 12 } });
    expect(festmachen).toHaveBeenCalled();
  });

  it('Text +: im Lied A−/A+ (fs), für alle die Vorgabe der Schrift', () => {
    zeige();
    mehr('Text');
    expect(lsVersion('fs', 12, 'original')).toBe('22');
    fireEvent.click(screen.getByText('Alle Lieder'));
    mehr('Text');
    expect(stilKonto()).toEqual({ text: 22 });
  });

  it('Auge der Angaben blendet sie aus und sperrt Größe und Farbe der Zeile', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Angaben ausblenden' }));
    expect(stilLied(12, 'original')).toEqual({ zeigen: { angaben: false } });
    expect(screen.getByRole('button', { name: 'Farbe: Angaben' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Angaben zeigen' })).toBeTruthy();
  });

  it('Auge der Akkorde: im Lied „Nur Text“ des Lieds, für alle „Lieder öffnen mit: Nur Text“', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Akkorde ausblenden' }));
    expect(lsVersion('lyrics', 12, 'original')).toBe('1');
    fireEvent.click(screen.getByText('Alle Lieder'));
    // Das Lied hat jetzt einen eigenen Wert – der blaue Punkt steht auch bei den Akkorden.
    expect(screen.getAllByLabelText('eigener Wert in diesem Lied')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Akkorde ausblenden' }));
    expect(liedStart()).toBe('text');
  });

  it('„Eigene Werte dieses Lieds entfernen“ nimmt Stil, Schrift und Nur Text – das Lied folgt „Alle Lieder“', () => {
    setStilLied(12, 'original', { farben: { teil: 'Rot' } });
    setLsVersion('fs', 12, 'original', '26');
    setLsVersion('lyrics', 12, 'original', '0');
    setStilKonto({ farben: { titel: 'Blau' }, text: 24 });
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Eigene Werte dieses Lieds entfernen' }));
    expect(stilLied(12, 'original')).toEqual({});
    expect(lsVersion('fs', 12, 'original')).toBeNull();
    expect(lsVersion('lyrics', 12, 'original')).toBeNull();
    expect(groesse('Text')).toBe('24'); // jetzt die Vorgabe für alle
    expect(stilKonto()).toEqual({ farben: { titel: 'Blau' }, text: 24 });
  });

  it('„Für alle Lieder übernehmen“: die Werte des Lieds werden „Alle Lieder“, das Lied folgt danach der Vorgabe', () => {
    setStilLied(12, 'original', { farben: { akkorde: 'Blau' } });
    setLsVersion('fs', 12, 'original', '24');
    setLsVersion('lyrics', 12, 'original', '1');
    const { festmachen } = zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Für alle Lieder übernehmen' }));
    expect(stilKonto()).toEqual({ farben: { akkorde: 'Blau' }, text: 24 });
    expect(liedStart()).toBe('text');
    expect(stilLied(12, 'original')).toEqual({});
    expect(lsVersion('fs', 12, 'original')).toBeNull();
    expect(festmachen).toHaveBeenCalled();
    // Das Fenster wechselt auf „Alle Lieder“ und zeigt die übernommenen Werte.
    expect(groesse('Text')).toBe('24');
    expect(screen.queryByText('Dieses Lied hat eigene Werte – sie gelten hier weiter.')).toBeNull();
  });

  describe('Hinweis auf ältere Anmerkungen in anderen Liedern', () => {
    const HINWEIS =
      'In Liedern außerhalb dieses Ablaufs können ältere Anmerkungen danach neben ihrer Stelle liegen.';
    const alle = () => fireEvent.click(screen.getByText('Alle Lieder'));
    const hinweis = () => screen.queryByText(HINWEIS);

    it('„Dieses Lied“: keiner, auch mit Strichen im Lied und nach dem Wechsel auf „Alle Lieder“', () => {
      localStorage.setItem('worship_docdraw_song12_voriginal_0', 'data:image/png;base64,AAAA');
      zeige();
      mehr('Titel');
      mehr('Text');
      fireEvent.click(screen.getByRole('button', { name: 'Angaben ausblenden' }));
      expect(screen.queryByRole('status')).toBeNull();
      alle();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('„Alle Lieder“: nach Größe oder Auge, auch ohne Striche im offenen Lied; nicht nach einer Farbe', () => {
      zeige();
      alle();
      waehle('Titel', 'Grün');
      expect(hinweis()).toBeNull();
      mehr('Titel');
      expect(hinweis()).toBeTruthy();
      fireEvent.click(screen.getByText('Dieses Lied'));
      expect(hinweis()).toBeNull();
    });

    it.each([
      ['Text größer', () => mehr('Text')],
      [
        'Angaben aus',
        () => fireEvent.click(screen.getByRole('button', { name: 'Angaben ausblenden' })),
      ],
      [
        'Akkorde aus',
        () => fireEvent.click(screen.getByRole('button', { name: 'Akkorde ausblenden' })),
      ],
    ])('„Alle Lieder“: %s', (_, tun) => {
      zeige();
      alle();
      tun();
      expect(hinweis()).toBeTruthy();
    });

    it.each([
      ['mit Größe', { groessen: { titel: 12 } }, true],
      ['nur Farbe', { farben: { titel: 'Rot' } }, false],
    ] as const)('„Für alle Lieder übernehmen“ und Zurücksetzen, %s', (_, stil, erwartet) => {
      setStilLied(12, 'original', stil);
      zeige();
      fireEvent.click(screen.getByRole('button', { name: 'Für alle Lieder übernehmen' }));
      expect(!!hinweis()).toBe(erwartet);
      cleanup();
      zeige();
      alle();
      fireEvent.click(screen.getByRole('button', { name: 'Alle Lieder auf Vorgabe zurücksetzen' }));
      expect(!!hinweis()).toBe(erwartet);
    });
  });

  it('Vorschau zeigt das offene Lied', () => {
    zeige();
    const v = screen.getByTestId('stil-vorschau');
    expect(v.textContent).toContain('Halleluja');
    expect(v.textContent).toContain('VERS 1');
    expect(v.textContent).toContain('Tonart C');
  });
});

describe('GroessenFarbenFenster – wessen Notizen festgemacht werden (OSN)', () => {
  const alle = () => fireEvent.click(screen.getByRole('button', { name: 'Alle Lieder' }));
  const zuletzt = (f: ReturnType<typeof vi.fn>) => f.mock.calls.at(-1)?.[0];

  it('„Dieses Lied“: nur das offene', () => {
    const { festmachen } = zeige();
    mehr('Titel');
    expect(zuletzt(festmachen)).toBe(false);
  });

  it('„Alle Lieder“, Größe oder Auge: jedes Lied des Hefts', () => {
    const { festmachen } = zeige();
    alle();
    mehr('Titel');
    expect(zuletzt(festmachen)).toBe(true);
    mehr('Text');
    expect(zuletzt(festmachen)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Teil-Überschrift (ausblenden|zeigen)/ }));
    expect(zuletzt(festmachen)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Akkorde (ausblenden|zeigen)/ }));
    expect(zuletzt(festmachen)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Alle Lieder auf Vorgabe zurücksetzen' }));
    expect(zuletzt(festmachen)).toBe(true);
  });

  it('„Für alle Lieder übernehmen“: jedes Lied; „Eigene Werte entfernen“: nur das offene', () => {
    const { festmachen } = zeige();
    mehr('Titel');
    fireEvent.click(screen.getByRole('button', { name: 'Eigene Werte dieses Lieds entfernen' }));
    expect(zuletzt(festmachen)).toBe(false);
    mehr('Titel');
    fireEvent.click(screen.getByRole('button', { name: 'Für alle Lieder übernehmen' }));
    expect(zuletzt(festmachen)).toBe(true);
  });

  it('dieselbe Farbe noch einmal: nichts festmachen', () => {
    const { festmachen } = zeige();
    waehle('Akkorde', 'Blau');
    const vorher = festmachen.mock.calls.length;
    const palette = screen.getByRole('radiogroup', { name: 'Farbe: Akkorde' });
    fireEvent.click(within(palette).getByRole('radio', { name: 'Blau' }));
    expect(festmachen).toHaveBeenCalledTimes(vorher);
  });
});
