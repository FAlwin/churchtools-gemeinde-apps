/**
 * **Was die Nachweise in ChurchTools brauchen** (ER-6d) – als Daten für `@shared/ct/einrichtung`. Ohne Netz. Bis dahin ergänzte die
 * Erweiterung das still, sobald ein Admin sie öffnete; jetzt nennt es die Prüfliste, und gesetzt wird erst nach der Vorschau. Das
 * Anlegen einer Nachweis-Art richtet ihre Ablage und Rechte weiterhin selbst ein – das löst ein Admin ausdrücklich aus.
 *
 * Der Wächter `nachweisSoll.test.ts` vergleicht die Rechte mit der Anleitung (`docs/betrieb/ANMELDUNGEN.md`).
 *
 * Gibt es den Gruppentyp „Nachweis“ nicht, nutzt die Gemeinde keine Nachweise – dann gibt es hier keinen Punkt. Alle Punkte sind
 * `unklarVonHand`: Wer die Ablagen der Nachweise nicht sieht, soll die Anmeldungen trotzdem fertig einrichten können.
 */
import type { EigenerPunkt, FremdesRecht, Punkt, RechtePunkt, RechtSoll } from '../ct/einrichtung';
import { GruppenartFehler } from '../ct/gruppenart';
import type { KategorieAngabe } from '../ct/modulDaten';
import { nachweisAngabenKategorie } from './nachweisAngaben';
import {
  NACHWEIS_ANMELDUNGEN_SEHEN,
  NACHWEIS_LEITER_RECHTE,
  NACHWEIS_STAND_KATEGORIE,
  NACHWEIS_TEILNEHMER_RECHTE,
  type NachweisGruppenRecht,
} from './nachweise';

const PRAEFIX = 'nachweise:';
export const istNachweisPunkt = (id: string): boolean => id.startsWith(PRAEFIX);

/** Eine fertig eingerichtete Nachweis-Art. */
export interface NachweisArtLage {
  /** Nummer der Nachweis-Gruppe. */
  gruppe: number;
  name: string;
  /** Die Rolle der Vertrauenspersonen in dieser Gruppe; `null`: nicht eindeutig zu finden. */
  rolle: number | null;
}

export type NachweisLage =
  /** Den Gruppentyp „Nachweis“ gibt es nicht. */
  | { art: 'fehlt' }
  /** Ließ sich nicht lesen – nie „gibt es nicht“. */
  | { art: 'unklar' }
  /** Die Rollen am Gruppentyp und die Arten, die man sehen darf. */
  | { art: 'da'; leiter: number; teilnehmer: number; arten: NachweisArtLage[] };

// ── Die Rechte ─────────────────────────────────────────────────────────────────────────────────────────────────

const inGruppe = (r: NachweisGruppenRecht): FremdesRecht => ({
  modul: 'churchdb',
  schluessel: r.schluessel,
  text: r.stufe ? `${r.name}, Stufe ${r.dataId}` : r.name,
  dataId: r.dataId,
  gruppenrecht: true,
  ...(r.stufe && { stufe: true }),
});

/** Die Vertrauenspersonen in ihrer Gruppe. `anmeldungTyp` liest die Nummer des Gruppentyps „Anmeldung“ frisch. */
export const rechteVertrauen = (
  anmeldungTyp: () => Promise<number | null>,
): (FremdesRecht | RechtSoll)[] => [
  ...NACHWEIS_LEITER_RECHTE.map(inGruppe),
  { recht: 'modulSehen', kategorie: null },
  {
    modul: NACHWEIS_ANMELDUNGEN_SEHEN.modul,
    schluessel: NACHWEIS_ANMELDUNGEN_SEHEN.recht,
    text: NACHWEIS_ANMELDUNGEN_SEHEN.name,
    dataId: null,
    auswahl: { lesen: anmeldungTyp, fehlt: 'Den Gruppentyp „Anmeldung“ gibt es noch nicht.' },
  },
];

export const RECHTE_TEILNEHMER: readonly FremdesRecht[] = NACHWEIS_TEILNEHMER_RECHTE.map(inGruppe);

const an = (kuerzel: string, ...rechte: RechtSoll['recht'][]): RechtSoll[] =>
  rechte.map((recht) => ({ recht, kategorie: kuerzel }));

const STAND = NACHWEIS_STAND_KATEGORIE.kuerzel;
/** Alle, die mit den Anmeldungen arbeiten. */
export const RECHTE_STAND_LESEN = an(STAND, 'kategorieSehen', 'datenSehen');
/** Die Vertrauenspersonen. Löschen braucht niemand. */
export const RECHTE_STAND_SCHREIBEN = [
  ...RECHTE_STAND_LESEN,
  ...an(STAND, 'datenAnlegen', 'datenAendern'),
];
/** Die Vertrauenspersonen einer Art an deren eigener Ablage. */
export const rechteAngaben = (kuerzel: string): RechtSoll[] =>
  an(kuerzel, 'kategorieSehen', 'datenSehen', 'datenAnlegen', 'datenAendern', 'datenLoeschen');

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

