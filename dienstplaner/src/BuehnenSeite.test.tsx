// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { CtAgenda, CtEvent } from '@shared/ct/typen';
import { BUEHNE_ATTRIBUT, BuehnenSeite, FLAECHE_ATTRIBUT } from './BuehnenSeite';
import { ABLAUF_VORGABE } from '@shared/propresenter/buehne';
import { _anmeldeSperreLoesen } from './buehnenAnmeldung';
import type { BuehnenAdresse } from './reiter';
import { useBuehnenLesen } from './useBuehnenQuelle';
import { renderHook } from '@testing-library/react';

const ct = vi.hoisted(() => ({
  ctDaten: vi.fn<(pfad: string) => Promise<unknown>>(),
  ctAnfrage: vi.fn<(pfad: string) => Promise<unknown>>(),
  ladeAblauf: vi.fn<(id: number) => Promise<CtAgenda | null>>(),
  ladeLive: vi.fn<(e: number, a: number) => Promise<LiveLesen>>(),
}));
vi.mock('@ui/ct/verbindung', () => ({ ctDaten: ct.ctDaten, ctAnfrage: ct.ctAnfrage }));
vi.mock('./ladeBeiwerk', () => ({ ladeAblauf: ct.ladeAblauf }));
vi.mock('./ladeLive', () => ({ ladeLive: ct.ladeLive }));
type LiveLesen = Awaited<ReturnType<typeof import('./ladeLive').ladeLive>>;
const liveOk = (): LiveLesen => ({
  ok: true,
  stand: { stelle: 1, seit: Date.now() - 60_000, zusatzSek: 0, serverZeit: Date.now() },
});
vi.mock('./ladeVerlauf', () => ({
  ladeVerlauf: () => Promise.resolve({ ok: true, wechsel: [], ausnahmen: [], korrekturen: [] }),
  schreibeVerlauf: () => Promise.reject(new Error('Die Bühne schreibt nie')),
}));
vi.mock('./ladeEinstellungen', () => ({
  ladeEinstellungen: () =>
    Promise.resolve({
      betriebsart: 'bis-beginn',
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
}));

const SCHLUESSEL = 'GEHEIM-schluessel-123';
// jsdom misst keine Größe – die Fassung fest.
const ADRESSE: BuehnenAdresse = {
  schluessel: SCHLUESSEL,
  ansicht: 'voll',
  zustaende: false,
  schwarz: false,
  ...ABLAUF_VORGABE,
};
const termin = (): CtEvent => ({
  id: 397,
  name: 'Gottesdienst',
  startDate: new Date(Date.now() - 5 * 60_000).toISOString(),
  endDate: new Date(Date.now() + 3 * 3600_000).toISOString(),
});
const ablauf = (): CtAgenda => ({
  id: 77,
  items: [
    {
      id: 1,
      title: 'Begrüßung',
      duration: 600,
      startTimes: { '397': new Date(Date.now() - 5 * 60_000).toISOString() },
    },
    {
      id: 2,
      title: 'Predigt',
      duration: 1800,
      startTimes: { '397': new Date(Date.now() + 5 * 60_000).toISOString() },
    },
  ],
});

beforeEach(() => {
  _anmeldeSperreLoesen();
  ct.ctAnfrage.mockResolvedValue({});
  ct.ctDaten.mockImplementation((p) =>
    Promise.resolve(p === '/whoami' ? { id: 9 } : p.startsWith('/events') ? [termin()] : null),
  );
  ct.ladeAblauf.mockImplementation(() => Promise.resolve(ablauf()));
  ct.ladeLive.mockImplementation(() => Promise.resolve(liveOk()));
});
afterEach(() => vi.unstubAllGlobals());

const flaeche = () => document.body.querySelector<HTMLElement>(`[${FLAECHE_ATTRIBUT}]`);

describe('BuehnenSeite', () => {
  it('blendet ChurchTools nur aus, solange sie steht: Attribut am <html>, Fläche direkt an body', async () => {
    const { unmount } = render(<BuehnenSeite adresse={ADRESSE} />);
    expect(document.documentElement.hasAttribute(BUEHNE_ATTRIBUT)).toBe(true);
    expect(flaeche()?.parentElement).toBe(document.body);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Begrüßung'));
    unmount();
    expect(document.documentElement.hasAttribute(BUEHNE_ATTRIBUT)).toBe(false);
    expect(flaeche()).toBeNull();
  });

  it('durchsichtig für ProPresenter; mit hintergrund=schwarz (Bildschirm mit Browser) schwarz', async () => {
    const { unmount } = render(<BuehnenSeite adresse={ADRESSE} />);
    expect(flaeche()?.className).not.toMatch(/schwarz/);
    unmount();
    render(<BuehnenSeite adresse={{ ...ADRESSE, schwarz: true }} />);
    expect(flaeche()?.className).toMatch(/schwarz/);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Begrüßung'));
  });

  it('niemand angemeldet → meldet mit dem Schlüssel neu an; lehnt ChurchTools ihn ab: „Anmeldung abgelaufen“', async () => {
    ct.ctDaten.mockRejectedValue(new ApiError(401, 'Bei ChurchTools nicht mehr angemeldet.'));
    const f = vi.fn(() => Promise.resolve(new Response(null, { status: 401 })));
    vi.stubGlobal('fetch', f);
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).toContain('Anmeldung abgelaufen'),
    );
    expect(f).toHaveBeenCalledTimes(1);
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain('/api/whoami?login_token=');
    // Der Schlüssel steht nirgends im Dokument.
    expect(document.documentElement.outerHTML).not.toContain(SCHLUESSEL);
  });

  it('gelingt die Neuanmeldung, liest sie gleich weiter', async () => {
    ct.ctDaten.mockRejectedValueOnce(new ApiError(401, 'Bei ChurchTools nicht mehr angemeldet.'));
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response(JSON.stringify({ data: { id: 9 } }), { status: 200 })),
    );
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Begrüßung'), {
      timeout: 3000,
    });
  });

  it('vorübergehend nicht erreichbar → kein Abmelden, sondern das rote Schild', async () => {
    ct.ctDaten.mockRejectedValue(
      new ApiError(503, 'ChurchTools antwortet gerade nicht eindeutig.'),
    );
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).toContain('Keine Verbindung'),
    );
    expect(f).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Anmeldung abgelaufen');
  });

  it('ohne Sitzung antwortet ChurchTools mit 200 und weniger Daten – whoami entscheidet, die Bühne meldet neu an', async () => {
    ct.ctDaten.mockImplementation((p) => Promise.resolve(p === '/whoami' ? { id: -1 } : []));
    const f = vi.fn(() => Promise.resolve(new Response(null, { status: 401 })));
    vi.stubGlobal('fetch', f);
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).toContain('Anmeldung abgelaufen'),
    );
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('ohne Termin mit Ablauf: das sagt sie', async () => {
    ct.ctDaten.mockImplementation((p) => Promise.resolve(p === '/whoami' ? { id: 9 } : []));
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).toContain('Kein Termin mit Ablauf'),
    );
  });

  it('übergeht einen Termin, dessen Ablauf das Konto nicht sehen darf (403)', async () => {
    const zweiter = { ...termin(), id: 398, name: 'Abend' };
    ct.ctDaten.mockImplementation((p) =>
      Promise.resolve(p === '/whoami' ? { id: 9 } : [termin(), zweiter]),
    );
    ct.ladeAblauf.mockImplementation((id) =>
      id === 397 ? Promise.reject(new ApiError(403, 'verboten')) : Promise.resolve(ablauf()),
    );
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).not.toContain('Wird geladen'),
    );
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Keine Verbindung');
  });
});

