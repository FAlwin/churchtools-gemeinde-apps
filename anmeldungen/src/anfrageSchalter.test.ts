import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { ApiError } from '@ui/ct/fehler';
import * as A from './ablaeufe';
import * as R from './anfrageRegel';
import * as B from './begrenzungNachziehen';
import * as E from './einrichten';
import {
  anfrageRegelSpeichern,
  umstellHinweise,
  zaehlungZumUmstellen,
  type Umstellung,
} from './anfrageSchalter';
import { LoeschdatumVorbei } from './loeschdatumVorbei';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';

vi.mock('./ablaeufe', async (original) => ({
  ...(await original<typeof import('./ablaeufe')>()),
  ablaeufeNachholen: vi.fn(),
}));
vi.mock('./anfrageRegel', async (original) => ({
  ...(await original<typeof import('./anfrageRegel')>()),
  setzeAnfrageRegel: vi.fn(),
}));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  anfrageRegelVon: vi.fn(),
  darfAblaeufeEinrichten: vi.fn(),
  einstellungenVon: vi.fn(),
}));
vi.mock('./begrenzungNachziehen', async (original) => ({
  ...(await original<typeof import('./begrenzungNachziehen')>()),
  zaehlungLesen: vi.fn(),
}));
const nachholen = vi.mocked(A.ablaeufeNachholen);
const setze = vi.mocked(R.setzeAnfrageRegel);
const darf = vi.mocked(E.darfAblaeufeEinrichten);

const AUS: AnfrageRegel = { an: false, haelt: false };
const JA: AnfrageRegel = { an: true, haelt: true };
const NEIN: AnfrageRegel = { an: true, haelt: false };
let log: string[];
const merken = vi.fn<(r: AnfrageRegel | null) => void>();
beforeEach(() => {
  log = [];
  merken.mockReset();
  darf.mockReset().mockResolvedValue(true);
  nachholen.mockReset().mockImplementation(async (_id, o) => {
    log.push(`mails:${o?.anfrage}`);
  });
  setze.mockReset().mockImplementation(async (_id, r) => {
    log.push(`schalter:${r.an}/${r.haelt}`);
  });
});

describe('anfrageRegelSpeichern', () => {
  it('erst die Mails, dann der Schalter', async () => {
    await anfrageRegelSpeichern(9, AUS, JA, false, merken);
    expect(log).toEqual(['mails:true', 'schalter:true/true']);
  });

  it('scheitern die Mails, bleibt der Schalter aus', async () => {
    nachholen.mockRejectedValue(new ApiError(502, 'weg'));
    await expect(anfrageRegelSpeichern(9, AUS, JA, false, merken)).rejects.toMatchObject({
      status: 502,
    });
    expect(setze).not.toHaveBeenCalled();
  });

  it('ohne „Routinen verwalten“: nichts geschrieben, die Meldung nennt das Recht', async () => {
    darf.mockResolvedValue(false);
    await expect(anfrageRegelSpeichern(9, AUS, JA, false, merken)).rejects.toThrow(
      /Routinen verwalten/,
    );
    expect(log).toEqual([]);
  });

  it('Löschdatum erreicht: die Meldung nennt den Weg statt „antwortet gerade nicht“', async () => {
    nachholen.mockRejectedValue(new LoeschdatumVorbei('2026-10-15', 2));
    await expect(anfrageRegelSpeichern(9, AUS, JA, false, merken)).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('„Datenschutz“') as unknown,
    });
    expect(setze).not.toHaveBeenCalled();
  });

  it('Entwurf, Ausschalten und andere Zählweise brauchen keine Mails; ohne Änderung passiert nichts', async () => {
    darf.mockResolvedValue(false);
    await anfrageRegelSpeichern(9, AUS, JA, true, merken);
    await anfrageRegelSpeichern(9, JA, AUS, false, merken);
    await anfrageRegelSpeichern(9, JA, NEIN, false, merken);
    await anfrageRegelSpeichern(9, JA, JA, false, merken);
    expect(log).toEqual(['schalter:true/true', 'schalter:false/false', 'schalter:true/false']);
  });
});

