/**
 * **Die Präsentation** (Bauplan O4, abgenommen im Entwurf am 19.10.2026) – z. B. für die Mitgliederversammlung.
 *
 * - **Übersicht:** die Bereiche (oberste Gruppen) als Kacheln, in derselben Reihenfolge wie der Baum
 *   (`bereicheSortiert`), mit Leitung, Gruppen und Zahl der Personen.
 * - **Bereich:** seine Gruppen als Spalten. Jede Spalte listet jede Person ihres ganzen Teilbaums **einmal**
 *   (`teilbaumPersonen` – „unter Technik steht jeder Techniker einmal“); die Untergruppen stehen aufklappbar
 *   darunter, mit Pfad. Ein Bereich ohne Untergruppen ist selbst die einzige Spalte.
 *
 * Gezählt wird nur, was man sehen darf: Gruppen, deren Mitglieder ChurchTools nicht zeigt, fehlen in
 * `mitglieder` und tragen `sichtbar: false`. `vollstaendig` heißt: die Gruppe UND ihr ganzer Teilbaum sind lesbar –
 * nur dann darf die Oberfläche bei null Personen „gesucht“ sagen, sonst „nicht sichtbar“.
 * „Neue Gliederung“ (O7-4): derselbe Aufbau aus dem Plan – `planAlsBaum` liefert die Knoten, hier wird nichts nachgebaut.
 */
import { direkteGruppen, nachfahren, type Knoten } from './gruppen';
import { rollenRang, type Mitglied, type Rolle } from './mitglieder';
import {
  gezeigtePersonen,
  gruppenLeitung,
  gruppenPersonen,
  leitungNachStufe,
  OHNE_GRENZE,
  teilbaumPersonen,
  type PersonenGrenze,
} from './personen';

/**
 * Große Bereiche zuerst (die meisten Gruppen darunter), dann nach Name – EINE Reihenfolge für Baum und Präsentation.
 * Platzhalter für Obergruppen, die man nicht sehen darf (`verborgen`, O10-4), stehen immer HINTER den echten Bereichen,
 * untereinander nach ID – auch der größte Kasten rückt nicht nach vorn (alle heißen gleich, der Name entschiede nichts).
 */
export function bereicheSortiert(baum: readonly Knoten[]): Knoten[] {
  return [...baum].sort((a, b) => {
    if (!!a.verborgen !== !!b.verborgen) return a.verborgen ? 1 : -1;
    if (a.verborgen) return a.gruppe.id - b.gruppe.id;
    return (
      nachfahren(b).length - nachfahren(a).length ||
      a.gruppe.name.localeCompare(b.gruppe.name, 'de')
    );
  });
}

export interface PUntergruppe {
  knoten: Knoten;
  /** Gruppen zwischen Spalte und Untergruppe (ohne beide), für „Ton › Kurs“. */
  pfad: string[];
  personen: Mitglied[];
  /** Davon zu zeigen – ohne die abgewählten Rollen (#915). `personen` zählt weiter alle. */
  gezeigt: Mitglied[];
  sichtbar: boolean;
}

export interface PSpalte {
  knoten: Knoten;
  /** Jede Person des Teilbaums einmal – Leitung dieser Gruppe zuerst. */
  personen: Mitglied[];
  /** Davon zu zeigen – ohne die abgewählten Rollen (#915). `personen` zählt weiter alle. */
  gezeigt: Mitglied[];
  sichtbar: boolean;
  vollstaendig: boolean;
  unter: PUntergruppe[];
}

export interface PBereich {
  knoten: Knoten;
  /** Die Leitung mit Namen – so weit die Grenze es erlaubt (#915 C). */
  leitung: Mitglied[];
  /** Die übrige Leitung, nur gezählt („1 Leiter“) – `null`, wenn es keine gibt. */
  leitungOhneNamen: string | null;
  /** Personen im ganzen Bereich, jede einmal. */
  personen: number;
  sichtbar: boolean;
  vollstaendig: boolean;
  /** Die direkten Gruppen – oder der Bereich selbst, wenn er keine hat. */
  spalten: PSpalte[];
}

