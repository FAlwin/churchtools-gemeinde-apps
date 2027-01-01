/**
 * **Was auf die Blätter der Einteilung kommt** (H4, PR 4b): Gruppenname, Farbe und Namen, sonst nichts – die Blätter
 * hängen oft aus. Kein Alter, keine Wünsche, keine Marken. Gezeichnet wird in `anmeldungen/src/einteilungPdf.ts`.
 */
import type { EinteilungsStand } from './einteilung';
import { listen, type SichtPerson } from './einteilungSicht';

export interface DruckGruppe {
  name: string;
  /** Nummer der Gruppenfarbe. */
  farbe: number;
  teilnehmer: string[];
  leitung: string[];
}

const klein = (s: string) => s.trim().toLowerCase();

/**
 * **Die Namen fürs Papier.** Gekürzt heißt immer „Mia M.“ – anders als am Bildschirm (`kurznamen`), wo ein einmaliger
 * Vorname allein steht und bei Gleichen der ganze Name. Zwei „Mia M.“ bekommen so viele Buchstaben mehr, bis man sie
 * unterscheidet („Mia Me.“, „Mia Mü.“). Heißen zwei ganz gleich, hilft auch der volle Name nicht: Es bleibt beim ersten
 * Buchstaben.
 */
export function druckNamen(personen: readonly SichtPerson[], kuerzen: boolean) {
  const name = (p: SichtPerson) => {
    const vor = p.vor.trim();
    const nach = p.nach.trim();
    // Ohne Vornamen bliebe beim Kürzen nichts Lesbares.
    if (!kuerzen || !vor || !nach) return `${vor} ${nach}`.trim();
    const andere = personen
      .filter((x) => x.id !== p.id && klein(x.vor) === klein(vor) && klein(x.nach) !== klein(nach))
      .map((x) => klein(x.nach));
    const zeichen = [...nach];
    const gleich = (n: number) => {
      const anfang = klein(zeichen.slice(0, n).join(''));
      return andere.some((x) => x.startsWith(anfang));
    };
    let n = 1;
    while (n < zeichen.length && gleich(n)) n++;
    return `${vor} ${zeichen.slice(0, n).join('')}${n < zeichen.length ? '.' : ''}`;
  };
  return new Map(personen.map((p) => [p.id, name(p)]));
}

/** Die Gruppen in ihrer Reihenfolge mit den Namen in der Reihenfolge von `personen`. */
export function druckGruppen(
  stand: EinteilungsStand,
  personen: readonly SichtPerson[],
  wahl: { kuerzen: boolean; leitung: boolean },
): DruckGruppe[] {
  const namen = druckNamen(personen, wahl.kuerzen);
  const { je } = listen(stand, personen);
  const nur = (l: readonly SichtPerson[]) => l.map((p) => namen.get(p.id)!);
  return stand.gruppen.map((g) => {
    const l = je.get(g.key)!;
    return {
      name: g.name,
      farbe: g.farbe,
      teilnehmer: nur(l.teilnehmer),
      leitung: wahl.leitung ? nur(l.leitung) : [],
    };
  });
}

/** Wer noch keine Gruppe hat, fehlt auf dem Blatt – das muss dastehen. Nur Teilnehmer; `null`, wenn niemand fehlt. */
export function fehltAufDemBlatt(
  stand: EinteilungsStand,
  personen: readonly SichtPerson[],
): string | null {
  const n = listen(stand, personen).ohne.teilnehmer.length;
  if (!n) return null;
  return n === 1
    ? '1 Teilnehmer hat noch keine Gruppe und fehlt auf dem Blatt.'
    : `${n} Teilnehmer haben noch keine Gruppe und fehlen auf dem Blatt.`;
}
