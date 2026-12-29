/**
 * **Die Seite „Anmelden“ und was dazugehört** (ER-6c) – Schritte 2 bis 5 von „Einrichten zum Live-Gang“ der Anleitung als Daten
 * für `@shared/ct/einrichtung`: wer „Anmelden“ sieht, die Altersgruppe für Kinder (nur geprüft) und welche offenen
 * Veranstaltungen noch einmal gespeichert werden müssen. Ohne Netz. Der Wächter `anmeldenSoll.test.ts` vergleicht das Recht mit
 * der Anleitung.
 *
 * „Anmelden“ ist eine **eigene Erweiterung**. Ob es sie gibt, sagen nur die Rechte-Definitionen: Die Liste der Module zeigt nur,
 * was man selbst sehen darf (gemessen 29.12.2026). Fehlt sie, ist das kein Mangel – dann gibt es nichts zu prüfen.
 */
import { nummernAus } from '../ct/einrichtungAuswahl';
import type { EigenerPunkt, FremdesRecht, Punkt } from '../ct/einrichtung';
import { GruppenartFehler, modulRechtAus, rechtTraegerAus, type RechtZiel } from '../ct/gruppenart';
import type { OeffentlicheEinstellungen } from './formular';
import type { Altersgruppe } from './fuerWen';
import { linksVeraltet, type RechtsLinks } from './rechtsLinks';
import type { Stammdatum } from './vorbereiten';

const MODUL = 'anmelden';

export const RECHTE_ANMELDEN: readonly FremdesRecht[] = [
  {
    modul: MODUL,
    schluessel: 'view',
    text: 'Die Erweiterung „Anmelden“ sehen',
    dataId: null,
  },
];

// ── Gibt es „Anmelden“, und wer sieht es heute? ────────────────────────────────────────────────────────────────

/** Steht in der Frage und in der Prüfliste, wenn es die zweite Erweiterung nicht gibt. */
export const OHNE_ANMELDEN =
  'Für diese Seite braucht ihr die zweite Erweiterung „Anmelden“. In ChurchTools ist sie noch nicht installiert. Ohne sie melden sich alle über den Link zum Formular an.';

/** „Anmelden“ ist da, aber für niemanden ausgewählt – ein Hinweis, kein Mangel. */
export const NIEMAND_ANMELDEN =
  'Bisher ist kein Status ausgewählt, der die Seite „Anmelden“ sieht.';

export type AnmeldenLage =
  /** In ChurchTools nicht installiert. */
  | { art: 'fehlt' }
  /** Ließ sich nicht lesen – das ist nie „nicht installiert“ und nie „niemand“. */
  | { art: 'unklar' }
  /** Welche Status die Seite heute sehen. */
  | { art: 'da'; status: number[] };

/** Die Nummer des Rechts; `null` = nicht installiert. Wirft, wenn sich die Definitionen nicht lesen lassen. */
export function anmeldenNummer(definitionen: unknown): number | null {
  const module = (definitionen as { modules?: unknown } | null)?.modules;
  const unlesbar = () =>
    new GruppenartFehler('unlesbar', 'Die Rechte von „Anmelden“ ließen sich nicht lesen.', '');
  if (!Array.isArray(module)) throw unlesbar();
  if (!(module as ({ key?: unknown } | null)[]).some((m) => m?.key === MODUL)) return null;
  const nummer = modulRechtAus(definitionen, MODUL, RECHTE_ANMELDEN[0].schluessel);
  if (nummer === null) throw unlesbar();
  return nummer;
}

export function anmeldenLageAus(summary: unknown): AnmeldenLage {
  const ziele = rechtTraegerAus(summary);
  if (!ziele) return { art: 'unklar' };
  return { art: 'da', status: ziele.filter((z) => z.art === 'status').map((z) => z.id) };
}

/** Mitglied, Freund, Interessent (E101) – an den festen internen Namen, nicht an der Übersetzung. */
const VORSCHLAG = ['status.member', 'status.friend', 'status.potential'];

/**
 * Womit die Frage anfängt, solange sie nie beantwortet wurde: wer die Seite heute schon sieht, sonst der Vorschlag. Nur eine
 * Vorauswahl in der Frage – die Prüfliste meldet deswegen nichts als fehlend.
 */
export function anmeldenVorschlag(lage: AnmeldenLage, status: readonly Stammdatum[]): number[] {
  if (lage.art !== 'da') return [];
  if (lage.status.length > 0) return lage.status;
  return status.filter((s) => VORSCHLAG.includes(s.name)).map((s) => s.id);
}

/** Aus dem gespeicherten Wert. `undefined`: nie gefragt – etwas anderes als „niemand“. */
export const anmeldenAus = (roh: unknown): number[] | undefined =>
  Array.isArray(roh) ? nummernAus(roh) : undefined;

/** Für niemanden ausgewählt? Ließ sich nicht lesen, wer die Seite sieht, bleibt das offen. */
export const niemandFuerAnmelden = (
  wahl: readonly number[] | undefined,
  lage: AnmeldenLage,
): boolean => lage.art === 'da' && (wahl ?? lage.status).length === 0;

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

const PRAEFIX = 'anmelden:';
export const EINLADUNG_PUNKT = `${PRAEFIX}einladung`;
export const istAnmeldenPunkt = (id: string): boolean => id.startsWith(PRAEFIX);

const unlesbar = (was: string) => new GruppenartFehler('unlesbar', was, was);

