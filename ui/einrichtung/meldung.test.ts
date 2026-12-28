// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GruppenartFehler } from '@shared/ct/gruppenart';
import { ApiError, NichtUebernommen, Unklar } from '../ct/fehler';
import { _bremseLoesen, ChurchToolsBremst, ctAnfrage, KeinSpeicherRecht } from '../ct/verbindung';
import { einrichtungsMeldung, hindernisAus } from './meldung';

afterEach(() => {
  _bremseLoesen();
  vi.unstubAllGlobals();
});
/** Die Verbindung läuft wirklich in eine 429. */
const bremsen = async (sekunden: number) => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(
      new Response('', { status: 429, headers: { 'Retry-After': String(sekunden) } }),
    ),
  );
  await expect(ctAnfrage('/x')).rejects.toBeInstanceOf(ChurchToolsBremst);
};

describe('hindernisAus', () => {
  it.each([
    ['502', new ApiError(502, ''), 'stoerung'],
    ['503', new ApiError(503, ''), 'stoerung'],
    ['504', new ApiError(504, ''), 'stoerung'],
    ['Netz', new TypeError('Failed to fetch'), 'stoerung'],
    ['Bremse', new ChurchToolsBremst(5_000), 'bremse'],
    ['401', new ApiError(401, ''), undefined],
    ['403', new KeinSpeicherRecht(''), undefined],
    ['409', new ApiError(409, ''), undefined],
    ['500', new ApiError(500, ''), undefined],
    ['nicht übernommen (502)', new NichtUebernommen('das'), undefined],
    ['unklar (502)', new Unklar(''), undefined],
    ['Kern: nicht übernommen', new GruppenartFehler('nichtUebernommen', '', ''), undefined],
  ])('%s', (_name, e, art) => {
    expect(hindernisAus(e)?.art).toBe(art);
  });

  it('gilt die Bremse, ist auch ein umverpackter 503 eine – mit der echten Restzeit', async () => {
    await bremsen(90);
    const h = hindernisAus(new ApiError(503, 'aus dem Speichern'));
    expect(h?.art).toBe('bremse');
    expect(h?.art === 'bremse' && h.restMs).toBeGreaterThan(85_000);
    // Ein fehlendes Recht bleibt eines.
    expect(hindernisAus(new ApiError(403, ''))).toBeNull();
  });
});

it('Meldung nennt die Wartezeit, wenn aufgegeben wurde', async () => {
  await bremsen(1_200);
  expect(einrichtungsMeldung(new ApiError(503, '')).text).toContain('in etwa 20 Minuten');
});