describe('BuehnenSeite – Fassung „ablauf“: Dienstgruppen (A17-4b)', () => {
  const ABLAUF: BuehnenAdresse = { ...ADRESSE, ansicht: 'ablauf' };
  const mitInfo = (): CtAgenda => {
    const a = ablauf();
    a.items[1] = {
      ...a.items[1],
      serviceGroupNotes: [{ serviceGroupId: 5, note: 'Folien bereit' }],
    };
    return a;
  };
  const gruppenAbfragen = () => ct.ctDaten.mock.calls.filter(([p]) => p === '/servicegroups');

  it('lädt die Dienstgruppen und zeigt die Infos mit dem Namen', async () => {
    ct.ladeAblauf.mockImplementation(() => Promise.resolve(mitInfo()));
    ct.ctDaten.mockImplementation((p) =>
      Promise.resolve(
        p === '/whoami'
          ? { id: 9 }
          : p === '/servicegroups'
            ? [{ id: 5, name: 'Technik' }]
            : p.startsWith('/events')
              ? [termin()]
              : null,
      ),
    );
    render(<BuehnenSeite adresse={ABLAUF} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Bühne').textContent).toContain('Folien bereit'),
    );
    expect(screen.getByLabelText('Bühne').textContent).toContain('Technik');
    expect(gruppenAbfragen()).toHaveLength(1);
  });

  it('Infos „keine“ in der Adresse: Dienstgruppen werden trotzdem gelesen, aber nichts gezeigt', async () => {
    ct.ladeAblauf.mockImplementation(() => Promise.resolve(mitInfo()));
    ct.ctDaten.mockImplementation((p) =>
      Promise.resolve(
        p === '/whoami'
          ? { id: 9 }
          : p === '/servicegroups'
            ? [{ id: 5, name: 'Technik' }]
            : [termin()],
      ),
    );
    render(<BuehnenSeite adresse={{ ...ABLAUF, infos: 'keine' }} />);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Predigt'));
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Folien bereit');
  });

  it('403 auf die Dienstgruppen: die Bühne läuft weiter, nur ohne Infos', async () => {
    ct.ladeAblauf.mockImplementation(() => Promise.resolve(mitInfo()));
    ct.ctDaten.mockImplementation((p) =>
      p === '/servicegroups'
        ? Promise.reject(new ApiError(403, 'verboten'))
        : Promise.resolve(p === '/whoami' ? { id: 9 } : [termin()]),
    );
    render(<BuehnenSeite adresse={ABLAUF} />);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Predigt'));
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Folien bereit');
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Keine Verbindung');
    expect(screen.getByLabelText('Bühne').textContent).not.toContain('Anmeldung abgelaufen');
  });

  it('in den anderen Fassungen werden gar keine Dienstgruppen gelesen', async () => {
    render(<BuehnenSeite adresse={ADRESSE} />);
    await waitFor(() => expect(screen.getByLabelText('Bühne').textContent).toContain('Begrüßung'));
    expect(gruppenAbfragen()).toHaveLength(0);
  });
});

