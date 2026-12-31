// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ApiError } from '@ui/ct/fehler';
import * as V from '@ui/ct/verbindung';
import { AnmeldungFenster } from './Bearbeiten';
import * as A from './ablaeufe';
import * as BN from './begrenzungNachziehen';

/**
 * **Halb gespeichert** (H3): Der Schalter steht in ChurchTools schon um, dann scheitern die Plätze, und das Fenster bleibt
 * offen. Hier läuft das ganze Speichern des Schalters echt, nachgestellt ist nur ChurchTools.
 */
let gruppe: { an: boolean; haelt: boolean };
let geschrieben: AnfrageRegel[];
/** Das nächste Schreiben kommt an, die Antwort darauf aber nicht. */
let antwortFehlt: boolean;
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctAnfrage: vi.fn(),
}));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  anfrageRegelVon: vi.fn(async () => ({ ...gruppe })),
  darfAblaeufeEinrichten: vi.fn(async () => true),
  einstellungenVon: vi.fn(async () => neueEinstellungen('einfach')),
}));
vi.mock('./ablaeufe', async (original) => ({
  ...(await original<typeof import('./ablaeufe')>()),
  ablaeufeNachholen: vi.fn(),
}));
vi.mock('./begrenzungNachziehen', async (original) => ({
  ...(await original<typeof import('./begrenzungNachziehen')>()),
  speichereAnmeldungMitGrenze: vi.fn(),
  zaehlungLesen: vi.fn(async () => ({ haelt }: AnfrageRegel) => ({
    belegt: haelt ? 14 : 8,
    anmeldungen: 0,
    wartend: 0,
    angefragt: 6,
  })),
}));
vi.mock('./bezahlungSpeichern', () => ({ speichereBezahlung: vi.fn(), schlussPruefen: vi.fn() }));
const plaetze = vi.mocked(BN.speichereAnmeldungMitGrenze);

const AUS: AnfrageRegel = { an: false, haelt: false };
const JA: AnfrageRegel = { an: true, haelt: true };
const NEIN: AnfrageRegel = { an: true, haelt: false };
const fertig = vi.fn();
const zu = vi.fn();
const halbZu = vi.fn();

beforeEach(() => {
  geschrieben = [];
  antwortFehlt = false;
  for (const x of [fertig, zu, halbZu]) x.mockReset();
  vi.mocked(A.ablaeufeNachholen).mockReset().mockResolvedValue();
  plaetze.mockReset().mockResolvedValue();
  vi.mocked(V.ctAnfrage).mockImplementation(async (_pfad: string, init?: RequestInit) => {
    const b = JSON.parse(String(init?.body)) as {
      autoAccept: boolean;
      statusesCountedTowardsSeats: string[];
    };
    gruppe = {
      an: !b.autoAccept,
      haelt: b.statusesCountedTowardsSeats.includes('requested'),
    };
    geschrieben.push(gruppe);
    if (antwortFehlt) {
      antwortFehlt = false;
      throw new ApiError(502, 'weg');
    }
    return {};
  });
});
afterEach(cleanup);

const zeigen = (anfragen: AnfrageRegel) => {
  gruppe = { ...anfragen };
  render(
    <AnmeldungFenster
      id={91}
      anmeldung={{ ab: null, bis: null, maxPlaetze: 9, warteliste: true }}
      plaetze={{ zeigen: 'immer', knappUnter: 5 }}
      begrenzung={null}
      wer="familie"
      kontakt=""
      zeitzone="Europe/Berlin"
      loeschDatum={null}
      bezahlung={neueEinstellungen('einfach').bezahlung}
      anfragen={anfragen}
      entwurf={false}
      onClose={zu}
      onHalb={halbZu}
      onGespeichert={fertig}
    />,
  );
};
const klick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const umlegen = () => klick('Leitung bestätigt jede Anmeldung');
const scheitern = async () => {
  plaetze.mockRejectedValueOnce(new ApiError(502, 'weg'));
  klick('Speichern');
  await screen.findByRole('alert');
};
const sichern = async () => {
  klick('Speichern');
  await waitFor(() => expect(fertig).toHaveBeenCalled());
};

