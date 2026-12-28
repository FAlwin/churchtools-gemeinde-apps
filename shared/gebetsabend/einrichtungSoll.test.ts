import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RechtSoll } from '../ct/einrichtung';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import { statusAus } from '../ct/status';
import { KATEGORIEN } from './einrichten';
import {
  abschnittVon,
  auswahlAus,
  punkteAus,
  RECHTE_TECHNIK,
  RECHTE_ZUHOEREN,
  vorschlag,
} from './einrichtungSoll';

/** Wie `GET /statuses` antwortet (gemessen 23.12.2026, nur die gelesenen Felder). */
const STATUS = statusAus([
  { id: 0, name: 'unknown', nameTranslated: 'Unbekannt', isMember: false },
  { id: 1, name: 'status.friend', nameTranslated: 'Freund', isMember: false },
  { id: 3, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
]);

/** Die Rechte-Tabelle der Anleitung: je Schlüssel, ob Zuhörer und Technik ein ✓ haben. */
function tabelle(): Map<string, { zuhoeren: boolean; technik: boolean }> {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/GEBETSABEND.md', import.meta.url)),
    'utf8',
  );
  const m = new Map<string, { zuhoeren: boolean; technik: boolean }>();
  for (const zeile of text.split('\n')) {
    const z = /^\|.*\(`([a-z ]+)`\)[^|]*\|([^|]*)\|([^|]*)\|/.exec(zeile);
    if (z) m.set(z[1], { zuhoeren: z[2].includes('✓'), technik: z[3].includes('✓') });
  }
  return m;
}

describe('Soll gegen die Rechte-Tabelle der Anleitung', () => {
  it('jedes Recht steht dort bei genau denen, die es bekommen – und an beiden Ablagen', () => {
    const t = tabelle();
    const hat = (l: readonly RechtSoll[], recht: string) => l.filter((r) => r.recht === recht);
    for (const [recht, schluessel] of Object.entries(DATEN_RECHT_SCHLUESSEL)) {
      const zeile = t.get(schluessel);
      expect(zeile, `„${schluessel}“ fehlt in der Tabelle`).toBeDefined();
      const anzahl = recht === 'modulSehen' ? 1 : KATEGORIEN.length;
      expect(hat(RECHTE_ZUHOEREN, recht)).toHaveLength(zeile!.zuhoeren ? anzahl : 0);
      expect(hat(RECHTE_TECHNIK, recht)).toHaveLength(zeile!.technik ? anzahl : 0);
    }
  });
});

describe('Auswahl', () => {
  it('Speicherform hin und zurück; Status 0 bleibt eine gültige Nummer', () => {
    const a = {
      status: [0, 3],
      gruppe: 7,
      rollen: [44, 43],
      weggelassen: ['status:0'],
      fertig: true,
    };
    expect(auswahlAus(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });

  it('nichts oder Unsinn: keine Auswahl bzw. nur das Lesbare – null wird nie zu Status 0', () => {
    expect(auswahlAus(null)).toBeNull();
    expect(auswahlAus('x')).toBeNull();
    expect(auswahlAus({ status: [null, 3, -1, 3], gruppe: 0, rollen: 'x' })).toEqual({
      status: [3],
      gruppe: null,
      rollen: [],
      weggelassen: [],
      fertig: false,
    });
  });

  it('Vorschlag: neu = „Mitglied“, läuft schon = wer die Erweiterung heute sieht', () => {
    expect(vorschlag(STATUS, []).status).toEqual([3]);
    expect(vorschlag(STATUS, [{ art: 'person', id: 1 }]).status).toEqual([3]);
    expect(
      vorschlag(STATUS, [
        { art: 'status', id: 1 },
        { art: 'group_role', id: 3 },
      ]).status,
    ).toEqual([1]);
  });
});

describe('punkteAus', () => {
  const namen = {
    status: (id: number) => STATUS.find((s) => s.id === id)?.name ?? null,
    rolle: (id: number) => (id === 44 ? 'Leiter' : null),
    gruppe: 'Technik',
  };
  const a = { status: [3], gruppe: 7, rollen: [44, 9], weggelassen: [], fertig: false };

  it('zwei Ablagen, je Status und je Rolle ein Punkt mit Namen; Unbekanntes behält die Nummer', () => {
    const p = punkteAus(a, namen);
    expect(p.map((x) => [x.id, abschnittVon(x)])).toEqual([
      ['ablage:zugang', 'ablagen'],
      ['ablage:einstellungen', 'ablagen'],
      ['status:3', 'zuhoeren'],
      ['rolle:44', 'technik'],
      ['rolle:9', 'technik'],
    ]);
    expect(p[2].titel).toBe('Rechte für Status „Mitglied“');
    expect(p[3].titel).toBe('Rechte für „Leiter“ in „Technik“');
    expect(p[4].titel).toBe('Rechte für „Rolle 9“ in „Technik“');
  });

  it('ohne Gruppe keine Technik-Punkte, auch wenn noch Rollen dastehen', () => {
    expect(punkteAus({ ...a, gruppe: null }, namen).map(abschnittVon)).not.toContain('technik');
  });
});
