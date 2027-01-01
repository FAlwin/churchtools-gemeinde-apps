// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { arbeitBeginnen, type EinteilungsStand } from '@shared/anmeldung/einteilung';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { GruppenFenster } from './GruppenFenster';

const stand: EinteilungsStand = {
  gruppen: [
    { key: '800', name: 'Rot', farbe: 0, fuer: 'alle' },
    { key: '801', name: 'Blau', farbe: 1, fuer: 'alle' },
  ],
  zu: {},
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: [] },
};

function zeigen(o: { darf?: boolean; mitNeuer?: boolean } = {}) {
  const onUebernehmen = vi.fn();
  const onClose = vi.fn();
  render(
    <GruppenFenster
      arbeit={arbeitBeginnen(stand)}
      anzahl={new Map([['800', 3]])}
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

describe('Gruppen bearbeiten', () => {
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
    expect(onUebernehmen).toHaveBeenCalledWith([
      { key: '801', name: 'Blau', farbe: 6, fuer: 'alle' },
      // Erste freie Farbe: Rot hat 0, Blau hatte 1.
      { key: 'neu-1', name: 'Grün', farbe: 2, fuer: 'alle' },
    ]);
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

  it('ohne Recht: nur ansehen', () => {
    zeigen({ darf: false });
    expect(screen.getByText(KEINE_GRUPPEN)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Übernehmen' })).toBeNull();
  });
});