const angabenVon = (a: NachweisArtLage) => nachweisAngabenKategorie(a.gruppe, a.name);

/** Die Ablagen, die zu dieser Lage gehören – für die Namen in Vorschau und Prüfliste. */
export const nachweisAblagen = (l: NachweisLage): KategorieAngabe[] =>
  l.art === 'da' ? [NACHWEIS_STAND_KATEGORIE, ...l.arten.map(angabenVon)] : [];

const ablage = (k: KategorieAngabe): Punkt => ({
  art: 'ablage',
  id: `${PRAEFIX}ablage:${k.kuerzel}`,
  titel: `Ablage „${k.name}“`,
  kategorie: k,
  unklarVonHand: true,
});

const unlesbar: EigenerPunkt = {
  art: 'eigen',
  id: `${PRAEFIX}lage`,
  titel: 'Nachweise',
  zeilen: ['Ließen sich in ChurchTools nicht lesen. Bitte später noch einmal prüfen.'],
  unklarVonHand: true,
  stimmt: () => Promise.reject(new GruppenartFehler('unlesbar', 'Die Nachweise', 'Die Nachweise')),
  tun: () => Promise.resolve(),
};

function artPunkt(a: NachweisArtLage): Punkt {
  const titel = `Vertrauenspersonen von „${a.name}“`;
  if (a.rolle === null)
    return {
      art: 'eigen',
      id: `${PRAEFIX}rolle:${a.gruppe}`,
      titel,
      zeilen: [
        `In der Gruppe „Nachweis: ${a.name}“ ist die Rolle der Vertrauenspersonen nicht eindeutig. Bitte sieh dir die Rollen der Gruppe in ChurchTools an`,
      ],
      vonHand: true,
      offenText: 'Rolle nicht eindeutig, das klärst du in ChurchTools',
      stimmt: () => Promise.resolve(false),
      tun: () => Promise.resolve(),
    };
  return {
    art: 'rechte',
    id: `${PRAEFIX}art:${a.gruppe}`,
    titel,
    zweck: 'sehen und pflegen die Angaben zu diesem Nachweis',
    ziel: { art: 'group_role', id: a.rolle },
    gruppe: a.gruppe,
    rechte: rechteAngaben(angabenVon(a).kuerzel),
    unklarVonHand: true,
  };
}

/**
 * Alle Punkte der Nachweise. `mitarbeit`: die Punkte der Grundeinrichtung mit den Rechten an Status, Rollen und Personen – sie alle
 * lesen den Nachweis-Stand (für die Ampel in ihren Veranstaltungen).
 */
export function nachweisPunkte(
  l: NachweisLage,
  mitarbeit: readonly RechtePunkt[],
  anmeldungTyp: () => Promise<number | null>,
): Punkt[] {
  if (l.art === 'fehlt') return [];
  if (l.art === 'unklar') return [unlesbar];
  const amTyp = (
    id: string,
    titel: string,
    zweck: string,
    rolle: number,
    rechte: RechtePunkt['rechte'],
  ): Punkt => ({
    art: 'rechte',
    id: `${PRAEFIX}${id}`,
    titel,
    zweck,
    ziel: { art: 'group_type_role', id: rolle },
    rechte,
    unklarVonHand: true,
  });
  return [
    ...nachweisAblagen(l).map(ablage),
    amTyp(
      'vertrauen',
      'Vertrauenspersonen aller Nachweise',
      'sehen und pflegen die Gruppen ihrer Nachweise',
      l.leiter,
      rechteVertrauen(anmeldungTyp),
    ),
    amTyp(
      'stand:schreiben',
      'Vertrauenspersonen: Nachweis-Stand',
      'speichern, wessen Nachweis gültig ist',
      l.leiter,
      RECHTE_STAND_SCHREIBEN,
    ),
    amTyp(
      'teilnehmer',
      'Wer einen Nachweis braucht',
      'findet seinen Antrag unter „Meine Gruppen“',
      l.teilnehmer,
      RECHTE_TEILNEHMER,
    ),
    ...l.arten.map(artPunkt),
    ...mitarbeit
      .filter((p) => !(p.ziel.art === 'group_type_role' && p.ziel.id === l.leiter))
      .map(
        (p): Punkt => ({
          ...p,
          id: `${PRAEFIX}stand:${p.id}`,
          titel: `${p.titel}: Nachweis-Stand`,
          zweck: 'sehen in ihren Veranstaltungen, ob ein Nachweis gültig ist',
          rechte: RECHTE_STAND_LESEN,
          unklarVonHand: true,
        }),
      ),
  ];
}