describe('was danach in ChurchTools steht', () => {
  it('gemeldet wird erst „unklar“, nach dem Nachlesen der neue Stand', async () => {
    await anfrageRegelSpeichern(9, AUS, JA, false, merken);
    expect(merken.mock.calls).toEqual([[null], [JA]]);
  });

  it('scheitert das Umlegen, bleibt es „unklar“ – scheitert schon davor etwas, ist nichts geschehen', async () => {
    setze.mockRejectedValue(new ApiError(502, 'weg'));
    await expect(anfrageRegelSpeichern(9, AUS, JA, false, merken)).rejects.toThrow();
    expect(merken.mock.calls).toEqual([[null]]);
    merken.mockReset();
    nachholen.mockRejectedValue(new ApiError(502, 'weg'));
    await expect(anfrageRegelSpeichern(9, AUS, JA, false, merken)).rejects.toThrow();
    expect(merken).not.toHaveBeenCalled();
  });

  it('unklar: gelesen wird, was dort steht – die Mails kommen nur dazu, wenn es noch aus ist', async () => {
    vi.mocked(E.anfrageRegelVon).mockResolvedValue(AUS);
    await anfrageRegelSpeichern(9, null, JA, false, merken);
    vi.mocked(E.anfrageRegelVon).mockResolvedValue(JA);
    await anfrageRegelSpeichern(9, null, JA, false, merken);
    expect(log).toEqual(['mails:true', 'schalter:true/true', 'schalter:true/true']);
  });
});

describe('zaehlungZumUmstellen', () => {
  it('zählt Anmeldungen auch, solange nach Personen begrenzt ist', async () => {
    const e = neueEinstellungen('einfach');
    vi.mocked(E.einstellungenVon).mockResolvedValue(e);
    await zaehlungZumUmstellen(9);
    expect(vi.mocked(B.zaehlungLesen).mock.calls[0][1].begrenzung).toBeTruthy();
  });
});

describe('umstellHinweise', () => {
  /** 8 fest, 6 angefragt (Entwurf `entwurf-h3`); nach Anmeldungen 3 fest, 2 angefragt. */
  const h = (x: Partial<Umstellung>, n = 6, wartend = 0) =>
    umstellHinweise({
      alt: NEIN,
      neu: JA,
      zaehlung: ({ haelt }) => ({
        belegt: 8 + (haelt ? n : 0),
        anmeldungen: 3 + (haelt ? 2 : 0),
        wartend,
        angefragt: n,
        haelt,
      }),
      nach: 'personen',
      grenze: 9,
      warteliste: true,
      ...x,
    });

  it('Nein → Ja: was dann belegt ist, und was mit Neuen passiert', () => {
    expect(h({})).toEqual([
      'Mit den 6 offenen Anfragen sind es dann 14 von 9 Plätzen. Neue Anmeldungen kommen auf die Warteliste.',
    ]);
    expect(h({ warteliste: false })).toEqual([
      'Mit den 6 offenen Anfragen sind es dann 14 von 9 Plätzen. Die Anmeldung ist dann zu.',
    ]);
    expect(h({}, 1)).toEqual([
      'Mit der offenen Anfrage sind es dann 9 von 9 Plätzen. Neue Anmeldungen kommen auf die Warteliste.',
    ]);
  });

  it('Nein → Ja und es reicht, oder es gibt keine Grenze: kein Hinweis', () => {
    expect([h({ grenze: 15 }), h({ grenze: null }), h({}, 0)]).toEqual([[], [], []]);
  });

  it('Ja → Nein: weniger belegt, Wartende zuerst', () => {
    const um = { alt: JA, neu: NEIN };
    expect(h(um, 6, 3)).toEqual([
      'Belegt sind dann nur noch 8 von 9 Plätzen. Die 6 Anfragen bleiben offen, zählen aber nicht mehr mit.',
      '3 Personen warten. Lass sie zuerst nachrücken, sonst kommen auch neue Anmeldungen auf die Warteliste.',
    ]);
    expect(h(um, 1, 1)).toEqual([
      'Belegt sind dann nur noch 8 von 9 Plätzen. Die offene Anfrage bleibt offen, zählt aber nicht mehr mit.',
      'Eine Person wartet. Lass sie zuerst nachrücken, sonst kommen auch neue Anmeldungen auf die Warteliste.',
    ]);
    expect(h({ ...um, grenze: null })).toEqual([
      'Die 6 Anfragen bleiben offen, zählen aber nicht mehr mit.',
    ]);
  });

  it('nach Anmeldungen begrenzt: gezählt werden Anmeldungen', () => {
    expect(h({ nach: 'anmeldungen', grenze: 4 })[0]).toMatch(/dann 5 von 4 Anmeldungen\./);
    expect(h({ nach: 'anmeldungen', grenze: 4, alt: JA, neu: NEIN })[0]).toMatch(
      /nur noch 3 von 4 Anmeldungen\./,
    );
  });

  it('Ausschalten mit offenen Anfragen: sie bleiben offen, Neue gelten sofort', () => {
    const aus = { alt: JA, neu: { an: false, haelt: true } };
    expect(h(aus)).toEqual([
      '6 Anfragen sind noch offen. Sie bleiben offen, bis ihr entscheidet. Neue Anmeldungen gelten sofort.',
    ]);
    expect(h(aus, 1)[0]).toMatch(/^Eine Anfrage ist noch offen\. Sie bleibt offen/);
    expect(h(aus, 0)).toEqual([]);
  });
});
