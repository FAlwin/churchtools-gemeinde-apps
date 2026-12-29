import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { dateien, ORDNER, WURZEL } from './quelltexte.testutil';

/**
 * **Große Quelldateien dürfen nicht weiter wachsen** (#1317).
 *
 * Gezählt wird der ausgelieferte Quelltext (`.ts`, `.tsx`, `.scss`) aller Workspaces, von `ui/` und `shared/`.
 * Nicht gezählt: Tests, Testhelfer (`*.testutil.*`, `*.testhilfe.*`), Demos (`demo*`, `devHarness`, Ordner `dev/`),
 * `scripts/`, `e2e/`, `dist`. Gezählt wird wie mit `wc -l`.
 *
 * Regeln:
 *  - Keine Datei hat mehr als 800 Zeilen, außer sie steht unten mit ihrer Obergrenze.
 *  - Die Obergrenze ist der nächste 50er, der mindestens 10 Zeilen über dem Stand beim Eintragen liegt – kleine
 *    Fehlerbehebungen bleiben grün und parallele PRs blockieren sich nicht.
 *  - Eine gelistete Datei darf ihre Obergrenze nicht überschreiten. **Obergrenzen nie erhöhen, sondern etwas
 *    herauslösen** (Hook, Teil-Komponente, Regel-Modul). Auch keine neuen Einträge, um den Test grün zu bekommen.
 *  - Nachziehen: Ist eine gelistete Datei weg oder höchstens 800 Zeilen lang, wird ihr Eintrag gestrichen. Liegt sie
 *    100 oder mehr Zeilen unter ihrer Obergrenze, wird diese gesenkt (wieder nächster 50er mit
 *    mindestens 10 Zeilen Luft).
 */
const GRENZE = 800;
const STUFE = 50;
const SPIELRAUM = 100;
const LUFT = 10;

/** Stand 29.12.2026. */
const OBERGRENZEN: Record<string, number> = {
  'anmeldungen/src/Baukasten.module.scss': 1950,
  'anmeldungen/src/einrichten.ts': 1500,
  'shared/anmeldung/formular.ts': 1450,
  'client/src/pages/ChordChart.tsx': 1400,
  'ui/anmeldeformular/AnmeldeFormular.module.scss': 1400,
  'ui/lied/chordPdf.ts': 1400,
  'ui/abwesenheiten/AbwesenheitenSeite.tsx': 1350,
  'anmeldungen/src/Baukasten.tsx': 1350,
  'anmeldungen/src/AnmeldungenReiter.tsx': 1350,
  'dienstplaner/src/PersonenRaster.tsx': 1300,
  'dienstplaner/src/Planen.tsx': 1200,
  'protokolle/src/ProtokollSchreiben.tsx': 1200,
  'shared/types/index.ts': 1200,
  'anmeldungen/src/Preise.tsx': 1150,
  'protokolle/src/ToDoFenster.tsx': 1150,
  'dienstplaner/src/LiveAnsicht.tsx': 1150,
  'anmeldungen/src/nachweisArten.ts': 1100,
  'shared/protokolle/aufgaben.ts': 1100,
  'client/src/components/ScrollDeck.tsx': 1100,
  'shared/ct/liveVerlauf.ts': 1000,
  'ui/icons/icons.tsx': 1000,
  'dienstplaner/src/Planen.module.scss': 1000,
  'dienstplaner/src/LiveAnsicht.module.scss': 1000,
  'protokolle/src/KiFuellenFenster.tsx': 1000,
  'anmeldungen/src/Startseite.tsx': 950,
  'shared/website/render.ts': 950,
  'ui/ablauf/PunktFenster.tsx': 950,
  'shared/anmeldung/bedingungen.ts': 950,
  'dienstplaner/src/PersonenRaster.module.scss': 950,
  'organigramm/src/App.tsx': 900,
  'organigramm/src/KinderJugend.tsx': 900,
  'anmeldungen/src/VeranstaltungSeite.tsx': 900,
  'client/src/components/PageDeck.tsx': 900,
  'dienstplaner/src/useEinteilen.tsx': 900,
  'shared/ct/schreibKern.ts': 900,
  'ui/anmeldeformular/AnmeldeFormular.tsx': 900,
  'anmeldungen/src/Bearbeiten.tsx': 850,
  'shared/anmeldung/tabelle.ts': 850,
  'shared/website/freigabe.ts': 850,
  'protokolle/src/Sitzungen.tsx': 850,
  'anmeldungen/src/ablaeufe.ts': 850,
  'protokolle/src/ToDos.tsx': 850,
  'shared/anmeldung/ablaeufe.ts': 850,
  'client/src/pages/ChordChart.module.scss': 850,
  'shared/protokolle/ki.ts': 850,
};

