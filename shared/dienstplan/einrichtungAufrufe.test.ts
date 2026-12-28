import { beforeEach, describe, expect, it } from 'vitest';
import { einrichtungAusfuehren, einrichtungPruefen, type Punkt } from '../ct/einrichtung';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { EINSTELLUNGEN_KATEGORIE } from './liveEinstellungen';
import { VERLAUF_KATEGORIE } from './liveVerlaufSpeicher';
import { punkteAus, vorschlagFuer, type Auswahl, type Namen, type Rolle } from './einrichtungSoll';

/**
 * **Wie viele Aufrufe kostet eine große Gemeinde?** 9 Dienstgruppen, 17 Gruppen mit je 5 Rollen (2 davon Leitung), alle Gruppen
 * vom selben Typ. ChurchTools bremst bei zu vielen Anfragen – darum stehen die Zahlen hier fest.
 */
const MODUL = 13;
const GRUPPEN = Array.from({ length: 17 }, (_, i) => 100 + i);
const DIENSTGRUPPEN = Array.from({ length: 9 }, (_, i) => i + 1);
const TYP_ROLLEN = [1, 2, 3, 4, 5];
const rollen = (gruppe: number): Rolle[] =>
  TYP_ROLLEN.map((t) => ({ id: gruppe * 10 + t, name: `Rolle ${t}`, leitung: t <= 2 }));
/** Die 17 Gruppen reihum auf die 9 Dienstgruppen verteilt. */
const gruppenVon = (d: number) => GRUPPEN.filter((_, i) => (i % DIENSTGRUPPEN.length) + 1 === d);
const AUSWAHL: Auswahl = {
  dienstgruppen: DIENSTGRUPPEN.map((d) => vorschlagFuer(d, gruppenVon(d), rollen)),
  weggelassen: [],
  fertig: true,
};
const NAMEN: Namen = {
  dienstgruppe: (id) => `Dienstgruppe ${id}`,
  gruppe: (id) => `Gruppe ${id}`,
  rolle: (gruppe, id) => rollen(gruppe).find((r) => r.id === id) ?? null,
};

let ct: FalschesCt;
let gelesen: number;
beforeEach(() => {
  ct = new FalschesCt();
  gelesen = 0;
  ct.definitionen = {
    modules: [
      { key: 'anmeldungen', permissions: ANMELDUNGEN_RECHTE.map((r) => ({ ...r })) },
      { key: 'churchservice', permissions: [{ authId: 305, key: 'edit servicegroup' }] },
    ],
  };
  ct.gruppenrechte = {
    modules: [
      { key: 'churchdb', permissions: [{ authId: 10102, key: '+see group' }] },
      {
        key: 'churchservice',
        permissions: [
          { authId: 10301, key: '+view service' },
          { authId: 10321, key: '+view absence' },
        ],
      },
    ],
  };
  for (const g of GRUPPEN)
    ct.gruppenRollen.set(
      g,
      TYP_ROLLEN.map((t) => ({ id: g * 10 + t, groupTypeRoleId: t })),
    );
  const echt = ct.holen;
  ct.holen = <T>(q: string) => {
    gelesen++;
    return echt<T>(q);
  };
});

const zaehlen = async (tun: () => Promise<unknown>) => {
  gelesen = 0;
  ct.aufrufe = [];
  await tun();
  return { lesen: gelesen, schreiben: ct.aufrufe.length };
};
const pruefen = (p: Punkt[]) => einrichtungPruefen(ct.port, ct.modulPort, MODUL, p);
const los = (p: Punkt[]) =>
  einrichtungAusfuehren(ct.port, ct.modulPort, MODUL, p, { verweigert: '' });