export interface Praesentation {
  bereiche: PBereich[];
  /** Wie viele davon echte Bereiche sind – ein Kasten für eine unsichtbare Obergruppe (`verborgen`) ist keiner. */
  echteBereiche: number;
  /** Gruppen direkt unter den Bereichen, jede einmal (auch wenn sie unter zwei Bereichen steht). */
  gruppen: number;
  /** Personen in allen Bereichen, jede einmal. */
  personen: number;
}

export function praesentationAus(
  baum: readonly Knoten[],
  mitglieder: ReadonlyMap<number, readonly Mitglied[]>,
  rollen: ReadonlyMap<number, Rolle>,
  name: (personId: number) => string,
  /** Abgewählte Rollen („Welche Rollen“, #915) – nur für die Listen; Zahlen und Leitung zählen alle. */
  aus: ReadonlySet<string> = new Set(),
  /** Wie viel man von den Personen je Gruppe sehen darf (#915 C) – für Listen UND Leitung; die Zahlen zählen alle. */
  grenze: PersonenGrenze = OHNE_GRENZE,
): Praesentation {
  const rang = rollenRang(rollen);
  const eigene = (k: Knoten) => mitglieder.get(k.gruppe.id) ?? [];
  const sichtbar = (k: Knoten) => mitglieder.has(k.gruppe.id);
  // Ein Platzhalter (O10-4) hat keine eigenen Mitglieder – „vollständig“ heißt dort: alle Untergruppen darunter lesbar.
  const vollstaendig = (k: Knoten) =>
    (k.verborgen || sichtbar(k)) && nachfahren(k).every((id) => mitglieder.has(id));

  const zeigen = (personen: Mitglied[], gruppen: number[]) =>
    gezeigtePersonen(personen, gruppen, mitglieder, rollen, aus, grenze);

  const unterVon = (k: Knoten, pfad: string[]): PUntergruppe[] =>
    k.kinder.flatMap((c) => {
      const personen = gruppenPersonen(eigene(c), name, rang);
      return [
        {
          knoten: c,
          pfad,
          personen,
          gezeigt: zeigen(personen, [c.gruppe.id]),
          sichtbar: sichtbar(c),
        },
        ...unterVon(c, [...pfad, c.gruppe.name]),
      ];
    });
  const spalte = (k: Knoten, mitUnter: boolean): PSpalte => {
    const personen = teilbaumPersonen(k, mitglieder, name, rang);
    return {
      knoten: k,
      personen,
      gezeigt: zeigen(personen, [k.gruppe.id, ...nachfahren(k)]),
      sichtbar: sichtbar(k),
      vollstaendig: vollstaendig(k),
      unter: mitUnter ? unterVon(k, []) : [],
    };
  };

  const alle = new Set<number>();
  const bereiche = bereicheSortiert(baum).map((b): PBereich => {
    const personen = teilbaumPersonen(b, mitglieder, name, rang);
    for (const p of personen) alle.add(p.personId);
    const leitung = leitungNachStufe(
      gruppenLeitung(eigene(b), rollen, name, rang),
      grenze(b.gruppe.id),
      rollen,
      name,
    );
    return {
      knoten: b,
      leitung: leitung.namen,
      leitungOhneNamen: leitung.ohneNamen,
      personen: personen.length,
      sichtbar: sichtbar(b),
      vollstaendig: vollstaendig(b),
      spalten: b.kinder.length ? b.kinder.map((c) => spalte(c, true)) : [spalte(b, false)],
    };
  });
  return {
    bereiche,
    echteBereiche: bereiche.filter((b) => !b.knoten.verborgen).length,
    gruppen: new Set(bereiche.flatMap((b) => direkteGruppen(b.knoten).map((k) => k.gruppe.id)))
      .size,
    personen: alle.size,
  };
}