/** Wie `wc -l`; eine letzte Zeile ohne Zeilenumbruch zählt mit. */
export function zeilenZahl(text: string): number {
  if (text === '') return 0;
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

/** `pfad` ist relativ zur Wurzel des Repos – nie absolut, sonst entscheiden fremde Ordnernamen mit. */
export function wirdGezaehlt(pfad: string): boolean {
  const teile = pfad.split(/[\\/]/);
  const name = teile.pop()!;
  if (teile.some((t) => ['dev', 'scripts', 'e2e', 'testHilfen'].includes(t))) return false;
  if (teile.some((t) => t === 'dist' || t.startsWith('dist-'))) return false;
  if (!/\.(ts|tsx|scss)$/.test(name)) return false;
  if (/\.(test|testutil|testhilfe)\./.test(name)) return false;
  return !/^demo|Demo|^devHarness\./.test(name);
}

/** Die Obergrenze für eine Datei mit `n` Zeilen. */
export function obergrenze(n: number): number {
  return Math.ceil((n + LUFT) / STUFE) * STUFE;
}

/** Die Meldungen zu einem Stand (Datei → Zeilen) gegen die Liste; leer = alles in Ordnung. */
export function pruefe(
  zeilen: ReadonlyMap<string, number>,
  grenzen: Readonly<Record<string, number>>,
): string[] {
  const meldungen: string[] = [];
  for (const [datei, n] of zeilen) {
    if (n > GRENZE && !(datei in grenzen))
      meldungen.push(
        `${datei}: ${n} Zeilen, erlaubt ${GRENZE}. Teile die Datei auf (Hook, Teil-Komponente, Regel-Modul).`,
      );
  }
  for (const [datei, grenze] of Object.entries(grenzen)) {
    const n = zeilen.get(datei);
    if (n === undefined)
      meldungen.push(`${datei}: gibt es nicht (mehr). Streiche den Eintrag aus OBERGRENZEN.`);
    else if (n <= GRENZE)
      meldungen.push(
        `${datei}: ${n} Zeilen, höchstens ${GRENZE}. Streiche den Eintrag aus OBERGRENZEN.`,
      );
    else if (n > grenze)
      meldungen.push(
        `${datei}: ${n} Zeilen, erlaubt ${grenze}. Löse etwas heraus; die Obergrenze wird nie erhöht.`,
      );
    else if (grenze - n >= SPIELRAUM)
      meldungen.push(
        `${datei}: ${n} Zeilen, Obergrenze ${grenze}. Senke sie in OBERGRENZEN auf ${obergrenze(n)}.`,
      );
  }
  return meldungen;
}

// `ORDNER` kennt `shared` nur als `shared/src`; dessen Quelltext liegt aber direkt darunter.
const QUELLEN = [...ORDNER, 'shared'];

function stand(): Map<string, number> {
  const zeilen = new Map<string, number>();
  for (const ordner of QUELLEN) {
    for (const p of dateien(ordner, /\.(ts|tsx|scss)$/)) {
      const rel = relative(WURZEL, p);
      if (wirdGezaehlt(rel)) zeilen.set(rel, zeilenZahl(readFileSync(p, 'utf8')));
    }
  }
  return zeilen;
}

describe('Dateigröße (#1317)', () => {
  const zeilen = stand();

  it(`keine Datei über ${GRENZE} Zeilen oder über ihrer Obergrenze, Liste nachgezogen`, () => {
    expect(pruefe(zeilen, OBERGRENZEN)).toEqual([]);
  });

  it('gezählt werden alle Workspaces, ui/ und shared/ (keine stille Null)', () => {
    const leer = QUELLEN.filter(
      (o) => o !== 'shared/src' && ![...zeilen.keys()].some((d) => d.startsWith(`${o}/`)),
    );
    expect(leer).toEqual([]);
  });

  it(`jede Obergrenze ist ein ${STUFE}er über ${GRENZE}`, () => {
    for (const grenze of Object.values(OBERGRENZEN)) {
      expect(grenze % STUFE).toBe(0);
      expect(grenze).toBeGreaterThan(GRENZE);
    }
  });
});

describe('die Zählung und Auswertung selbst', () => {
  const lage = (n: number | null, grenzen: Record<string, number> = { 'a.ts': 1000 }) =>
    pruefe(new Map(n === null ? [] : [['a.ts', n]]), grenzen);

  it('Zeilen wie wc -l', () => {
    expect(zeilenZahl('')).toBe(0);
    expect(zeilenZahl('a\nb\n')).toBe(2);
    expect(zeilenZahl('a\nb')).toBe(2);
    expect(zeilenZahl('a\n\n')).toBe(2);
  });

  it('Ausnahmen: Tests, Testhelfer, Demos, Werkzeuge und Build', () => {
    for (const p of [
      'client/src/pages/ChordChart.test.tsx',
      'shared/ct/gruppenart.testutil.ts',
      'protokolle/src/nachbau.testhilfe.ts',
      'server/src/testHilfen/ablageFake.ts',
      'website/src/demo.ts',
      'client/src/dev/liveDemo.ts',
      'ui/buehne/buehnenDemo.ts',
      'client/src/devHarness.tsx',
      'server/scripts/probe.ts',
      'e2e/a.spec.ts',
      'client/dist/a.ts',
      'anmeldungen/dist-extension/a.scss',
    ])
      expect(wirdGezaehlt(p), p).toBe(false);
    for (const p of [
      'ui/ablauf/PunktFenster.tsx',
      'shared/types/index.ts',
      'dienstplaner/src/Planen.module.scss',
    ])
      expect(wirdGezaehlt(p), p).toBe(true);
  });

  it('Obergrenze: nächster 50er mit mindestens 10 Zeilen Luft', () => {
    expect(obergrenze(1340)).toBe(1350);
    expect(obergrenze(1341)).toBe(1400);
    expect(obergrenze(1350)).toBe(1400);
    expect(obergrenze(801)).toBe(850);
  });

  it('neue Datei: 800 ist erlaubt, 801 nicht', () => {
    expect(lage(800, {})).toEqual([]);
    expect(lage(801, {})[0]).toContain('a.ts: 801 Zeilen, erlaubt 800');
  });

  it('gelistete Datei: bis zur Obergrenze erlaubt, darüber nicht', () => {
    expect(lage(1000)).toEqual([]);
    expect(lage(1001)[0]).toContain('a.ts: 1001 Zeilen, erlaubt 1000');
  });

  it('Nachziehen: 99 unter der Grenze ist in Ordnung, ab 100 nicht', () => {
    expect(lage(901)).toEqual([]);
    expect(lage(900)[0]).toContain('auf 950');
    expect(lage(860)[0]).toContain('auf 900');
  });

  it('Eintrag streichen: Datei weg oder höchstens 800 Zeilen', () => {
    expect(lage(null)[0]).toContain('Streiche den Eintrag');
    expect(lage(800, { 'a.ts': 850 })[0]).toContain('Streiche den Eintrag');
    expect(lage(801, { 'a.ts': 850 })).toEqual([]);
  });
});