describe('Aufrufe', () => {
  it('neu einrichten, noch einmal, prüfen, ein überall fehlendes Recht beheben', async () => {
    const punkte = punkteAus(AUSWAHL, NAMEN);
    expect(punkte).toHaveLength(139);
    // Vor dem 28.12.2026 (noch ohne Live-Verlauf): 637 lesen, 1192 schreiben. Seine Rechte gehen in den Bündeln mit.
    expect(await zaehlen(() => los(punkte))).toEqual({ lesen: 270, schreiben: 955 });
    expect(await zaehlen(() => los(punkte))).toEqual({ lesen: 89, schreiben: 0 });
    expect(await zaehlen(() => pruefen(punkte))).toEqual({ lesen: 88, schreiben: 0 });

    // Der Fall aus der Praxis: Alles steht, nur „Daten sehen“ an den Einstellungen fehlt jeder Rolle.
    const einstellungen = ct.kategorien.find((k) => k.shorty === EINSTELLUNGEN_KATEGORIE.kuerzel);
    for (const [ziel, liste] of ct.rechteAn)
      ct.rechteAn.set(
        ziel,
        liste.filter((r) => !(r.authId === 2025 && r.dataId === einstellungen?.id)),
      );
    const offen = (await pruefen(punkte)).filter((b) => b.stand.art === 'fehlt');
    expect(offen).toHaveLength(85);
    // Vorher: 429 lesen, 85 schreiben.
    expect(await zaehlen(() => los(offen.map((b) => b.punkt)))).toEqual({
      lesen: 196,
      schreiben: 85,
    });
    expect((await pruefen(punkte)).every((b) => b.stand.art === 'ok')).toBe(true);
  });
});

describe('„Live-Verlauf“ kommt zu einer bestehenden Einrichtung dazu (28.12.2026)', () => {
  /** Eingerichtet mit v2.10.0: alles da, nur der Live-Verlauf nicht. */
  const alt = async (ablageDa: boolean) => {
    const punkte = punkteAus(AUSWAHL, NAMEN);
    await los(punkte);
    const id = ct.kategorien.find((k) => k.shorty === VERLAUF_KATEGORIE.kuerzel)!.id;
    for (const [ziel, liste] of ct.rechteAn)
      ct.rechteAn.set(
        ziel,
        liste.filter((r) => r.dataId !== id),
      );
    if (!ablageDa) ct.kategorien = ct.kategorien.filter((k) => k.id !== id);
    return { punkte, id };
  };
  const offen = async (p: Punkt[], weggelassen: string[] = []) =>
    (await einrichtungPruefen(ct.port, ct.modulPort, MODUL, p, weggelassen)).filter(
      (b) => b.stand.art === 'fehlt',
    );
  const VIER = [2021, 2025, 2026, 2027];

  it('Ablage fehlt: „Beheben“ legt sie an und gibt jeder Rolle genau vier Rechte; danach nichts mehr', async () => {
    const { punkte } = await alt(false);
    const fehlt = await offen(punkte);
    expect(fehlt).toHaveLength(86);
    expect(await zaehlen(() => los(fehlt.map((b) => b.punkt)))).toMatchObject({
      schreiben: 1 + 85 * 4,
    });
    const id = ct.kategorien.find((k) => k.shorty === VERLAUF_KATEGORIE.kuerzel)!.id;
    for (const liste of ct.rechteAn.values())
      expect(liste.filter((r) => r.dataId === id).map((r) => r.authId)).toEqual(VIER);
    expect(await zaehlen(() => los(punkte))).toMatchObject({ schreiben: 0 });
  });

  it('Rechte stehen schon am Gruppentyp: nichts offen, nichts geschrieben', async () => {
    const { punkte, id } = await alt(true);
    for (const t of TYP_ROLLEN)
      ct.rechte.set(
        t,
        VIER.map((authId) => ({ authId, dataId: id })),
      );
    expect(await offen(punkte)).toEqual([]);
    expect(await zaehlen(() => los(punkte))).toMatchObject({ schreiben: 0 });
  });

  it('früher abgewählt: Die Rolle bleibt weggelassen', async () => {
    const { punkte } = await alt(true);
    const ids = (await offen(punkte, ['mitmachen:1001'])).map((b) => b.punkt.id);
    expect(ids).toHaveLength(84);
    expect(ids).not.toContain('mitmachen:1001');
  });
});