describe('useBuehnenLesen – der Live-Stand hört nach „abgemeldet“ nicht auf', () => {
  const anmeldung = () => ({ nachAbmeldung: vi.fn(() => Promise.resolve(true)), erfolg: vi.fn() });

  it('abgemeldet → neu anmelden, und für `useLive` vorübergehend (es fragt weiter)', async () => {
    ct.ladeLive.mockResolvedValue({ ok: false, grund: 'abgemeldet' });
    const a = anmeldung();
    const { result } = renderHook(() => useBuehnenLesen(a));
    expect(await result.current(397, 77)).toEqual({ ok: false, grund: 'voruebergehend' });
    expect(a.nachAbmeldung).toHaveBeenCalledTimes(1);
  });

  it.each(['kein-recht', 'unlesbar'] as const)(
    '%s → vorübergehend, ohne Neuanmeldung (`useLive` gäbe sonst für immer auf)',
    async (grund) => {
      ct.ladeLive.mockResolvedValue({ ok: false, grund });
      const a = anmeldung();
      const { result } = renderHook(() => useBuehnenLesen(a));
      expect(await result.current(397, 77)).toEqual({ ok: false, grund: 'voruebergehend' });
      expect(a.nachAbmeldung).not.toHaveBeenCalled();
    },
  );

  it('Erfolg meldet die Anmeldung als gut', async () => {
    const a = anmeldung();
    const { result } = renderHook(() => useBuehnenLesen(a));
    expect((await result.current(397, 77)).ok).toBe(true);
    expect(a.erfolg).toHaveBeenCalledTimes(1);
  });
});
