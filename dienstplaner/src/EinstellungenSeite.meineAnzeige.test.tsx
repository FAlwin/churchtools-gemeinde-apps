// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { EinstellungenBereich } from './reiter';
import {
  ANZEIGE_FELDER,
  AnzeigeKontext,
  STANDARD_ANZEIGE,
  type MeineAnzeige,
} from './meineAnzeige';

// ProPresenter (A17-3): hier nicht eingerichtet – der Abschnitt fehlt, nichts geht ans Netz.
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
 * **Einstellungen → „Meine Anzeige“ (L4-5):** sechs Haken im Wortlaut des Entwurfs; **jeder** darf sie ändern (auch wer nicht
 * planen darf), die zwei Spalten gehören zum Rückblick, scheitert ChurchTools, steht ein leiser Hinweis. Die Personen-Datei
 * dahinter prüft `MeineAnzeigeAnschluss.test.tsx`; hier ersetzt ein Spion das Setzen.
 */
const TEXTE: Record<keyof MeineAnzeige, RegExp> = {
  minutenKnoepfe: /^„−1 \/ \+1 Min“/,
  schnittBeimPlanen: /^Durchschnitt beim Bearbeiten/,
  rueckblick: /^Rückblick/,
  spalteSchnitt: /^Spalte „Ø bisher“/,
  spalteAbweichung: /^Spalte „±“/,
  infosMeinerGruppen: /^Infos meiner Dienstgruppen/,
};

function zeige(
  o: {
    bereich?: EinstellungenBereich | null;
    planer?: boolean;
    anzeige?: Partial<MeineAnzeige>;
    fehler?: boolean;
  } = {},
) {
  const setzen = vi.fn();
  render(
    <AnzeigeKontext.Provider
      value={{
        anzeige: { ...STANDARD_ANZEIGE, ...o.anzeige },
        setzen,
        abgleichFehler: o.fehler ?? false,
      }}
    >
      <EinstellungenSeite
        bereich={o.bereich === undefined ? 'anzeige' : o.bereich}
        darfAendern={o.planer ?? false}
        ich={{ personId: 1, name: 'Alwin' }}
        lesen={() =>
          Promise.resolve({
            betriebsart: STANDARD_BETRIEBSART,
            leitungSteuert: true,
            gespeichert: null,
            unlesbar: false,
            fehler: null,
          })
        }
      />
    </AnzeigeKontext.Provider>,
  );
  return { setzen };
}
// Seit EO-3 ist jede Zeile ein Schalter (ein Knopf mit `aria-pressed`), kein Kästchen mehr.
const haken = (f: keyof MeineAnzeige) => {
  const k = screen.getByRole<HTMLButtonElement>('button', { name: TEXTE[f] });
  return {
    get checked() {
      return k.getAttribute('aria-pressed') === 'true';
    },
    disabled: k.disabled,
    element: k,
  };
};
const klick = (f: keyof MeineAnzeige) => fireEvent.click(haken(f).element);

afterEach(cleanup);

/** Die Unterseite „Meine Anzeige“ ist da (die Überschrift ist die der Unterseite, nicht mehr die der ganzen Seite). */
const anzeigeDa = () => screen.findByRole('heading', { name: 'Meine Anzeige' });

