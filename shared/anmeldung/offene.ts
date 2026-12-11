/**
 * **Die Seite „Anmelden“: was sie aus ChurchTools liest** (Paket L, L1, Messung `messung-l1-2026-12-11.md`). Ohne
 * Oberfläche und ohne Netz – geholt wird in `anmelden/src/laden.ts`.
 *
 * Eine angemeldete Person ohne Sonderrechte sieht über die Schnittstelle die Gruppen, die offen für Mitglieder sind
 * (`GET /groups?is_open_for_members=true`), und zu jeder `GET /publicgroups/{id}`. Dort steht im Login zusätzlich
 * **`signUpPersons`**: wen sie anmelden darf (sie selbst, Ehepartner, Kinder unter 16, Personen mit derselben
 * Mail-Adresse – das entscheidet ChurchTools) samt Stand je Person.
 *
 * **Ob eine Gruppe zu unserer Erweiterung gehört, entscheidet `veranstaltungAus`** (`oeffentlich.ts`) – dieselbe Regel
 * wie im öffentlichen Formular: Die Beschreibung trägt unsere Einstellungen. Hier wird sie nicht nachgebaut.
 */
import { terminZeile } from './termin';
import {
  veranstaltungAus,
  type OeffentlicheGruppeRoh,
  type OeffentlicheVeranstaltung,
} from './oeffentlich';

/** Was ChurchTools in `signUpPersons` je Person nennt (gemessen: `IN_GROUP`, `REQUESTED`, `NOT_CLICKED`). */
export type PersonStand = 'IN_GROUP' | 'REQUESTED' | 'NOT_CLICKED';

/** `/publicgroups/{id}` im Login – `OeffentlicheGruppeRoh` plus die Personen, die angemeldet werden dürfen. */
export interface AnmeldeGruppeRoh extends OeffentlicheGruppeRoh {
  signUpPersons?: unknown;
}

/** Eine Person, die der angemeldete Nutzer anmelden darf. */
export interface AnmeldePerson {
  id: number;
  /** „Ada Muster“ (ChurchTools: `person.title`). */
  name: string;
  vorname: string;
  /** Der Stand bei DIESER Veranstaltung; unbekannte Werte gelten als `NOT_CLICKED` (nichts anzeigen). */
  stand: PersonStand;
}

/**
 * **`signUpPersons` lesen.** Zeilen ohne lesbare Nummer oder Namen fallen weg; sie ändern nichts an der Anzeige der
 * übrigen. Der Vorname kommt aus `domainAttributes.firstName`, sonst ist es das erste Wort des Titels.
 */
export function personenAus(roh: unknown): AnmeldePerson[] {
  if (!Array.isArray(roh)) return [];
  const aus: AnmeldePerson[] = [];
  for (const z of roh as unknown[]) {
    const eintrag = z as {
      person?: {
        title?: unknown;
        domainIdentifier?: unknown;
        domainAttributes?: { firstName?: unknown } | null;
      } | null;
      status?: unknown;
    } | null;
    const p = eintrag?.person;
    const id = Number(p?.domainIdentifier);
    const name = typeof p?.title === 'string' ? p.title.trim() : '';
    if (!Number.isInteger(id) || id <= 0 || !name) continue;
    const vorname =
      typeof p?.domainAttributes?.firstName === 'string' && p.domainAttributes.firstName.trim()
        ? p.domainAttributes.firstName.trim()
        : name.split(/\s+/)[0];
    const stand =
      eintrag?.status === 'IN_GROUP' || eintrag?.status === 'REQUESTED'
        ? eintrag.status
        : 'NOT_CLICKED';
    aus.push({ id, name, vorname, stand });
  }
  return aus;
}

/** Eine offene Veranstaltung der Erweiterung „Anmeldungen“, wie die Seite „Anmelden“ sie zeigt. */
export interface OffeneVeranstaltung {
  /** Die ChurchTools-Gruppe. */
  id: number;
  name: string;
  /** „Sa, 21.11.2026 · Gemeindehaus“ bzw. „Termin folgt“ – dieselbe Zeile wie im Formular (`terminZeile`). */
  wann: string;
  /** Beginn als `JJJJ-MM-TT` – danach wird sortiert; `null` ohne Termin. */
  tag: string | null;
  /** Die Personen, die der Nutzer anmelden darf, mit ihrem Stand bei dieser Veranstaltung. */
  personen: AnmeldePerson[];
  veranstaltung: OeffentlicheVeranstaltung;
}

/**
 * **Die Veranstaltung aus einer `/publicgroups/{id}`-Antwort** – `null`, wenn die Gruppe nicht zu unserer Erweiterung
 * gehört (die Beschreibung trägt keine Einstellungen von uns). Das ist der Filter der Seite.
 */
export function offeneVeranstaltungAus(
  id: number,
  gruppe: AnmeldeGruppeRoh | null | undefined,
): OffeneVeranstaltung | null {
  const v = veranstaltungAus(gruppe ?? {});
  if (!v) return null;
  const termin = v.einstellungen.termin;
  return {
    id,
    name: v.name || 'Veranstaltung',
    wann: terminZeile(v.einstellungen),
    tag: termin ? termin.beginn.slice(0, 10) : null,
    personen: personenAus(gruppe?.signUpPersons),
    veranstaltung: v,
  };
}

/** Nach Beginn, Veranstaltungen ohne Termin ans Ende; bei gleichem Tag nach Name. */
export function nachBeginn(liste: readonly OffeneVeranstaltung[]): OffeneVeranstaltung[] {
  return [...liste].sort((a, b) => {
    if (a.tag !== b.tag) {
      if (a.tag === null) return 1;
      if (b.tag === null) return -1;
      return a.tag < b.tag ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'de');
  });
}

/**
 * **„Für wen?“**: die Personen der ERSTEN Veranstaltung, die welche nennt. ChurchTools rechnet `signUpPersons` je
 * Gruppe aus denselben Beziehungen – die Liste ist bei jeder Veranstaltung dieselbe, nur der Stand unterscheidet sich.
 */
export function chipsAus(liste: readonly OffeneVeranstaltung[]): AnmeldePerson[] {
  return liste.find((v) => v.personen.length > 0)?.personen ?? [];
}

export interface StandEtikett {
  text: string;
  ton: 'gruen' | 'blau';
}

/**
 * **Die Etiketten einer Zeile** aus dem Stand der Personen: `IN_GROUP` → „angemeldet“, `REQUESTED` → „angefragt“
 * (mehr kennt ChurchTools hier nicht – kein eigenes „Warteliste“, E110). `NOT_CLICKED` bekommt keins. Gibt es mehrere
 * Personen, steht der Vorname davor („Ben: angemeldet“), damit klar ist, wer gemeint ist.
 */
export function etikettenAus(personen: readonly AnmeldePerson[]): StandEtikett[] {
  const mehrere = personen.length > 1;
  const aus: StandEtikett[] = [];
  for (const p of personen) {
    const wort =
      p.stand === 'IN_GROUP' ? 'angemeldet' : p.stand === 'REQUESTED' ? 'angefragt' : null;
    if (!wort) continue;
    aus.push({
      text: mehrere ? `${p.vorname}: ${wort}` : wort,
      ton: p.stand === 'IN_GROUP' ? 'gruen' : 'blau',
    });
  }
  return aus;
}
