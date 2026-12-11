import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { dateien, WURZEL } from './quelltexte.testutil';

/**
 * **Keine Meldung an Nutzer als Klartext-`Error`** (#1320, Code-Check 11.12.2026). `fehlerMeldung` (`ui/ct/fehlerMeldung.ts`)
 * kennt nur `ApiError` und seine Unterklassen; jeder andere Fehler gilt als „keine Antwort“ und heißt dort
 * „ChurchTools antwortet gerade nicht“ – auch wenn ChurchTools geantwortet hat. In den Protokollen, im Organigramm und im
 * Dienstplaner stand das an acht Stellen („hat … nicht übernommen“, „kein Status aktiv“, ein Fehlerkürzel als Text).
 *
 * Wer etwas sagen will, wirft einen vorhandenen Typ aus `ui/ct/fehler.ts`: `NichtUebernommen` (das Nachlesen zeigt etwas
 * anderes), `Unklar` (nicht wiederholen), sonst `ApiError` mit 409/422 und dem Text. Erlaubt bleibt ein Klartext-`Error`
 * nur als **innerer Kurzschluss**, den der Aufrufer gleich selbst fängt – und der steht hier, Wort für Wort, in der Liste.
 */
const APPS = ['protokolle/src', 'organigramm/src', 'dienstplaner/src'];

/** Innere Kurzschlüsse und Programmierfehler – nie ein Text, den jemand zu lesen bekommt. */
const ERLAUBT = new Set([
  'anders', // protokolle/terminEintragen, planen: „Termin anders als geplant“, vom Aufrufer gefangen
  'keine Liste', // protokolle/eventsLesen
  'keine Antwort', // organigramm/ladeRegelStand
  'kein Start', // dienstplaner/App
  'Abwesenheiten ohne Quelle', // dienstplaner/Abwesenheiten: Programmierfehler (fehlende Verdrahtung)
]);

/** Jeder `throw new Error(…)` mit seinem ersten Argument (Text zwischen den Anführungszeichen, sonst der Ausdruck). */
export function klartextWuerfe(text: string): { zeile: number; meldung: string }[] {
  return [...text.matchAll(/throw new Error\(\s*([^)]*)\)/g)].map((m) => {
    const arg = m[1].trim().replace(/,$/, '');
    const literal = /^(['"`])([\s\S]*)\1$/.exec(arg);
    return {
      zeile: text.slice(0, m.index).split('\n').length,
      meldung: literal ? literal[2] : arg,
    };
  });
}

/** Alle Würfe aus dem Quelltext der drei Apps – ohne Tests, Test- und Demo-Hilfen. */
function alleWuerfe(): { rel: string; zeile: number; meldung: string }[] {
  const aus: { rel: string; zeile: number; meldung: string }[] = [];
  for (const ordner of APPS) {
    for (const datei of dateien(ordner, /\.(ts|tsx)$/)) {
      const rel = relative(WURZEL, datei);
      if (/\.test\.tsx?$|testutil|testhilfe|testdaten|demo/.test(rel)) continue;
      for (const w of klartextWuerfe(readFileSync(datei, 'utf8'))) aus.push({ rel, ...w });
    }
  }
  return aus;
}

describe('kein Klartext-Error für Meldungen (#1320)', () => {
  it('in Protokollen, Organigramm und Dienstplaner nur die Kurzschlüsse der Liste', () => {
    const funde = alleWuerfe()
      .filter((w) => !ERLAUBT.has(w.meldung))
      .map((w) => `${w.rel}:${w.zeile} – ${w.meldung}`);
    expect(funde).toEqual([]);
  });

  it('erkennt die Würfe (Gegenprobe gegen einen Test, der nichts finden kann)', () => {
    expect(
      klartextWuerfe("if (x) throw new Error('ChurchTools hat es nicht übernommen.');"),
    ).toEqual([{ zeile: 1, meldung: 'ChurchTools hat es nicht übernommen.' }]);
    expect(klartextWuerfe('a\nthrow new Error(\n  `Fehler ${x}`,\n);')).toEqual([
      { zeile: 2, meldung: 'Fehler ${x}' },
    ]);
    expect(klartextWuerfe('throw new Error(texte.nichtUebernommen);')).toEqual([
      { zeile: 1, meldung: 'texte.nichtUebernommen' },
    ]);
    expect(klartextWuerfe("throw new ApiError(409, 'x');")).toEqual([]);
  });

  it('jeder Eintrag der Liste kommt noch vor (sonst ist sie Ballast)', () => {
    const vorhanden = new Set(alleWuerfe().map((w) => w.meldung));
    expect([...ERLAUBT].filter((e) => !vorhanden.has(e))).toEqual([]);
  });
});
