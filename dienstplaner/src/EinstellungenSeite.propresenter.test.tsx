// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import type { Versioniert } from '@shared/ct/versionierterWert';
import type { PpEinstellung, PpEinstellungStand } from '@shared/propresenter/einstellung';
import { rechnerText } from '@shared/propresenter/ablage';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { EinstellungenBereich } from './reiter';
import type { PpAblage } from './ladePropresenter';
import type { PpSchalterAnschluss } from './usePpSchalter';
import { PP_ERKLAERUNG } from './propresenterTexte';

// Die Anschlüsse kommen als Props – das Modul selbst soll nichts ans Netz schicken.
vi.mock('./ladePropresenter', () => ({
  ladePpAblage: () => Promise.reject(new Error('nicht im Test')),
  ladePpEinstellung: () => Promise.reject(new Error('nicht im Test')),
  speicherePpEinstellung: () => Promise.reject(new Error('nicht im Test')),
}));

/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“ auf der Einstellungen-Seite** (A17-3): steht im Abschnitt
 * „ProPresenter“, zählt in der Leiste als eine Änderung, speichert über deren „Speichern“, ein Konflikt überschreibt nichts.
 * Die Regeln des Dokuments prüft `shared/propresenter/einstellung.test.ts`.
 */
const ICH = { personId: 1, name: 'Alwin' };
const BEA = { personId: 2, name: 'Bea' };
const JETZT = Date.now();

const eineBruecke: PpAblage = {
  kategorie: 148,
  jetzt: JETZT,
  werte: [
    {
      id: 1,
      dataCategoryId: 148,
      value: rechnerText({
        kennung: '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e51',
        name: 'Mac-mini-von-ECG',
        zeit: JETZT - 20_000,
        version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
        termin: null,
        abgleich: null,
        pause: [],
        offen: [],
        quittung: null,
      }),
    },
  ],
};

const ppStand = (teil: Partial<PpEinstellungStand> = {}): PpEinstellungStand => ({
  inhalt: { mitschalten: true },
  gespeichert: null,
  unlesbar: false,
  fehler: null,
  ...teil,
});
const versioniert = (mitschalten: boolean, version: number): Versioniert<PpEinstellung> => ({
  version,
  zeit: 'z',
  von: BEA,
  inhalt: { mitschalten },
});

function zeige(
  o: {
    bereich?: EinstellungenBereich | null;
    darfAendern?: boolean;
    lesen?: PpSchalterAnschluss['lesen'];
    speichern?: PpSchalterAnschluss['speichern'];
  } = {},
) {
  const lesen = vi.fn(o.lesen ?? (() => Promise.resolve(ppStand())));
  const speichern = vi.fn<PpSchalterAnschluss['speichern']>(
    o.speichern ?? ((neu) => Promise.resolve({ ok: true, daten: versioniert(neu.mitschalten, 1) })),
  );
  render(
    <EinstellungenSeite
      bereich={o.bereich === undefined ? 'propresenter' : o.bereich}
      darfAendern={o.darfAendern ?? true}
      ich={ICH}
      zeitzone="Europe/Berlin"
      lesen={() =>
        Promise.resolve({
          betriebsart: STANDARD_BETRIEBSART,
          gespeichert: null,
          unlesbar: false,
          fehler: null,
        })
      }
      ppLesen={() => Promise.resolve(eineBruecke)}
      ppSchalter={{ lesen, speichern }}
    />,
  );
  return { lesen, speichern };
}

const schalter = () =>
  screen.findByRole<HTMLButtonElement>('button', {
    name: /ProPresenter schaltet die Live-Ansicht mit/,
  });
const an = (s: HTMLElement) => s.getAttribute('aria-pressed') === 'true';
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });

afterEach(cleanup);

describe('EinstellungenSeite – Schalter „ProPresenter schaltet mit“ (A17-3)', () => {
  it('ohne gespeicherten Wert an; Planer schaltet aus → eine Änderung, Speichern schreibt sie', async () => {
    const { speichern } = zeige();
    const s = await schalter();
    await waitFor(() => expect(s.disabled).toBe(false));
    expect(an(s)).toBe(true);
    expect(leiste()).toBeNull();
    fireEvent.click(s);
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern).toHaveBeenCalledWith({ mitschalten: false }, ICH, null);
    expect(an(s)).toBe(false);
  });

  it('nicht Planer: sieht den Schalter, kann ihn nicht ändern', async () => {
    zeige({
      darfAendern: false,
      lesen: () => Promise.resolve(ppStand({ inhalt: { mitschalten: false } })),
    });
    const s = await schalter();
    await waitFor(() => expect(an(s)).toBe(false));
    expect(s.disabled).toBe(true);
    expect(s.parentElement?.textContent).toContain('Ändern dürfen nur Planer.');
  });

  it('Lesefehler: gesperrt, Meldung und „Nochmal versuchen“', async () => {
    const { lesen } = zeige({
      lesen: () => Promise.resolve(ppStand({ fehler: 'voruebergehend' })),
    });
    const s = await schalter();
    expect(s.disabled).toBe(true);
    expect((await screen.findByRole('alert')).textContent).toContain('antwortet gerade nicht');
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    await waitFor(() => expect(lesen).toHaveBeenCalledTimes(2));
  });

  it('Konflikt: nichts überschrieben, der Stand des anderen steht da', async () => {
    zeige({
      lesen: () => Promise.resolve(ppStand()),
      speichern: () =>
        Promise.resolve({ ok: false, grund: 'konflikt', jetzt: versioniert(true, 3) }),
    });
    const s = await schalter();
    await waitFor(() => expect(s.disabled).toBe(false));
    fireEvent.click(s);
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'ProPresenter: Bea hat das inzwischen geändert',
    );
    expect(an(s)).toBe(true);
  });

  it('Verwerfen setzt den Schalter zurück', async () => {
    zeige();
    const s = await schalter();
    await waitFor(() => expect(s.disabled).toBe(false));
    fireEvent.click(s);
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    expect(an(s)).toBe(true);
    expect(leiste()).toBeNull();
  });
});

describe('EinstellungenSeite – ProPresenter kompakt (EO-3)', () => {
  it('Stand, Schalter und „Ändern dürfen nur Planer.“ stehen offen; die Erklärsätze erst unter „Wie funktioniert das?“', async () => {
    zeige({ darfAendern: false });
    const s = await schalter();
    await screen.findByRole('list', { name: /Mac-mini-von-ECG/ });
    expect(s.parentElement?.textContent).toContain('Ändern dürfen nur Planer.');
    for (const p of PP_ERKLAERUNG) expect(screen.queryByText(p.text)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Wie funktioniert das?' }));
    for (const p of PP_ERKLAERUNG) expect(screen.getByText(p.text)).toBeTruthy();
  });

  it('als Planer steht unter dem Schalter kein Satz mehr', async () => {
    zeige();
    const s = await schalter();
    expect(s.parentElement?.textContent).not.toContain('Ändern dürfen nur Planer.');
    expect(s.parentElement?.textContent).not.toContain('springt „Jetzt“');
  });
});
