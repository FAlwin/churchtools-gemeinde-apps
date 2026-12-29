// @vitest-environment jsdom
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { RollenJe } from '@shared/ct/einrichtungAuswahl';
import { mitVorschlag, type TeamZeile } from '@shared/anmeldung/teamSoll';
import { TeamsFrage } from './TeamsFrage';

const GRUPPEN = [
  { id: 7, name: 'Technik' },
  { id: 9, name: 'Lobpreisteam' },
];
const KALENDER = [{ id: 2, name: 'Gottesdienst' }];
const ROLLEN: RollenJe = {
  9: [
    { id: 91, name: 'Leiter' },
    { id: 92, name: 'Mitarbeiter' },
  ],
};

/** Wie im Assistenten: Der Vorschlag wird aus den geladenen Rollen abgeleitet. */
function Probe({
  start = [],
  rollen = ROLLEN,
  kalender = KALENDER,
  onWahl,
}: {
  start?: TeamZeile[];
  rollen?: RollenJe;
  kalender?: typeof KALENDER | null;
  onWahl: (t: TeamZeile[]) => void;
}) {
  const [zeilen, setZeilen] = useState(start);
  return (
    <TeamsFrage
      gruppen={GRUPPEN}
      kalender={kalender}
      rollen={rollen}
      laedt={false}
      wahl={mitVorschlag(zeilen, rollen)}
      onWahl={(t) => {
        onWahl(t);
        setZeilen(t);
      }}
    />
  );
}
const haken = (gruppe: RegExp, name: string) =>
  within(screen.getByRole('group', { name: gruppe })).getByRole<HTMLInputElement>('checkbox', {
    name,
  });
const dazu = (id: number) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Team' }), { target: { value: id } });

describe('Schritt „Teams“', () => {
  it('ein dazugenommenes Team beginnt mit dem Vorschlag; Kalender sind nie vorgewählt', () => {
    render(<Probe onWahl={vi.fn()} />);
    dazu(9);
    expect(haken(/^Legt/, 'Leiter').checked).toBe(true);
    expect(haken(/^Legt/, 'Mitarbeiter').checked).toBe(false);
    expect(haken(/^Bearbeitet/, 'Mitarbeiter').checked).toBe(true);
    // Wer einrichtet, bearbeitet auch – das lässt sich hier nicht wegnehmen.
    expect(haken(/^Bearbeitet/, 'Leiter')).toMatchObject({ checked: true, disabled: true });
    expect(haken(/^Stellt/, 'Gottesdienst').checked).toBe(false);
  });

  it('nach einer Änderung kommt der Vorschlag nicht zurück; eine Rolle steht nur an einer Stelle', () => {
    const onWahl = vi.fn();
    render(<Probe onWahl={onWahl} />);
    dazu(9);
    fireEvent.click(haken(/^Legt/, 'Leiter'));
    expect(haken(/^Legt/, 'Leiter').checked).toBe(false);
    fireEvent.click(haken(/^Legt/, 'Mitarbeiter'));
    expect(onWahl).toHaveBeenLastCalledWith([
      { id: 9, einrichten: [92], bearbeiten: [], kalender: [] },
    ]);
  });

  it('ein gespeichertes Team bleibt, wie es gespeichert ist', () => {
    render(
      <Probe
        start={[{ id: 9, einrichten: [], bearbeiten: [92], kalender: [] }]}
        onWahl={vi.fn()}
      />,
    );
    expect(haken(/^Legt/, 'Leiter').checked).toBe(false);
    // Ohne Rolle, die anlegt, gibt es auch keine Kalender zu wählen.
    expect(screen.queryByRole('group', { name: /^Stellt/ })).toBeNull();
  });

  it('sind Rollen oder Kalender nicht zu sehen, steht es da', () => {
    const { unmount } = render(<Probe rollen={{ 9: [] }} onWahl={vi.fn()} />);
    dazu(9);
    expect(screen.getByText(/Rollen dieses Teams sind für dich/)).toBeTruthy();
    unmount();
    render(<Probe kalender={null} onWahl={vi.fn()} />);
    dazu(9);
    expect(screen.getByText(/Die Kalender sind für dich/)).toBeTruthy();
  });

  it('aus der Auswahl nehmen', () => {
    const onWahl = vi.fn();
    render(<Probe onWahl={onWahl} />);
    dazu(9);
    fireEvent.click(screen.getByRole('button', { name: 'Lobpreisteam aus der Auswahl nehmen' }));
    expect(onWahl).toHaveBeenLastCalledWith([]);
  });
});
