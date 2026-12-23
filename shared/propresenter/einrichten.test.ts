import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ModulPort } from '../ct/modulDaten';
import { PP_KATEGORIE } from './ablage';
import {
  BRUECKE_AKTUELL,
  BRUECKE_ANLEITUNG,
  brueckeOffenFuer,
  ERLAUBTE_INSTANZ,
  brueckeVeraltet,
  EINRICHT_ZEILE,
  PP_ANLEGEN_VERWEIGERT,
  ppAblageEinrichten,
} from './einrichten';

const LISTE = '/custommodules/16/customdatacategories';
type Kat = { id: number; shorty: string; name?: string };

/** Ein Modul-Speicher wie ChurchTools: Liste lesen, Kategorie anlegen (POST) – mit Störungen auf Wunsch. */
function ct(
  start: Kat[],
  wie: {
    leseFehlerBeim?: number;
    /** Das Anlegen wirft – `nachher`: die Kategorie ist trotzdem entstanden (Antwort verloren). */
    schreibFehler?: { nachher: boolean };
    /** 201, aber nichts entsteht. */
    ignoriert?: boolean;
  } = {},
) {
  const liste = structuredClone(start);
  let lesen = 0;
  const posts: unknown[] = [];
  const p: ModulPort = {
    kuerzel: () => 'dienstplaner',
    daten: <T>(pfad: string) => {
      lesen++;
      if (wie.leseFehlerBeim === lesen) return Promise.reject(new Error('Netz weg'));
      if (pfad !== LISTE) return Promise.reject(new Error(`unerwartet ${pfad}`));
      return Promise.resolve(structuredClone(liste) as T);
    },
    schreibe: (pfad, auftrag) => {
      expect(pfad).toBe(LISTE);
      expect(auftrag.method).toBe('POST');
      expect(auftrag.verweigert).toBe(PP_ANLEGEN_VERWEIGERT);
      posts.push(auftrag.json);
      const j = auftrag.json as { shorty: string; name: string };
      const neu = () => liste.push({ id: 900 + posts.length, shorty: j.shorty, name: j.name });
      if (wie.schreibFehler) {
        if (wie.schreibFehler.nachher) neu();
        return Promise.reject(new Error('504'));
      }
      if (!wie.ignoriert) neu();
      return Promise.resolve();
    },
    fehler: (status, meldung) => Object.assign(new Error(meldung), { status }),
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
  };
  return { p, liste, posts };
}

describe('ppAblageEinrichten', () => {
  it('fehlt → legt sie mit Kürzel, Name und Beschreibung an, liest nach und meldet „angelegt“', async () => {
    const c = ct([{ id: 5, shorty: 'dienstplaner-einstellungen' }]);
    expect(await ppAblageEinrichten(c.p, 16)).toEqual({ art: 'angelegt', kategorie: 901 });
    expect(c.posts).toEqual([
      {
        customModuleId: 16,
        name: PP_KATEGORIE.name,
        shorty: 'dienstplaner-propresenter',
        description: PP_KATEGORIE.beschreibung,
      },
    ]);
  });

  it('schon da → schreibt nichts, meldet „war-da“ (bei doppeltem Kürzel die kleinste ID)', async () => {
    const c = ct([
      { id: 150, shorty: 'dienstplaner-propresenter' },
      { id: 148, shorty: 'dienstplaner-propresenter' },
    ]);
    expect(await ppAblageEinrichten(c.p, 16)).toEqual({ art: 'war-da', kategorie: 148 });
    expect(c.posts).toHaveLength(0);
  });

  it('zweiter Aufruf legt nichts doppelt an', async () => {
    const c = ct([]);
    await ppAblageEinrichten(c.p, 16);
    expect(await ppAblageEinrichten(c.p, 16)).toEqual({ art: 'war-da', kategorie: 901 });
    expect(c.posts).toHaveLength(1);
    expect(c.liste.filter((k) => k.shorty === PP_KATEGORIE.kuerzel)).toHaveLength(1);
  });

  it('Lesefehler vor dem Anlegen → wirft und schreibt nichts (nicht prüfbar ist nie „fehlt“)', async () => {
    const c = ct([], { leseFehlerBeim: 1 });
    await expect(ppAblageEinrichten(c.p, 16)).rejects.toThrow('Netz weg');
    expect(c.posts).toHaveLength(0);
  });

  it('201, aber nachgelesen nicht da → wirft (ein Erfolgs-Status zählt nicht)', async () => {
    const c = ct([], { ignoriert: true });
    await expect(ppAblageEinrichten(c.p, 16)).rejects.toThrow('nicht angelegt');
  });

  it('Antwort verloren, Ablage trotzdem entstanden → wirft; der nächste Aufruf findet sie und legt nichts doppelt an', async () => {
    const c = ct([], { schreibFehler: { nachher: true } });
    await expect(ppAblageEinrichten(c.p, 16)).rejects.toThrow('504');
    expect(await ppAblageEinrichten(c.p, 16)).toEqual({ art: 'war-da', kategorie: 901 });
    expect(c.posts).toHaveLength(1);
  });
});

