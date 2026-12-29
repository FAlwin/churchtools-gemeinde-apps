// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { EinladungBereich } from './EinladungBereich';
import { einladungEinrichten, einladungLesen } from './einladung';

/** Der Bereich „Einladung zu ChurchTools“ im Fenster „Einstellungen der Gemeinde“ (L4) – Lesen ersetzt. */
vi.mock('./einladung', () => ({ einladungLesen: vi.fn(), einladungEinrichten: vi.fn() }));
const lesen = vi.mocked(einladungLesen);
const knopf = () => screen.queryByRole('button', { name: 'Einrichten …' });

describe('Bereich „Einladung zu ChurchTools“', () => {
  it('nicht eingerichtet: „Einrichten …“ führt in die Einrichtung und schreibt selbst nichts', async () => {
    lesen.mockResolvedValue({ art: 'fehlt' });
    const onEinrichten = vi.fn();
    render(<EinladungBereich onEinrichten={onEinrichten} />);
    expect(await screen.findByText('Noch nicht eingerichtet.')).toBeTruthy();
    fireEvent.click(knopf()!);
    expect(onEinrichten).toHaveBeenCalledTimes(1);
    expect(einladungEinrichten).not.toHaveBeenCalled();
  });

  it('ohne „Berechtigungen verwalten“: kein Knopf, sondern an wen man sich wendet', async () => {
    lesen.mockResolvedValue({ art: 'unvollstaendig', id: 7, name: 'Zugang', was: ['den Ablauf'] });
    render(<EinladungBereich />);
    const text = (await screen.findByText(/nicht vollständig eingerichtet/)).textContent;
    expect(text).toContain('Es fehlt: den Ablauf.');
    expect(text).toContain('Berechtigungen verwalten darf');
    expect(knopf()).toBeNull();
  });

  it('eingerichtet: Gruppe genannt, kein Knopf; ein entzogenes Recht wird gesagt', async () => {
    lesen.mockResolvedValue({ art: 'eingerichtet', id: 77, name: 'Zugang', rechtEntzogen: true });
    render(<EinladungBereich onEinrichten={vi.fn()} />);
    const text = (await screen.findByText(/Eingerichtet: Gruppe „Zugang“ \(Nr\. 77\)/)).textContent;
    expect(text).toContain('in ChurchTools entzogen');
    expect(knopf()).toBeNull();
  });

  it('vorübergehender Fehler beim Lesen: Meldung und „Noch einmal versuchen“ – kein „Einrichten …“', async () => {
    lesen.mockRejectedValue(new ApiError(503, 'ChurchTools antwortet nicht.'));
    render(<EinladungBereich onEinrichten={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Noch einmal versuchen' })).toBeTruthy();
    expect(knopf()).toBeNull();
  });
});
