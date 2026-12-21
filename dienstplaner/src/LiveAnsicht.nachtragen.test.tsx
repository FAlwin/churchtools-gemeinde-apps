// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ablaufZeileAus } from '@shared/ct/ablaufZeile';
import { liveListe, liveStandAus, type LiveGrund, type LiveStand } from '@shared/ct/liveAgenda';
import {
  korrekturSetzen,
  korrekturenZusammenfuehren,
  wechselAus,
  zusammenfuehren,
  type Korrektur,
  type Wechsel,
} from '@shared/ct/liveVerlauf';
import type { CtAgendaItem } from '@shared/ct/typen';
import type { VerlaufLesen, VerlaufSchreiben } from '@shared/dienstplan/liveVerlaufSpeicher';
import { LiveAnsicht } from './LiveAnsicht';

/**
 * **Dauer nachtragen in der Live-Ansicht** (Alwin 21.12.2026): Modus über „⋯“, Band mit „Fertig“, Stift an erledigten Punkten,
 * Steuern ruht. ChurchTools und der Speicher sind nachgebaut (Speicher führt Wechsel UND Korrekturen zusammen, wie der echte);
 * Fake-Timer wie in `LiveAnsicht.verlauf.test.tsx`.
 */
const T = 216;
const T0 = Date.parse('2027-03-07T09:00:00Z');
const ISO = (t: number) => new Date(t).toISOString();

const TITEL = ['Begrüßung', 'Lobpreis', 'Predigt', 'Ansagen', 'Segen'];
const ITEMS: CtAgendaItem[] = TITEL.map((titel, i) => ({
  id: 100 + i,
  title: titel,
  type: 'text',
  duration: 300,
  startTimes: { [String(T)]: ISO(T0 + i * 300_000) },
}));
const ZEILEN = ITEMS.map((i) => ablaufZeileAus(i, T, 'Europe/Berlin'));

function stand(stelle: number | null, seit: string | null, zusatz = 0): LiveStand {
  return liveStandAus({
    pos_id: stelle === null ? null : String(stelle),
    switchdate: seit,
    addseconds: String(zusatz),
    category_id: '2',
    currentTime: Date.now(),
  }) as LiveStand;
}

function zeige(
  o: {
    steuern?: boolean;
    korrekturen?: Korrektur[];
    wechsel?: Wechsel[];
    start?: { stelle: number; seit: number };
  } = {},
) {
  const ct = {
    stelle: (o.start?.stelle ?? 1) as number | null,
    seit: ISO(o.start?.seit ?? T0) as string | null,
    zusatz: 0,
  };
  const lesen = vi.fn(() =>
    Promise.resolve({ ok: true, stand: stand(ct.stelle, ct.seit, ct.zusatz) } as const),
  );
  const schreiben = vi.fn(
    (
      _t: number,
      _a: number,
      ziel: { stelle: number; zusatzSek: number },
    ): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }> => {
      if (ziel.stelle !== ct.stelle) ct.seit = ISO(Date.now());
      ct.stelle = ziel.stelle;
      ct.zusatz = ziel.zusatzSek;
      return Promise.resolve({ ok: true, stand: stand(ct.stelle, ct.seit, ct.zusatz) });
    },
  );
  const s = { wechsel: o.wechsel ?? [], korrekturen: o.korrekturen ?? [] };
  const stand0 = (): Extract<VerlaufSchreiben, { ok: true }> => ({
    ok: true,
    wechsel: [...s.wechsel],
    ausnahmen: [],
    korrekturen: [...s.korrekturen],
  });
  const verlaufLesen = vi.fn(
    (_t: number): Promise<VerlaufLesen> =>
      Promise.resolve({ ...stand0(), vorhanden: s.wechsel.length > 0 }),
  );
  const verlaufSchreiben = vi.fn((_t: number, neue: readonly Wechsel[]) => {
    s.wechsel = zusammenfuehren(s.wechsel, neue);
    return Promise.resolve<VerlaufSchreiben>(stand0());
  });
  const korrekturenSchreiben = vi.fn((_t: number, neue: readonly Korrektur[]) => {
    s.korrekturen = korrekturenZusammenfuehren(s.korrekturen, neue);
    return Promise.resolve<VerlaufSchreiben>(stand0());
  });
  const onSchliessen = vi.fn();
  render(
    <LiveAnsicht
      titel="Gottesdienst"
      tag="2027-03-07"
      beginn="10:00"
      terminId={T}
      agendaId={126}
      items={ITEMS}
      zeilen={ZEILEN}
      infoGruppen={[]}
      zeitzone="Europe/Berlin"
      onSchliessen={onSchliessen}
      steuern={o.steuern ?? true}
      lesen={lesen}
      schreiben={schreiben}
      ablaufLesen={() => Promise.resolve({ id: 126, items: ITEMS })}
      betriebsartLesen={() =>
        Promise.resolve({
          betriebsart: 'klicken',
          leitungSteuert: true,
          gespeichert: null,
          unlesbar: false,
          fehler: null,
        })
      }
      verlaufLesen={verlaufLesen}
      verlaufSchreiben={verlaufSchreiben}
      korrekturenSchreiben={korrekturenSchreiben}
    />,
  );
  return { ct, s, korrekturenSchreiben, onSchliessen };
}