describe('EinstellungenSeite – Meine Anzeige (L4-5)', () => {
  it('Unterseite: Überschrift „Meine Anzeige“, „Nur für mich“, der Wortlaut des Entwurfs; alles an', async () => {
    zeige();
    await anzeigeDa();
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Meine Anzeige']);
    expect(screen.getByText('Nur für mich')).toBeTruthy();
    // Die Schalter stehen nach Ort sortiert, jeder mit dem Ort als Unterzeile; die zwei Spalten gehören zum Rückblick.
    expect(ANZEIGE_FELDER.map((f) => haken(f).element.textContent).sort()).toEqual(
      [
        '„−1 / +1 Min“Live-Ansicht',
        'Infos meiner DienstgruppenLive-Ansicht',
        'Durchschnitt beim BearbeitenAblauf',
        'RückblickTermin',
        'Spalte „Ø bisher“',
        'Spalte „±“',
      ].sort(),
    );
    const reihenfolge = screen.getAllByRole('button', { pressed: true }).map((k) => k.textContent);
    expect(reihenfolge.slice(0, 6)).toEqual([
      '„−1 / +1 Min“Live-Ansicht',
      'Infos meiner DienstgruppenLive-Ansicht',
      'Durchschnitt beim BearbeitenAblauf',
      'RückblickTermin',
      'Spalte „Ø bisher“',
      'Spalte „±“',
    ]);
    // Die Erklärung steht zugeklappt: Der Satz erscheint erst nach „Wie funktioniert das?“.
    expect(screen.queryByText(/auf allen deinen Geräten/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Wie funktioniert das?' }));
    expect(screen.getByText(/auf allen deinen Geräten/)).toBeTruthy();
    expect(screen.getByText(/wirkt sofort, ohne „Speichern“/i)).toBeTruthy();
    for (const f of ANZEIGE_FELDER) expect(haken(f).checked).toBe(true);
  });

  it('jeder der sechs Haken schaltet genau sein Feld – ohne Speichern-Knopf', async () => {
    const { setzen } = zeige();
    await anzeigeDa();
    for (const f of ANZEIGE_FELDER) {
      klick(f);
      expect(setzen).toHaveBeenLastCalledWith({ [f]: false });
    }
    expect(setzen).toHaveBeenCalledTimes(6);
  });

  it('jeder darf: wer nicht planen darf, ändert „Meine Anzeige“ – ohne Leiste', async () => {
    const { setzen } = zeige({ planer: false });
    await anzeigeDa();
    expect(haken('minutenKnoepfe').disabled).toBe(false);
    klick('minutenKnoepfe');
    expect(setzen).toHaveBeenCalledWith({ minutenKnoepfe: false });
    // Nichts zu speichern: keine Leiste (und kein „Fertig“ mehr – die Seite wird mit einem Reiter verlassen).
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Noch nicht gespeichert' })).toBeNull();
  });

  it('wer nicht planen darf, sieht die Betriebsarten der Live-Ansicht gesperrt', async () => {
    zeige({ planer: false, bereich: 'live' });
    await screen.findByRole('radiogroup');
    for (const r of screen.getAllByRole<HTMLInputElement>('radio')) expect(r.disabled).toBe(true);
  });

  it('Planer: „Meine Anzeige“ ändert sich ohne Leiste; erst die Betriebsart der Live-Ansicht bringt sie', async () => {
    const { setzen } = zeige({ planer: true });
    await anzeigeDa();
    const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
    expect(leiste()).toBeNull();
    klick('schnittBeimPlanen');
    expect(setzen).toHaveBeenCalledWith({ schnittBeimPlanen: false });
    // „Meine Anzeige“ zählt nie als Änderung – auch nicht, wenn alle Haken umgelegt sind.
    for (const f of ANZEIGE_FELDER) klick(f);
    expect(leiste()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
  });

  it('Planer, Live-Ansicht: die Betriebsarten sind offen, die Leiste mit „Speichern“ gehört nur zu ihnen', async () => {
    zeige({ planer: true, bereich: 'live' });
    await screen.findByRole('radiogroup');
    for (const r of screen.getAllByRole<HTMLInputElement>('radio')) expect(r.disabled).toBe(false);
    expect(screen.queryByRole('group', { name: 'Noch nicht gespeichert' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Von Anfang an klicken/ }));
    expect(screen.getByRole('group', { name: 'Noch nicht gespeichert' }).textContent).toContain(
      '1 Änderung nicht gespeichert',
    );
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeTruthy();
  });

  it('die zwei Spalten gehören zum Rückblick: ist er aus, sind sie gesperrt (ihr Wert bleibt), sonst frei', async () => {
    zeige({ anzeige: { rueckblick: false, spalteSchnitt: false } });
    await anzeigeDa();
    expect(haken('spalteSchnitt').disabled).toBe(true);
    expect(haken('spalteAbweichung').disabled).toBe(true);
    expect(haken('spalteSchnitt').checked).toBe(false);
    expect(haken('spalteAbweichung').checked).toBe(true);
    // Die anderen Haken bleiben frei.
    expect(haken('infosMeinerGruppen').disabled).toBe(false);
    cleanup();
    zeige({ anzeige: { rueckblick: true } });
    await anzeigeDa();
    expect(haken('spalteSchnitt').disabled).toBe(false);
    expect(haken('spalteAbweichung').disabled).toBe(false);
  });

  it('ChurchTools antwortet nicht: leiser Hinweis, die Haken bleiben bedienbar und zeigen die Auswahl', async () => {
    zeige({ fehler: true, anzeige: { minutenKnoepfe: false } });
    await anzeigeDa();
    expect(screen.getByRole('status').textContent).toMatch(/Noch nicht in ChurchTools gespeichert/);
    expect(haken('minutenKnoepfe').checked).toBe(false);
    expect(haken('minutenKnoepfe').disabled).toBe(false);
  });

  it('kein Hinweis, solange alles gespeichert ist', async () => {
    zeige();
    await anzeigeDa();
    expect(screen.queryByText(/Noch nicht in ChurchTools gespeichert/)).toBeNull();
  });
});
