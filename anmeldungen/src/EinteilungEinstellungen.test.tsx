// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { arbeitBeginnen, type EinteilungsStand } from '@shared/anmeldung/einteilung';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { FRAGE_FEHLT } from './einteilungTexte';
import { EinteilungEinstellungen } from './EinteilungEinstellungen';
import type { GeladenePerson } from './einteilungLaden';

const stand: EinteilungsStand = {
  gruppen: [
    { key: '800', name: 'Rot', farbe: 0, fuer: 'alle' },
    { key: '801', name: 'Blau', farbe: 1, fuer: 'alle' },
  ],
  zu: { 1: '800', 2: '800', 9: '800' },
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: [] },
};

const person = (id: number, antwort?: string, inLeitung = false): GeladenePerson => ({
  id,
  vor: `P${id}`,
  nach: '',
  inLeitung,
  antworten: { 60: antwort ? [antwort] : [] },
  geburtstag: null,
  sexId: null,
  bild: null,
});
const PERSONEN = [person(1, '10'), person(2, '11'), person(3, '12'), person(9, undefined, true)];
const FRAGE = {
  feld: 60,
  frage: 'Ich komme als …',
  antworten: [
    { id: '10', name: 'Teilnehmer' },
    { id: '11', name: 'Mitarbeiter' },
    { id: '12', name: 'Küche' },
  ],
};

function zeigen(
  o: {
    darf?: boolean;
    mitNeuer?: boolean;
    fragen?: (typeof FRAGE)[];
    mitarbeiter?: EinteilungsStand['personen']['mitarbeiter'];
  } = {},
) {
  const onUebernehmen = vi.fn();
  const onClose = vi.fn();
  render(
    <EinteilungEinstellungen
      arbeit={arbeitBeginnen({
        ...stand,
        personen: { ...stand.personen, mitarbeiter: o.mitarbeiter ?? null },
      })}
      personen={PERSONEN}
      fragen={o.fragen ?? [FRAGE]}
      darf={o.darf ?? true}
      mitNeuer={o.mitNeuer ?? false}
      onUebernehmen={onUebernehmen}
      onClose={onClose}
    />,
  );
  return { onUebernehmen, onClose };
}
const knopf = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const tippe = (name: string) => fireEvent.click(knopf(name));
const name = (i: number) =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `Name der Gruppe ${i}` });
/** Der Klick daneben: auf den Schleier hinter dem Fenster. */
const daneben = () => {
  const schleier = screen.getByRole('dialog').parentElement!;
  fireEvent.pointerDown(schleier);
  fireEvent.mouseDown(schleier);
  fireEvent.mouseUp(schleier);
  fireEvent.click(schleier);
};

describe('Einstellungen: Gruppen', () => {
  it('leere und doppelte Namen: am Feld gesagt, „Übernehmen“ gesperrt', () => {
    zeigen();
    fireEvent.change(name(2), { target: { value: ' rot ' } });
    expect(screen.getAllByText('Diesen Namen gibt es schon.')).toHaveLength(2);
    expect(knopf('Übernehmen').disabled).toBe(true);
    fireEvent.change(name(2), { target: { value: ' ' } });
    expect(screen.getByText('Bitte gib einen Namen ein.')).toBeTruthy();
    expect(name(2).getAttribute('aria-invalid')).toBe('true');
  });

  it('die frische leere Zeile meckert erst, wenn man weiter ist – „Übernehmen“ bleibt trotzdem gesperrt', () => {
    zeigen({ mitNeuer: true });
    expect(screen.queryByText('Bitte gib einen Namen ein.')).toBeNull();
    expect(knopf('Übernehmen').disabled).toBe(true);
    tippe('Gruppe');
    // Jetzt ist die vierte frisch, die dritte wurde leer verlassen.
    expect(screen.getAllByText('Bitte gib einen Namen ein.')).toHaveLength(1);
    expect(name(3).getAttribute('aria-invalid')).toBe('true');
  });

  it('Farbe, Reihenfolge, Löschen und Neues gehen erst mit „Übernehmen“ raus', () => {
    const { onUebernehmen } = zeigen({ mitNeuer: true });
    fireEvent.change(name(3), { target: { value: ' Grün ' } });
    tippe('Farbe von Blau: Orange');
    tippe('Rosa');
    tippe('Blau nach oben');
    tippe('Rot löschen');
    expect(screen.getByText('3 Personen haben danach keine Gruppe.')).toBeTruthy();
    expect(onUebernehmen).not.toHaveBeenCalled();
    tippe('Übernehmen');
    expect(onUebernehmen).toHaveBeenCalledWith({
      gruppen: [
        { key: '801', name: 'Blau', farbe: 6, fuer: 'alle' },
        // Erste freie Farbe: Rot hat 0, Blau hatte 1.
        { key: 'neu-1', name: 'Grün', farbe: 2, fuer: 'alle' },
      ],
      mitarbeiter: null,
    });
  });

  it('der Klick daneben verwirft nichts, wenn etwas geändert ist', () => {
    const { onClose } = zeigen();
    daneben();
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.change(name(1), { target: { value: 'Gelb' } });
    daneben();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('nennt den Hinweis zu heiklen Namen; ohne Recht nur ansehen', () => {
    zeigen();
    expect(screen.getByText(/Bitte keine heiklen Namen/)).toBeTruthy();
  });

  it('für wen eine Gruppe ist', () => {
    const { onUebernehmen } = zeigen();
    const fuer = screen.getByRole('combobox', { name: 'Für wen ist Blau?' });
    fireEvent.change(fuer, { target: { value: 'ma' } });
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].gruppen.map((g: { fuer: string }) => g.fuer)).toEqual([
      'alle',
      'ma',
    ]);
  });

  it('ohne Recht: Gruppen nur ansehen, Personen trotzdem einstellen', () => {
    const { onUebernehmen } = zeigen({ darf: false });
    expect(screen.getByText(KEINE_GRUPPEN)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    tippe('Personen');
    frageWaehlen('60');
    tippe('Übernehmen');
    expect(onUebernehmen).toHaveBeenCalledWith({
      gruppen: stand.gruppen,
      mitarbeiter: { feld: 60, antworten: ['11'] },
    });
  });
});

const frageWaehlen = (wert: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Frage im Formular' }), {
    target: { value: wert },
  });
