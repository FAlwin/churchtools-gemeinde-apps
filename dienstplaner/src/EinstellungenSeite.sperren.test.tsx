// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { SpeicherErgebnis, Versioniert } from '@shared/ct/versionierterWert';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import { standardInhalt } from '@shared/dienstplan/abfragenSpeicher';
import {
  standardRegeln,
  zauberRegelnAus,
  type ZauberRegeln,
} from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { EinstellungenBereich } from './reiter';
import type { ZauberMitglied } from './useZauberRegeln';

vi.mock('./ladePropresenter', () => ({
  ladePpAblage: () => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 }),
  ladePpEinstellung: () =>
    Promise.resolve({
      inhalt: { mitschalten: true },
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  speicherePpEinstellung: () => Promise.resolve({ ok: true, daten: null }),
}));

/**
 * **Der Schalter „Sperre bleibt“ im Abschnitt „Zauberstab“** (Z2): steht unter „Wichtige Termine zuerst planen“, ist
 * standardmäßig an und geht über `sperreBleibt` des Entwurfs in die gespeicherte Regel (`sperren.bleibt`).
 */
const ICH = { personId: 1, name: 'Alwin Friesen' };
const BEA = { personId: 2, name: 'Bea' };
const MUSIK: Dienstgruppe = { id: 4, name: 'Musik', fuerAlle: false };
const TECHNIK: Dienstgruppe = { id: 5, name: 'Technik', fuerAlle: false };
const LEUTE: ZauberMitglied[] = [
  { id: 8, name: 'Ben Test' },
  { id: 11, name: 'Carla Test' },
];

const version = (inhalt: ZauberRegeln, v: number, von = BEA): Versioniert<ZauberRegeln> => ({
  version: v,
  zeit: 'z',
  von,
  inhalt,
});
const stand = (
  inhalt: ZauberRegeln = standardRegeln(),
  v: number | null = null,
): ZauberRegelnStand => ({
  inhalt,
  gespeichert: v === null ? null : version(inhalt, v),
  unlesbar: false,
  fehler: null,
});

type Speichern = (
  g: number,
  neu: ZauberRegeln,
  von: { personId: number; name: string },
  erwartet: number | null,
) => Promise<SpeicherErgebnis<ZauberRegeln>>;

function zeige(
  o: {
    bereich?: EinstellungenBereich | null;
    darfAendern?: boolean;
    zauber?: boolean;
    gruppen?: Dienstgruppe[];
    lesen?: (id: number) => Promise<ZauberRegelnStand>;
    speichern?: Speichern;
    mitglieder?: ((id: number) => Promise<ZauberMitglied[]>) | null;
    namen?: (ids: readonly number[]) => Promise<Map<number, string>>;
  } = {},
) {
  const lesen = vi.fn(o.lesen ?? (() => Promise.resolve(stand())));
  const speichern = vi.fn<Speichern>(
    o.speichern ?? ((_g, neu) => Promise.resolve({ ok: true, daten: version(neu, 1, ICH) })),
  );
  const mitglieder = vi.fn(
    o.mitglieder === null ? undefined : (o.mitglieder ?? (() => Promise.resolve(LEUTE))),
  );
  render(
    <EinstellungenSeite
      bereich={o.bereich === undefined ? 'zauberstab' : o.bereich}
      darfAendern={o.darfAendern ?? true}
      ich={{ personId: 1, name: 'Alwin' }}
      abfragen={{
        anschluss: {
          lesen: () =>
            Promise.resolve({
              inhalt: standardInhalt(),
              gespeichert: null,
              unlesbar: false,
              fehler: null,
            }),
          speichern: () => Promise.resolve({ ok: true, daten: null }),
          ich: ICH,
        },
        gruppen: o.gruppen ?? [MUSIK, TECHNIK],
        heute: '2026-12-01',
      }}
      zauber={
        o.zauber === false
          ? undefined
          : {
              lesen: lesen,
              speichern: speichern,
              mitglieder: o.mitglieder === null ? undefined : (mitglieder as never),
              namen: o.namen,
            }
      }
      lesen={() =>
        Promise.resolve({
          betriebsart: STANDARD_BETRIEBSART,
          gespeichert: null,
          unlesbar: false,
          fehler: null,
        })
      }
    />,
  );
  return { lesen, speichern, mitglieder };
}

const abschnitt = () => screen.findByRole('region', { name: 'Zauberstab' });
const sperreSchalter = () =>
  screen.getByRole('button', { name: 'Sperre bleibt, auch wenn jemand eingetragen wird' });
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const SATZ =
  'An: Nach einer Absage ist der Platz wieder gesperrt. Aus: Die Sperre endet, sobald der Eintrag gesendet ist.';

afterEach(() => {
  cleanup();
  window.matchMedia = undefined as never;
});

describe('„Sperre bleibt“ in den Einstellungen (Z2)', () => {
  it('steht mit dem Satz unter „Wichtige Termine zuerst planen“ und ist standardmäßig an', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(sperreSchalter().getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByText(SATZ)).toBeTruthy();
    const vorrang = screen.getByRole('button', { name: 'Wichtige Termine zuerst planen' });
    expect(
      vorrang.compareDocumentPosition(sperreSchalter()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('Ausschalten und Speichern schreibt `sperren.bleibt: false` – so, wie der Leser es annimmt', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(sperreSchalter().getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(sperreSchalter());
    expect(sperreSchalter().getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    const neu = speichern.mock.calls[0][1];
    expect(neu.sperren).toEqual({ bleibt: false });
    expect(zauberRegelnAus(JSON.parse(JSON.stringify(neu)))).toEqual(neu);
  });

  it('eine gespeicherte Regel mit „bleibt: false“ zeigt den Schalter aus', async () => {
    const inhalt = { ...standardRegeln(), sperren: { bleibt: false } };
    zeige({ lesen: () => Promise.resolve(stand(inhalt, 3)) });
    await abschnitt();
    await waitFor(() => expect(sperreSchalter().getAttribute('aria-pressed')).toBe('false'));
  });
});