describe('brueckeVeraltet', () => {
  it.each([
    ['0.9.0', true],
    ['0.1.0', true],
    ['1.0.0-rc1', true],
    ['v0.9.9', true],
    ['1.0.0', false],
    ['1.0.1', false],
    ['1.1.0', false],
    ['2.0.0-rc1', false],
    ['', false],
    ['dev', false],
    ['1.0', false],
  ])('Brücke %s gegen 1.0.0 → %s', (v, erwartet) => {
    expect(brueckeVeraltet(v, '1.0.0')).toBe(erwartet);
  });

  it('Vorabversion gegen Vorabversion mit gleichem Kern → nicht veraltet (kein Hinweis, der vielleicht nicht stimmt)', () => {
    expect(brueckeVeraltet('1.1.0-rc1', '1.1.0-rc2')).toBe(false);
  });

  it('ohne zweite Angabe gilt BRUECKE_AKTUELL', () => {
    expect(brueckeVeraltet('0.0.1')).toBe(true);
    expect(brueckeVeraltet(BRUECKE_AKTUELL)).toBe(false);
  });
});

// ── Wächter: eine Nummer, eine Zeile ─────────────────────────────────────────────────────────────────────────────────
const lies = (pfad: string) => readFileSync(fileURLToPath(new URL(pfad, import.meta.url)), 'utf8');

describe('Wächter: Dienstplaner und Einrichtungs-Skripte', () => {
  it('nennen dieselbe Brücken-Version (BRUECKE_VERSION in einrichten.sh und einrichten.ps1)', () => {
    const sh = /^BRUECKE_VERSION="([^"]+)"$/m.exec(lies('../../bruecke/einrichten.sh'))?.[1];
    const ps = /^\$BRUECKE_VERSION = '([^']+)'$/m.exec(lies('../../bruecke/einrichten.ps1'))?.[1];
    expect(sh).toBe(BRUECKE_AKTUELL);
    expect(ps).toBe(BRUECKE_AKTUELL);
  });

  it('die Zeilen für Mac und Windows stehen wörtlich in der Anleitung (docs/betrieb/PROPRESENTER.md) – und nur dort', () => {
    const zeilen = (datei: string) =>
      lies(datei)
        .split('\n')
        .map((z) => z.trim());
    const doku = zeilen('../../docs/betrieb/PROPRESENTER.md');
    for (const z of [EINRICHT_ZEILE.mac, EINRICHT_ZEILE.windows]) {
      expect(doku.filter((x) => x === z)).toHaveLength(1);
      // Eine zweite Kopie in DIENSTPLANER.md würde beim nächsten Umbau auseinanderlaufen.
      expect(zeilen('../../docs/betrieb/DIENSTPLANER.md')).not.toContain(z);
    }
  });

  it('der Link zeigt auf PROPRESENTER.md', () => {
    expect(BRUECKE_ANLEITUNG).toMatch(/\/docs\/betrieb\/PROPRESENTER\.md$/);
  });

  it('der Link zur Anleitung zeigt auf eine Datei, die es gibt', () => {
    const pfad = /\/blob\/main\/(.+)$/.exec(BRUECKE_ANLEITUNG)?.[1];
    expect(pfad).toBeTruthy();
    expect(() => lies(`../../${pfad}`)).not.toThrow();
  });
});

describe('brueckeOffenFuer – wo der Dienstplaner das Einrichten zeigt', () => {
  it('die Test-Instanz, auch mit Schrägstrich, Pfad oder anderer Schreibung', () => {
    for (const a of [
      ERLAUBTE_INSTANZ,
      `${ERLAUBTE_INSTANZ}/`,
      'HTTPS://Test-ECG-Donrath.Church.Tools',
      `${ERLAUBTE_INSTANZ}/ccm/dienstplaner/`,
    ])
      expect(brueckeOffenFuer(a), a).toBe(true);
  });

  it('jede andere Adresse, unbekannt und unlesbar: nein', () => {
    for (const a of [
      'https://ecg-donrath.church.tools',
      'https://test-ecg-donrath.church.tools.example',
      'http://test-ecg-donrath.church.tools',
      'http://localhost:5190',
      'test-ecg-donrath.church.tools',
      '',
    ])
      expect(brueckeOffenFuer(a), a).toBe(false);
  });
});
