/**
 * **Der Takt des Bau-Dienstes** (W5-4b-1): `npm start` läuft dauerhaft und macht in festen Abständen einen Lauf (`ablauf.ts`).
 * Hier steht nur die Zeitsteuerung – reine Logik mit eingespritzter Uhr und Schlaf-Funktion, damit sie sich ohne echte Wartezeit
 * testen lässt. Verkabelt wird sie in `start.ts`.
 *
 * - **Alle 3 Minuten ein Lauf, strikt nacheinander:** Der nächste Lauf beginnt frühestens 3 Minuten nach dem Ende des vorigen. Es
 *   gibt nie zwei gleichzeitig – auch nicht, wenn einer die Obergrenze überschreitet (siehe unten).
 * - **Täglich um 03:00** (Uhr der Gemeinde – die Zeitzone liefert der Lauf selbst aus `/api/config`, Rückfall `STANDARD_ZEITZONE`)
 *   ein **erzwungener** Neubau ohne den lokalen Stand-Vergleich. Verpasst der Dienst 03:00 (Neustart, lange Pause), kommt der Lauf
 *   beim nächsten Takt nach – **höchstens einmal je Kalendertag**: Der Tag ist erledigt, sobald der **lokale Bau** des erzwungenen
 *   Laufs durch war; bricht schon der lokale Bau ab, wird er beim nächsten Versuch wiederholt. Ein Fehler beim *Hochladen* wiederholt
 *   den Neubau nicht (das Erzwingen betrifft nur den lokalen Bau; bei einem Dauerfehler würden sonst alle 30 Minuten alle Bilder neu
 *   geholt). **Grenze:** Der Tag steht nur im Speicher – nach einem Neustart gilt er als nicht erledigt, der erste Lauf nach 03:00
 *   erzwingt dann einmal.
 * - **Fehler und Abbruch** (Exit-Code ≠ 0, geworfene Ausnahme, Überschreitung) → nächster Versuch nach 3 → 6 → 12 → 30 Minuten (und
 *   dabei bleibt es), ein erfolgreicher Lauf setzt zurück. Das ist die Bremse gegen einen Dienst, der ChurchTools oder den Webspace
 *   dauernd anruft; die 429-Sperre von `ctVerbindung` gilt zusätzlich.
 * - **Obergrenze je Lauf: 10 Minuten.** Danach gilt der Lauf als Abbruch (Konsolenmeldung, Wartezeit wie bei jedem Fehler). Der Lauf
 *   selbst lässt sich nicht von außen abbrechen – seine Teile haben aber alle eigene Zeitgrenzen (`sftp`-Kind 60 s bzw. 5 min und
 *   dann beendet, HTTP-Abrufe 15–30 s). **Damit nie zwei Läufe gleichzeitig laufen, wartet der Takt vor dem nächsten Lauf, bis der
 *   überschrittene wirklich zu Ende ist** (ein Beenden-Signal bricht dieses Warten ab).
 * - **Eine Ausnahme beendet die Schleife nie.** Alles in einer Runde steht unter `try`; sie zählt als Fehler.
 * - **Ruhige Konsole:** Ein Lauf „lokal und online unverändert, keine neuen Hinweise“ schreibt nichts (dieselben Hinweise wie im
 *   zuletzt ausgegebenen Lauf zählen nicht – sie stünden sonst alle 3 Minuten da), stattdessen höchstens stündlich
 *   eine Zeile „läuft – online unverändert seit …“. Alles andere (gebaut, hochgeladen, abgebrochen, neue Hinweise) wird wie im
 *   Einzellauf geschrieben – die Zeilen eines Laufs werden dafür erst gesammelt und dann entweder ausgegeben oder verworfen.
 *   `angehalten` ist ebenso ruhig, nur **der erste** Lauf nach dem Anhalten steht in der Konsole.
 * - **Belegt** (W5-4d-1, ein anderer Bau-Dienst hält die Lauf-Sperre): kein Fehler – der nächste Versuch kommt nach `TAKT_MS`, die
 *   Fehlerfolge bleibt, wie sie war (sie steigt nicht und wird auch nicht zurückgesetzt: belegt sagt nichts über die eigenen Fehler).
 *   Nur die erste Zeile einer Folge steht in der Konsole (wechselt die Kennung, wieder eine), danach höchstens stündlich „läuft – …“.
 *   Hinweise und Ruhe-Zustand der normalen Läufe bleiben unberührt; der erzwungene Neubau des Tages gilt nicht als erledigt.
 * - **Beenden** (`signal`, vom Betriebssystem: SIGTERM/SIGINT): im Leerlauf sofort, während eines Laufs erst nach dessen Ende – nie
 *   ein neuer Lauf danach.
 */