const haken = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });

describe('Einstellungen: Personen', () => {
  it('Frage wählen: „Mitarbeiter“ ist angehakt, weitere gehen dazu; es steht da, wie viele es sind', () => {
    const { onUebernehmen } = zeigen();
    tippe('Personen');
    expect(screen.getByText(/^1 Mitarbeiter, davon 1 aus der Leitung/)).toBeTruthy();
    frageWaehlen('60');
    expect([haken('Teilnehmer').checked, haken('Mitarbeiter').checked]).toEqual([false, true]);
    fireEvent.click(haken('Küche'));
    expect(screen.getByText(/^3 Mitarbeiter, davon 1 aus der Leitung/)).toBeTruthy();
    fireEvent.click(haken('Mitarbeiter'));
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toEqual({ feld: 60, antworten: ['12'] });
  });

  it('bestehende Einteilung ohne Wahl: ein Vorschlag zum Anhaken, von selbst ändert sich nichts', () => {
    const { onUebernehmen } = zeigen();
    tippe('Personen');
    expect(haken('Vorschlag: Ich komme als … „Mitarbeiter“').checked).toBe(false);
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toBeNull();
    fireEvent.click(haken('Vorschlag: Ich komme als … „Mitarbeiter“'));
    expect(screen.queryByText(/^Vorschlag/)).toBeNull();
    expect(haken('Mitarbeiter').checked).toBe(true);
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toEqual({ feld: 60, antworten: ['11'] });
  });

  it('passen zwei Fragen, schlägt das Fenster keine vor', () => {
    zeigen({ fragen: [FRAGE, { ...FRAGE, feld: 61, frage: 'Ich helfe als …' }] });
    tippe('Personen');
    expect(screen.queryByText(/^Vorschlag/)).toBeNull();
  });

  it('keine Antwort angehakt oder „Keine Frage“: nur die Leitung', () => {
    const { onUebernehmen } = zeigen({ mitarbeiter: { feld: 60, antworten: ['11'] } });
    tippe('Personen');
    fireEvent.click(haken('Mitarbeiter'));
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toBeNull();
    frageWaehlen('');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByText(/^Vorschlag/)).toBeTruthy();
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toBeNull();
  });

  it('die Frage gibt es nicht mehr: gesagt, und „Übernehmen“ wirft die Wahl nicht still weg', () => {
    const mitarbeiter = { feld: 77, antworten: ['5'] };
    const { onUebernehmen } = zeigen({ mitarbeiter });
    tippe('Personen');
    expect(screen.getByText(FRAGE_FEHLT)).toBeTruthy();
    tippe('Übernehmen');
    expect(onUebernehmen.mock.lastCall![0].mitarbeiter).toEqual(mitarbeiter);
  });

  it('keine passende Frage im Formular: sagt, wie es geht', () => {
    zeigen({ fragen: [] });
    tippe('Personen');
    expect(screen.getByText(/^Nur die Leitung\./)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('fehlt unter „Gruppen“ ein Name, steht das auch hier', () => {
    zeigen({ mitNeuer: true });
    tippe('Personen');
    expect(knopf('Übernehmen').disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('Unter „Gruppen“ fehlt noch ein Name');
  });
});
