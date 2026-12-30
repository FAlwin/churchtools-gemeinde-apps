// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrueckenBuehne } from './BrueckenBuehne';
import { buehnenDemo } from './buehnenDemo';
import type { BuehnenQuelle } from './buehnenStand';
import { buehnenWahlAus } from './buehnenWahl';
import { FRAGE_MS, STAND_PFAD } from './useBrueckenQuelle';

const START = Date.parse('2026-12-27T10:00:00Z');
const ZONE = 'Europe/Berlin';
let antwort: () => Promise<Response>;
const liefert = (q: BuehnenQuelle) => () => Promise.resolve(new Response(JSON.stringify(q)));
const laeuft = () => buehnenDemo(START, ZONE).laeuft;

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(() => antwort()),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const vor = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const zeige = (adresse = 'ansicht=voll') =>
  render(<BrueckenBuehne wahl={buehnenWahlAus(new URLSearchParams(adresse))} />);
const text = () => document.body.textContent;

describe('Bühne von der Brücke', () => {
  it('zeigt den Stand der Brücke und zählt zwischen den Antworten weiter', async () => {
    antwort = liefert(laeuft());
    zeige();
    expect(text()).toContain('Wird geladen');
    await vor(0);
    expect(fetch).toHaveBeenCalledWith(STAND_PFAD, expect.anything());
    expect(screen.getByText('Predigt')).toBeTruthy();
    expect(text()).toContain('24:01');
    antwort = () => new Promise(() => undefined);
    await vor(3_000);
    expect(text()).toContain('23:58');
  });

  it('rechnet mit dem Versatz der Brücke', async () => {
    const q = laeuft();
    // Das Gerät geht 60 s vor: Für ChurchTools ist es eine Minute früher.
    antwort = liefert({ ...q, roh: q.roh && { ...q.roh, versatz: 60_000 } });
    zeige();
    await vor(0);
    expect(text()).toContain('25:01');
  });

  it('Brücke weg: letzter Stand bleibt, mit Schild; danach wieder ohne', async () => {
    antwort = liefert(laeuft());
    zeige();
    await vor(0);
    antwort = () => Promise.reject(new TypeError('weg'));
    await vor(FRAGE_MS);
    expect(text()).toContain('Predigt');
    expect(text()).toContain('Keine Verbindung');
    antwort = liefert(laeuft());
    await vor(FRAGE_MS);
    expect(text()).not.toContain('Keine Verbindung');
  });

  it('Brücke neu gestartet, noch nichts gelesen: nie leeren', async () => {
    antwort = liefert(laeuft());
    zeige();
    await vor(0);
    antwort = liefert({ roh: null, verbindung: 'ok' });
    await vor(FRAGE_MS);
    expect(text()).toContain('Predigt');
    expect(text()).toContain('Keine Verbindung');
  });

  it('abgemeldet: nichts Altes mehr', async () => {
    antwort = liefert(laeuft());
    zeige();
    await vor(0);
    antwort = liefert({ roh: null, verbindung: 'abgelaufen' });
    await vor(FRAGE_MS);
    expect(text()).toContain('Anmeldung abgelaufen');
    expect(text()).not.toContain('Predigt');
  });

  it('versteht dieselben Angaben in der Adresse: Ansicht „ablauf“ mit Liste', async () => {
    antwort = liefert(laeuft());
    zeige('ansicht=ablauf&aufbau=liste&hintergrund=schwarz');
    await vor(0);
    expect(text()).toContain('Segen');
    expect(document.querySelector('[class*="schwarz"]')).toBeTruthy();
  });
});