import { tagMonat } from '@shared/ct/datum';
import { ortszeitAus } from '@shared/ct/zeit';
import type { AblaufAusgang } from './ablauf';
import { STANDARD_ZEITZONE } from './lauf';

export const TAKT_MS = 3 * 60_000;
/** Wartezeit nach dem 1., 2., 3. und jedem weiteren Fehler in Folge. */
export const FEHLER_ABSTAENDE_MS = [3, 6, 12, 30].map((m) => m * 60_000);
export const LAUF_MAX_MS = 10 * 60_000;
export const STUNDE_MS = 3_600_000;
/** Ab dieser Stunde (Uhr der Gemeinde) ist der tägliche erzwungene Lauf fällig. */
export const ERZWINGEN_AB_STUNDE = 3;

export type Ausgabe = (text: string, fehler?: boolean) => void;

/** Läuft der Dienst im Takt? `--takt` auf der Befehlszeile oder `BAU_TAKT=ja` – sonst ein Einzellauf. */
export function taktGewuenscht(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): boolean {
  return argv.includes('--takt') || (env.BAU_TAKT ?? '').trim().toLowerCase() === 'ja';
}

/** Wartezeit bis zum nächsten Lauf: 3 Minuten, nach `fehlerFolge` Fehlern in Folge 3 → 6 → 12 → 30. */
export function abstandNach(fehlerFolge: number): number {
  if (fehlerFolge <= 0) return TAKT_MS;
  return FEHLER_ABSTAENDE_MS[Math.min(fehlerFolge, FEHLER_ABSTAENDE_MS.length) - 1];
}

/** Ortszeit `JJJJ-MM-TTTHH:MM` in der Zeitzone; bei einer unbrauchbaren Zeitzone mit dem Rückfall. */
function ortszeit(ms: number, zeitzone: string): { zeit: string; zone: string } {
  const iso = new Date(ms).toISOString();
  try {
    return { zeit: ortszeitAus(iso, zeitzone), zone: zeitzone };
  } catch {
    return { zeit: ortszeitAus(iso, STANDARD_ZEITZONE), zone: STANDARD_ZEITZONE };
  }
}

/**
 * Ist der erzwungene Neubau fällig? Ja, wenn es in der Gemeinde mindestens 03:00 ist und für den **Kalendertag der Gemeinde** noch
 * keiner erfolgreich war. `tag` ist der Tag, den ein erfolgreicher Lauf eintragen soll.
 */
export function erzwingenFaellig(
  jetzt: number,
  zeitzone: string,
  erledigtAm: string | null,
): { faellig: boolean; tag: string } {
  const { zeit } = ortszeit(jetzt, zeitzone);
  const tag = zeit.slice(0, 10);
  return { faellig: Number(zeit.slice(11, 13)) >= ERZWINGEN_AB_STUNDE && erledigtAm !== tag, tag };
}

/** „14.12., 10:02“ in der Uhr der Gemeinde. */
export function zeitText(zeitpunkt: number | string, zeitzone: string): string {
  const ms = typeof zeitpunkt === 'number' ? zeitpunkt : Date.parse(zeitpunkt);
  const { zeit } = ortszeit(ms, zeitzone);
  return `${tagMonat(zeit)}, ${zeit.slice(11, 16)}`;
}

