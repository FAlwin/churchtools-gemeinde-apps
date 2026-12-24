// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { flowSetzen } from '@shared/lieder/chordpro';
import { ApiError } from '../services/api';

/**
 * Ablauf direkt am Liedblatt (#1216). Geprüft wird, WAS geschrieben wird: der gespeicherte Text mit genau der Flow-Zeile,
 * die `flowSetzen` für die Kärtchen schreibt (keine zweite Flow-Logik), über denselben Weg wie der Editor
 * (`versionSchreiben`) – an einer Version als Änderung, am Original als neue Version mit Namen.
 */
const pushSetting = vi.fn();
vi.mock('../services/userSettings', () => ({
  pushSetting: (...a: unknown[]) => pushSetting(...a),
}));

const { AblaufFenster } = await import('./AblaufFenster');

/** Transponiert wird nichts – Akkorde in G, Kopf mit Tonart: Der Rest muss Zeichen für Zeichen bleiben. */
const TEXT = '{title: Lied}\n{key: G}\n{comment: Vers}\n[G]v\n{comment: Chorus}\n[D]c';

/** Der Text, den `flowSetzen` für diese Kärtchen ergibt – der Erzeuger, kein abgeschriebenes Literal. */
function mitFlow(eintraege: string[]): string {
  const a = flowSetzen(TEXT, eintraege);
  if (!a) throw new Error('keine Änderung');
  return TEXT.slice(0, a.from) + a.insert + TEXT.slice(a.to);
}

type Schreiben = (text: string, name: string, neu: boolean) => Promise<unknown>;

function zeige(
  over: { isOriginal?: boolean; schreiben?: ReturnType<typeof vi.fn<Schreiben>> } = {},
) {
  const h = {
    schreiben: over.schreiben ?? vi.fn<Schreiben>().mockResolvedValue({}),
    onGespeichert: vi.fn(),
    onClose: vi.fn(),
    zurueck: vi.fn(),
  };
  render(
    <AblaufFenster
      text={TEXT}
      isOriginal={over.isOriginal ?? false}
      versionName="Akustik"
      schreiben={h.schreiben}
      onGespeichert={h.onGespeichert}
      onClose={h.onClose}
      zurueck={h.zurueck}
    />,
  );
  return h;
}

const speichernKnopf = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  pushSetting.mockReset();
});

describe('AblaufFenster (#1216)', () => {
  it('an einer Version: schreibt den gespeicherten Text mit der Flow-Zeile der Kärtchen – Name bleibt', async () => {
    const h = zeige();
    // Ohne Änderung gibt es nichts zu speichern.
    expect(speichernKnopf(/^Speichern$/)).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Chorus' })); // „+ Chorus“
    expect(speichernKnopf(/^Speichern$/)).toHaveProperty('disabled', false);
    await act(async () => fireEvent.click(speichernKnopf(/^Speichern$/)));
    expect(h.schreiben).toHaveBeenCalledWith(
      mitFlow(['Vers', 'Chorus', 'Chorus']),
      'Akustik',
      false,
    );
    expect(h.onGespeichert).toHaveBeenCalledWith('Ablauf gespeichert.');
    expect(h.onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Gilt für alle, die die Version „Akustik“ ansehen.')).toBeTruthy();
  });

  it('„Wie im Text“ nimmt eine vorhandene Flow-Zeile wieder heraus', async () => {
    const h = vi.fn<Schreiben>().mockResolvedValue({});
    render(
      <AblaufFenster
        text={mitFlow(['Chorus', 'Vers'])}
        isOriginal={false}
        versionName="Akustik"
        schreiben={h}
        onGespeichert={vi.fn()}
        onClose={vi.fn()}
        zurueck={vi.fn()}
      />,
    );
    // Der Knopf der Kärtchen – nicht die gleichnamige Stufe der persönlichen Auswahl darunter.
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Ablauf' })).getByRole('button', {
        name: 'Wie im Text',
      }),
    );
    await act(async () => fireEvent.click(speichernKnopf(/^Speichern$/)));
    expect(h).toHaveBeenCalledWith(TEXT, 'Akustik', false);
  });

  it('am Original: neue Version, erst mit Namen speicherbar', async () => {
    const h = zeige({ isOriginal: true });
    fireEvent.click(screen.getByRole('button', { name: 'Vers' }));
    expect(speichernKnopf(/Als Version speichern/)).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Name der neuen Version'), {
      target: { value: '  Gottesdienst ' },
    });
    await act(async () => fireEvent.click(speichernKnopf(/Als Version speichern/)));
    expect(h.schreiben).toHaveBeenCalledWith(
      mitFlow(['Vers', 'Chorus', 'Vers']),
      'Gottesdienst',
      true,
    );
    expect(h.onGespeichert).toHaveBeenCalledWith(
      'Version „Gottesdienst“ mit eigenem Ablauf angelegt.',
    );
  });

  it('lehnt ChurchTools ab, steht die Meldung im Fenster – es bleibt offen, nichts geht verloren', async () => {
    const h = zeige({
      isOriginal: true,
      schreiben: vi
        .fn<Schreiben>()
        .mockRejectedValue(new ApiError(409, 'Es gibt bereits eine Version „X“.')),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vers' }));
    fireEvent.change(screen.getByLabelText('Name der neuen Version'), { target: { value: 'X' } });
    await act(async () => fireEvent.click(speichernKnopf(/Als Version speichern/)));
    expect(screen.getByRole('alert').textContent).toBe('Es gibt bereits eine Version „X“.');
    expect(h.onClose).not.toHaveBeenCalled();
    expect(speichernKnopf(/Als Version speichern/)).toHaveProperty('disabled', false);
  });

  it('die persönliche Anzeige steht NICHT im Fenster – Speichern gilt nur für die Kärtchen (Alwin, 30.11.2026)', () => {
    zeige();
    expect(screen.queryByRole('group', { name: 'Auf meinem Blatt' })).toBeNull();
    expect(screen.queryByText('Wie gesungen')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Ablauf ändern' })).toBeTruthy();
  });
});

describe('eigener Eintrag im Fenster (24.12.2026)', () => {
  const klick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('solange er noch im Feld steht, ist Speichern gesperrt – danach steht er in der Flow-Zeile', async () => {
    const h = zeige();
    klick('Chorus');
    klick('Eigener Eintrag …');
    expect((speichernKnopf(/^Speichern$/) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Speichern geht wieder nach „Hinzufügen“/)).toBeTruthy();
    klick('Hinzufügen');
    await act(async () => klick('Speichern'));
    expect(h.schreiben).toHaveBeenCalledWith(
      mitFlow(['Vers', 'Chorus', 'Chorus', 'Zwischenspiel']),
      'Akustik',
      false,
    );
  });

  it('abgebrochen: Speichern geht wieder, ohne den Eintrag', async () => {
    const h = zeige();
    klick('Chorus');
    klick('Eigener Eintrag …');
    klick('Doch nicht');
    await act(async () => klick('Speichern'));
    expect(h.schreiben).toHaveBeenCalledWith(
      mitFlow(['Vers', 'Chorus', 'Chorus']),
      'Akustik',
      false,
    );
  });

  it('Escape schließt das Fenster nicht, solange ein Eintrag im Feld steht', () => {
    const h = zeige();
    klick('Eigener Eintrag …');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(h.onClose).not.toHaveBeenCalled();
  });
});