describe('Schalter umgelegt, Plätze gescheitert', () => {
  it('zurückstellen kommt in ChurchTools an – genau der alte Stand', async () => {
    zeigen(AUS);
    umlegen();
    await scheitern();
    expect(gruppe).toEqual(JA);
    umlegen();
    await sichern();
    expect(gruppe).toEqual(AUS);
  });

  it('ebenso „Hält eine Anfrage schon einen Platz frei?“', async () => {
    zeigen(JA);
    klick('Nein');
    await scheitern();
    expect(gruppe).toEqual(NEIN);
    klick('Ja');
    await sichern();
    expect(gruppe).toEqual(JA);
  });

  it('noch einmal speichern: nichts doppelt geschrieben, die Mails nicht noch einmal', async () => {
    zeigen(AUS);
    umlegen();
    await scheitern();
    await sichern();
    expect(geschrieben).toEqual([JA]);
    expect(A.ablaeufeNachholen).toHaveBeenCalledTimes(1);
  });

  it('kam die Antwort nicht an, wird beim Zurückstellen nachgelesen', async () => {
    antwortFehlt = true;
    zeigen(AUS);
    umlegen();
    klick('Speichern');
    await screen.findByRole('alert');
    expect(gruppe).toEqual(JA);
    umlegen();
    await sichern();
    expect(gruppe).toEqual(AUS);
  });

  it('das Fenster sagt es, und „Vorher neu hochladen“ bleibt stehen', async () => {
    zeigen(AUS);
    umlegen();
    expect(screen.queryByText(/schon umgestellt/)).toBeNull();
    await scheitern();
    expect(screen.getByText(/in ChurchTools schon umgestellt/)).toBeTruthy();
    expect(screen.getByText(/Vorher neu hochladen/)).toBeTruthy();
    expect(screen.queryByText(/14 von 9/)).toBeNull();
    // Zurück: Hinweise wie beim Ausschalten, gemessen an dem, was jetzt dort steht.
    umlegen();
    expect(await screen.findByText(/6 Anfragen sind noch offen/)).toBeTruthy();
    expect(screen.queryByText(/schon umgestellt|Vorher neu/)).toBeNull();
  });

  it('schließen: Die Seite muss neu lesen – sonst nicht', async () => {
    zeigen(AUS);
    await scheitern();
    klick('Abbrechen');
    expect([zu.mock.calls.length, halbZu.mock.calls.length]).toEqual([1, 0]);
    umlegen();
    await scheitern();
    klick('Abbrechen');
    expect([zu.mock.calls.length, halbZu.mock.calls.length]).toEqual([1, 1]);
  });

  it('auch wenn die Antwort fehlte', async () => {
    antwortFehlt = true;
    zeigen(AUS);
    umlegen();
    klick('Speichern');
    await screen.findByRole('alert');
    klick('Abbrechen');
    expect(halbZu).toHaveBeenCalled();
  });
});

describe('am Schalter nichts geändert', () => {
  it('hat jemand anderes inzwischen umgestellt, bleibt das – auch nach einem gescheiterten Speichern', async () => {
    zeigen(AUS);
    gruppe = JA;
    await scheitern();
    await sichern();
    expect(geschrieben).toEqual([]);
    expect(gruppe).toEqual(JA);
  });

  it('umgelegt, aber schon die Mails gescheitert, dann zurück: ebenso', async () => {
    vi.mocked(A.ablaeufeNachholen).mockRejectedValueOnce(new ApiError(502, 'weg'));
    zeigen(AUS);
    umlegen();
    klick('Speichern');
    await screen.findByRole('alert');
    umlegen();
    gruppe = JA;
    await sichern();
    expect(geschrieben).toEqual([]);
  });
});