/** Schläft `ms` Millisekunden oder bis das Signal kommt – je nachdem, was zuerst eintritt. */
export function schlafenStandard(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((fertig) => {
    if (signal.aborted) return fertig();
    const ende = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', ende);
      fertig();
    };
    const timer = setTimeout(ende, ms);
    signal.addEventListener('abort', ende, { once: true });
  });
}

export interface TaktUmgebung {
  /**
   * Ein Lauf (`ablaufErgebnis`). `ausgabe` ist der Puffer dieses Laufs – alles, was der Lauf schreiben will, geht dorthin (auch
   * seine `log`-Zeilen), der Takt entscheidet danach, ob es in die Konsole kommt.
   */
  einLauf: (erzwingen: boolean, ausgabe: Ausgabe) => Promise<AblaufAusgang>;
  /** Die Konsole. */
  ausgabe: Ausgabe;
  jetzt?: () => number;
  schlafen?: (ms: number, signal: AbortSignal) => Promise<void>;
}

type Zeile = { text: string; fehler: boolean };

/** Läuft, bis `signal` kommt; kehrt dann – nach dem Ende eines laufenden Laufs – zurück. Wirft nie. */
export async function takt(u: TaktUmgebung, signal: AbortSignal): Promise<void> {
  const jetzt = u.jetzt ?? Date.now;
  /** Die Konsole darf den Takt nie beenden (z. B. ein geschlossenes Ende der Leitung). */
  const ausgabe: Ausgabe = (text, fehler = false) => {
    try {
      u.ausgabe(text, fehler);
    } catch {
      // nichts zu tun – weiter
    }
  };
  const schlafen = u.schlafen ?? schlafenStandard;
  const gestoppt = new Promise<void>((fertig) => {
    if (signal.aborted) fertig();
    else signal.addEventListener('abort', () => fertig(), { once: true });
  });

  let zone = STANDARD_ZEITZONE;
  let fehlerFolge = 0;
  let erzwungenAm: string | null = null;
  let naechster = jetzt();
  let haengend: Promise<void> | null = null;
  /** Der Zustand für die ruhige Konsole: Art der Ruhe, seit wann, wann zuletzt eine Zeile stand. */
  let ruhigArt: 'unveraendert' | 'angehalten' | null = null;
  let ruhigSeit = jetzt();
  let letzteZeile = jetzt();
  /** Die Hinweise des zuletzt ausgegebenen Laufs – gleiche Hinweise machen einen ruhigen Lauf nicht wieder laut. */
  let letzteHinweise = '';
  /** Wer zuletzt „belegt“ meldete (W5-4d-1) – `null`, sobald ein normaler Lauf kam. */
  let belegtVon: string | null = null;

  ausgabe(
    `Bau-Dienst läuft im Takt: alle ${TAKT_MS / 60_000} Minuten ein Lauf, täglich ab ${String(ERZWINGEN_AB_STUNDE).padStart(2, '0')}:00 ein erzwungener Neubau.`,
  );

  while (!signal.aborted) {
    const warten = naechster - jetzt();
    if (warten > 0) await schlafen(warten, signal);
    if (signal.aborted) break;
    if (haengend) {
      // Der überschrittene Lauf läuft noch: erst wenn er wirklich fertig ist, geht es weiter – nie zwei gleichzeitig.
      await Promise.race([haengend, gestoppt]);
      if (signal.aborted) break;
      haengend = null;
    }

    const start = jetzt();
    let ok = false;
    let belegt = false;
    const vorherBelegt: string | null = belegtVon;
    belegtVon = null;
    try {
      const { faellig, tag } = erzwingenFaellig(start, zone, erzwungenAm);
      const zeilen: Zeile[] = [];
      let freigegeben = false;
      const puffer: Ausgabe = (text, fehler = false) => {
        if (freigegeben) ausgabe(text, fehler);
        else zeilen.push({ text, fehler });
      };
      const ausgeben = (): void => {
        freigegeben = true;
        for (const z of zeilen.splice(0)) ausgabe(z.text, z.fehler);
      };

      const lauf = (async (): Promise<
        { ok: true; a: AblaufAusgang } | { ok: false; fehler: unknown }
      > => {
        try {
          return { ok: true, a: await u.einLauf(faellig, puffer) };
        } catch (e) {
          return { ok: false, fehler: e };
        }
      })();
      const grenze = new AbortController();
      const ueberschritten = schlafen(LAUF_MAX_MS, grenze.signal).then(() => 'zeit' as const);
      const erg = await Promise.race([lauf, ueberschritten]);
      grenze.abort();

      if (erg === 'zeit') {
        ausgeben();
        haengend = lauf.then(() => undefined);
        ausgabe(
          `Lauf – ABGEBROCHEN: Er dauert länger als ${LAUF_MAX_MS / 60_000} Minuten. Der nächste Lauf beginnt erst, wenn er zu Ende ist.`,
          true,
        );
      } else if (!erg.ok) {
        ausgeben();
        ausgabe(`Fehler: ${erg.fehler instanceof Error ? erg.fehler.message : 'unbekannt'}`, true);
      } else if (erg.a.belegt !== undefined) {
        // Belegt: nichts geschehen, kein Fehler. Hinweise, Ruhe-Zustand und der erzwungene Tag bleiben unberührt.
        belegt = true;
        if (vorherBelegt !== erg.a.belegt) {
          ausgeben();
          letzteZeile = jetzt();
        } else if (jetzt() - letzteZeile >= STUNDE_MS) {
          letzteZeile = jetzt();
          ausgabe(`läuft – die Lauf-Sperre hält weiter ein anderer Bau-Dienst (${erg.a.belegt})`);
        }
        belegtVon = erg.a.belegt;
      } else {
        const a = erg.a;
        if (a.zeitzone) zone = a.zeitzone;
        ok = a.code === 0;
        const hinweise = (a.hinweise ?? []).join('\n');
        const gleicheHinweise = hinweise === letzteHinweise;
        letzteHinweise = hinweise;
        if (ok && a.ruhig && gleicheHinweise) {
          // Ruhig: nichts schreiben – außer beim Anhalten (der erste Lauf danach steht da) und stündlich eine Zeile.
          if (a.ruhig !== ruhigArt) {
            ruhigSeit = start;
            if (a.ruhig === 'angehalten') ausgeben();
          }
          ruhigArt = a.ruhig;
          if (jetzt() - letzteZeile >= STUNDE_MS) {
            letzteZeile = jetzt();
            ausgabe(
              a.ruhig === 'angehalten'
                ? `läuft – Online-Stellen ist angehalten seit ${zeitText(a.angehaltenSeit ?? ruhigSeit, zone)}`
                : `läuft – online unverändert seit ${zeitText(ruhigSeit, zone)}`,
            );
          }
        } else {
          ausgeben();
          ruhigArt = null;
          letzteZeile = jetzt();
        }
        // Der Tag zählt als erledigt, sobald der LOKALE Bau durch war – ein Fehler beim Hochladen wiederholt nicht den Neubau.
        if (faellig && a.lokal !== 'abgebrochen') erzwungenAm = tag;
      }
      if (!ok && !belegt) ruhigArt = null;
    } catch (e) {
      // Nie die Schleife verlieren: auch ein Fehler im Takt selbst ist nur ein fehlgeschlagener Lauf.
      ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    }

    if (belegt) {
      naechster = jetzt() + TAKT_MS;
      continue;
    }
    fehlerFolge = ok ? 0 : fehlerFolge + 1;
    naechster = jetzt() + abstandNach(fehlerFolge);
    if (!ok && !signal.aborted)
      ausgabe(`Nächster Versuch in ${Math.round(abstandNach(fehlerFolge) / 60_000)} Minuten.`);
  }
  ausgabe('Bau-Dienst beendet.');
}