/** Je Status ein Punkt. Wurde nie gefragt, zählt, wer die Seite heute sieht. */
export function anmeldenPunkte(
  wahl: readonly number[] | undefined,
  lage: AnmeldenLage,
  name: (z: RechtZiel) => string,
): Punkt[] {
  if (lage.art === 'fehlt') return [];
  const unklar: EigenerPunkt[] =
    lage.art === 'unklar'
      ? [
          {
            art: 'eigen',
            id: `${PRAEFIX}lage`,
            titel: 'Wer „Anmelden“ heute schon sieht',
            zeilen: ['Ließ sich in ChurchTools nicht lesen. Bitte später noch einmal prüfen.'],
            unklarVonHand: true,
            stimmt: () => Promise.reject(unlesbar('Wer „Anmelden“ sieht')),
            tun: () => Promise.resolve(),
          },
        ]
      : [];
  return [
    ...unklar,
    ...(wahl ?? (lage.art === 'da' ? lage.status : [])).map((id): Punkt => {
      const ziel: RechtZiel = { art: 'status', id };
      return {
        art: 'rechte',
        id: `${PRAEFIX}status:${id}`,
        titel: `${name(ziel)}: Seite „Anmelden“ sehen`,
        zweck: 'sieht „Anmelden“ im Menü und kann sich dort anmelden',
        ziel,
        rechte: RECHTE_ANMELDEN,
      };
    }),
  ];
}

/**
 * Gilt die Altersgruppe für jüngere Kinder? ChurchTools bringt nur „11-13“ und ältere mit (gemessen 29.12.2026). Geprüft werden die
 * Grenzen, nicht der Name „0-12“ – eine Gemeinde mit „3-10“ hat, was sie braucht.
 */
export const istKinderGruppe = (g: Altersgruppe): boolean =>
  (g.start ?? 0) <= 10 && g.end !== null && g.end < 18;

/** Die Altersgruppe für Kinder: nur geprüft, anlegen muss sie ein Mensch (das Anlegen ist nicht gemessen). */
export const altersgruppePunkt = (
  lesen: () => Promise<readonly Altersgruppe[] | null>,
  link: EigenerPunkt['link'],
): EigenerPunkt => ({
  art: 'eigen',
  id: `${PRAEFIX}altersgruppe`,
  titel: 'Altersgruppe für Kinder',
  zeilen: [
    'Damit lässt sich eine Veranstaltung unter „Für wen?“ auf Kinder begrenzen, z. B. „0-12“ mit den Grenzen 0 und 12',
    'Anlegen in ChurchTools bei den Stammdaten der Gruppen',
  ],
  vonHand: true,
  offenText: 'fehlt, die legst du in ChurchTools an',
  link,
  async stimmt() {
    const gruppen = await lesen();
    if (gruppen === null) throw unlesbar('Die Altersgruppen');
    return gruppen.some(istKinderGruppe);
  },
  tun: () => Promise.resolve(),
});

// ── Offene Veranstaltungen, die noch einmal gespeichert werden müssen ──────────────────────────────────────────

export interface OffeneVeranstaltung {
  name: string;
  einstellungen: Pick<
    OeffentlicheEinstellungen,
    'formularAdresse' | 'einladungGruppe' | 'gemeindeLinks' | 'eigeneLinks'
  >;
}

/** Was die Gemeinde jeder Veranstaltung beim Speichern mitgibt (E113, E115, `rechtsLinks.ts`). */
export interface Gemeindeangaben {
  formularAdresse: string | null;
  einladungGruppe: number | null;
  /** Links der Fußzeile; `undefined`: nicht bekannt (nie gespeichert). */
  links: RechtsLinks | undefined;
}

/**
 * Welche offenen Veranstaltungen kennen die Formular-Adresse, die Einladungsgruppe oder die Links der Fußzeile noch nicht (oder
 * einen alten Stand)? Die Leitung (R2-1) zählt nicht mit: Sie darf auch zu Recht fehlen, der Hinweis ginge dann nie weg.
 */
export const nochZuSpeichern = (
  offene: readonly OffeneVeranstaltung[],
  g: Gemeindeangaben,
): string[] =>
  offene
    .filter(
      ({ einstellungen: e }) =>
        (g.formularAdresse !== null && e.formularAdresse !== g.formularAdresse) ||
        (g.einladungGruppe !== null && e.einladungGruppe !== g.einladungGruppe) ||
        linksVeraltet(e, g.links),
    )
    .map((v) => v.name);

/** `offene: null` – die Veranstaltungen ließen sich nicht lesen. */
export function speichernPunkt(
  offene: readonly OffeneVeranstaltung[] | null,
  g: Gemeindeangaben,
): EigenerPunkt {
  const namen = offene ? nochZuSpeichern(offene, g) : [];
  return {
    art: 'eigen',
    id: 'formular:speichern',
    titel: 'Offene Veranstaltungen kennen die neuesten Einstellungen',
    zeilen: [
      'Adresse des Formulars, Einladung und die Links zu Impressum und Datenschutz stehen in jeder Veranstaltung. Dorthin kommen sie erst beim Speichern: Veranstaltung öffnen, eine Kleinigkeit ändern, fertig',
      ...namen,
    ],
    vonHand: true,
    offenText: `einmal speichern: ${namen.join(', ')}`,
    stimmt: () =>
      offene === null
        ? Promise.reject(unlesbar('Die offenen Veranstaltungen'))
        : Promise.resolve(namen.length === 0),
    tun: () => Promise.resolve(),
  };
}