const fertig = () => act(() => vi.advanceTimersByTimeAsync(0));
const spulen = (msec: number) => act(() => vi.advanceTimersByTimeAsync(msec));
const knopf = (name: string) => screen.getByRole('button', { name });
const klick = async (name: string) => {
  fireEvent.click(knopf(name));
  await fertig();
};
const menue = () => {
  fireEvent.click(knopf('Mehr – Live'));
  return screen.queryByRole('menuitem', { name: 'Dauer nachtragen …' });
};
const band = () => screen.queryByText('Dauer nachtragen', { selector: 'b' });
const konto = () => screen.getByLabelText('Zeitkonto').textContent;
const zeileVon = (titel: string) =>
  within(screen.getByRole('list', { name: 'Ablauf' }))
    .getByText(titel, { selector: 'span' })
    .closest('li') as HTMLElement;

/** Begrüßung läuft 4:10, dann „Weiter“ – Lobpreis läuft. */
async function begruessungErledigt() {
  await fertig();
  await spulen(250_000);
  await klick('Zum nächsten Punkt');
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Dauer nachtragen – der Modus', () => {
  it('erst, wenn ein Punkt erledigt ist', async () => {
    zeige();
    await fertig();
    expect(menue()).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Zurücksetzen' })).toBeTruthy();
  });

  it('ohne Steuer-Recht kein „⋯“ (auch wenn etwas erledigt ist)', async () => {
    const { s } = zeige({ steuern: false });
    s.wechsel = [];
    await fertig();
    expect(screen.queryByRole('button', { name: 'Mehr – Live' })).toBeNull();
  });

  it('⋯ → Band mit „Fertig“; Stift nur an erledigten Punkten; Weiter/Zurück/±1 Min ruhen – „Fertig“ beendet', async () => {
    zeige();
    await begruessungErledigt();
    expect(zeileVon('Begrüßung').querySelector('button')).toBeNull();
    fireEvent.click(menue()!);
    expect(band()).toBeTruthy();
    expect(knopf('Dauer nachtragen: Begrüßung')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dauer nachtragen: Lobpreis' })).toBeNull();
    expect((knopf('Zum nächsten Punkt') as HTMLButtonElement).disabled).toBe(true);
    expect((knopf('Zum vorigen Punkt') as HTMLButtonElement).disabled).toBe(true);
    expect((knopf('Eine Minute mehr') as HTMLButtonElement).disabled).toBe(true);
    await klick('Fertig');
    expect(band()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dauer nachtragen: Begrüßung' })).toBeNull();
    expect((knopf('Zum nächsten Punkt') as HTMLButtonElement).disabled).toBe(false);
  });

  it('ein Tipp auf die Zeile öffnet das Fenster – aber nur im Modus', async () => {
    zeige();
    await begruessungErledigt();
    fireEvent.click(zeileVon('Begrüßung'));
    expect(screen.queryByRole('dialog', { name: 'Dauer nachtragen' })).toBeNull();
    fireEvent.click(menue()!);
    fireEvent.click(zeileVon('Begrüßung'));
    expect(screen.getByRole('dialog', { name: 'Dauer nachtragen' })).toBeTruthy();
  });

  it('Speichern: Korrektur festgehalten, Etikett „nachgetragen“, ± neu – Zeitkonto unverändert, der Modus bleibt', async () => {
    const { korrekturenSchreiben } = zeige();
    await begruessungErledigt();
    await spulen(30_000);
    const kontoVorher = konto();
    expect(screen.getByLabelText('Plus/Minus +0:50')).toBeTruthy();
    fireEvent.click(menue()!);
    await klick('Dauer nachtragen: Begrüßung');
    const fenster = screen.getByRole('dialog', { name: 'Dauer nachtragen' });
    expect(within(fenster).getByText(/Gemessen: 4:10/)).toBeTruthy();
    fireEvent.click(within(fenster).getByRole('button', { name: 'Wie geplant (5:00)' }));
    fireEvent.click(within(fenster).getByRole('button', { name: 'Speichern' }));
    await fertig();
    expect(korrekturenSchreiben).toHaveBeenCalledTimes(1);
    expect(korrekturenSchreiben.mock.calls[0][1]).toEqual([
      { punkt: 100, zeit: expect.any(Number) as number, sek: 300 },
    ]);
    expect(screen.queryByRole('dialog', { name: 'Dauer nachtragen' })).toBeNull();
    expect(within(zeileVon('Begrüßung')).getByText('nachgetragen')).toBeTruthy();
    expect(screen.getByLabelText('Plus/Minus ±0:00')).toBeTruthy();
    expect(konto()).toBe(kontoVorher);
    expect(band()).toBeTruthy();
  });

  it('eine Korrektur eines anderen Geräts kommt mit dem Lesen – auch auf einem Gerät, das nur zusieht', async () => {
    const liste = liveListe(ITEMS, T);
    vi.setSystemTime(T0 + 280_000);
    const { korrekturenSchreiben } = zeige({
      steuern: false,
      wechsel: [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 250_000)],
      start: { stelle: 2, seit: T0 + 250_000 },
      korrekturen: [korrekturSetzen([], 100, 300, T0)],
    });
    await fertig();
    expect(within(zeileVon('Begrüßung')).getByText('nachgetragen')).toBeTruthy();
    expect(screen.getByLabelText('Plus/Minus ±0:00')).toBeTruthy();
    expect(korrekturenSchreiben).not.toHaveBeenCalled();
  });

  it('Escape: mit offenem Fenster schließt es nur das Fenster, im Modus beendet es den Modus – „Live“ bleibt offen', async () => {
    const { onSchliessen } = zeige();
    await begruessungErledigt();
    fireEvent.click(menue()!);
    await klick('Dauer nachtragen: Begrüßung');
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(document, { key: 'Escape' });
    await fertig();
    expect(screen.queryByRole('dialog', { name: 'Dauer nachtragen' })).toBeNull();
    expect(band()).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    await fertig();
    expect(band()).toBeNull();
    expect(onSchliessen).not.toHaveBeenCalled();
  });
});
