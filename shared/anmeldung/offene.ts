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
import { istLeitung } from './formular';
import { letzterTagVon, terminZeile } from './termin';
import { fuerWenAus, veranstaltungPasst, type FuerWenRegel } from './fuerWen';
import {
  veranstaltungAus,
  type OeffentlicheGruppeRoh,
  type OeffentlicheVeranstaltung,
} from './oeffentlich';

/**
 * Was ChurchTools in `signUpPersons` je Person nennt (gemessen: `IN_GROUP`, `REQUESTED`, `NOT_CLICKED`) – dazu `LEITUNG`:
 * von uns gesetzt (nie von ChurchTools), wenn die Person in der Leitung der Veranstaltung steht (R2-1, `istLeitung`).
 * ChurchTools zählt sie als `IN_GROUP`; angemeldet hat sie sich aber nicht. Nur `offeneVeranstaltungAus` setzt es.
 */
export type PersonStand = 'IN_GROUP' | 'REQUESTED' | 'NOT_CLICKED' | 'LEITUNG';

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
  /** Der Rest des Namens nach dem Vornamen (ChurchTools `lastName`, sonst aus dem Titel) – das Formular braucht beide. */
  nachname: string;
  /** Der Stand bei DIESER Veranstaltung; unbekannte Werte gelten als `NOT_CLICKED` (nichts anzeigen). */
  stand: PersonStand;
  /** Geburtstag (`JJJJ-MM-TT`), wenn ChurchTools ihn in `formData` nennt (L2b) – sonst fehlt er. */
  geburtstag?: string;
  /** Geschlecht (CT `sexId`: 1 männlich, 2 weiblich), wenn ChurchTools es in `formData` nennt (L3) – sonst fehlt es. */
  sexId?: number;
}

/** Ein Datum als `JJJJ-MM-TT` – alles andere (leer, andere Form) ergibt `null`. */
export function tagAus(roh: unknown): string | null {
  const m = typeof roh === 'string' ? /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(roh.trim()) : null;
  return m ? m[1] : null;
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
        domainAttributes?: { firstName?: unknown; lastName?: unknown } | null;
      } | null;
      status?: unknown;
      formData?: { birthday?: unknown; sexId?: unknown } | null;
    } | null;
    const p = eintrag?.person;
    const id = Number(p?.domainIdentifier);
    const name = typeof p?.title === 'string' ? p.title.trim() : '';
    if (!Number.isInteger(id) || id <= 0 || !name) continue;
    const vorname =
      typeof p?.domainAttributes?.firstName === 'string' && p.domainAttributes.firstName.trim()
        ? p.domainAttributes.firstName.trim()
        : name.split(/\s+/)[0];
    const lastName = p?.domainAttributes?.lastName;
    const nachname =
      typeof lastName === 'string' && lastName.trim()
        ? lastName.trim()
        : name.startsWith(vorname)
          ? name.slice(vorname.length).trim()
          : name.split(/\s+/).slice(1).join(' ');
    const stand =
      eintrag?.status === 'IN_GROUP' || eintrag?.status === 'REQUESTED'
        ? eintrag.status
        : 'NOT_CLICKED';
    const geburtstag = tagAus(eintrag?.formData?.birthday);
    const sex = Number(eintrag?.formData?.sexId);
    aus.push({
      id,
      name,
      vorname,
      nachname,
      stand,
      ...(geburtstag ? { geburtstag } : {}),
      ...(sex === 1 || sex === 2 ? { sexId: sex } : {}),
    });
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
  /** Der letzte Tag als `JJJJ-MM-TT` (Ende, ohne Ende der Beginn) – danach ist die Veranstaltung vorbei; `null` ohne Termin. */
  letzterTag: string | null;
  /** Die Personen, die der Nutzer anmelden darf, mit ihrem Stand bei dieser Veranstaltung. */
  personen: AnmeldePerson[];
  /** Für wen die Veranstaltung ist (Zielgruppe + Altersgruppen aus ChurchTools, L3); ohne Angabe für alle. */
  fuerWen: FuerWenRegel;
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
    letzterTag: termin ? letzterTagVon(termin) : null,
    personen: personenAus(gruppe?.signUpPersons).map((p) =>
      p.stand === 'IN_GROUP' && istLeitung(v.einstellungen, p.id) ? { ...p, stand: 'LEITUNG' } : p,
    ),
    fuerWen: fuerWenAus(gruppe?.information),
    veranstaltung: v,
  };
}

/**
 * **Vergangenes ausblenden** (E111, Abnahme L1): ChurchTools führt Gruppen als „offen“, auch wenn der Termin vorbei ist.
 * Eine Veranstaltung bleibt, solange ihr letzter Tag (`letzterTag`: Ende, ohne Ende der Beginn) nicht vor `heute` liegt –
 * am Tag selbst steht sie noch da. Ohne Termin bleibt sie immer. `heute` als `JJJJ-MM-TT` in der Uhr der Gemeinde
 * (`heuteImKalender`), damit der Tag stimmt und der Test ihn vorgeben kann.
 */
export function ohneVergangene(
  liste: readonly OffeneVeranstaltung[],
  heute: string,
): OffeneVeranstaltung[] {
  return liste.filter((v) => v.letzterTag === null || v.letzterTag >= heute);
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
 * **Das Wort zum Stand einer Person**: `IN_GROUP` → „angemeldet“, `REQUESTED` → „angefragt“ (mehr kennt ChurchTools hier
 * nicht – kein eigenes „Warteliste“, E110), `LEITUNG` → „Leitung“ (R2-1), `NOT_CLICKED` nichts. Die EINE Stelle für die Liste und das Fenster.
 */
export function standWort(stand: PersonStand): StandEtikett | null {
  if (stand === 'IN_GROUP') return { text: 'angemeldet', ton: 'gruen' };
  if (stand === 'REQUESTED') return { text: 'angefragt', ton: 'blau' };
  if (stand === 'LEITUNG') return { text: 'Leitung', ton: 'blau' };
  return null;
}

/**
 * **Die Etiketten einer Zeile** aus dem Stand der Personen. Gibt es mehrere Personen, steht der Vorname davor
 * („Ben: angemeldet“), damit klar ist, wer gemeint ist.
 */
export function etikettenAus(personen: readonly AnmeldePerson[]): StandEtikett[] {
  const mehrere = personen.length > 1;
  const aus: StandEtikett[] = [];
  for (const p of personen) {
    const w = standWort(p.stand);
    if (w) aus.push({ ...w, text: mehrere ? `${p.vorname}: ${w.text}` : w.text });
  }
  return aus;
}

/**
 * **Hat „Anmelden“ hier etwas zu tun?** Ja, solange jemand noch nicht dabei ist (`NOT_CLICKED`). Sind alle schon
 * angemeldet oder angefragt – oder nennt ChurchTools gar keine Personen –, zeigt die Zeile nur ihre Etiketten.
 */
export function kannAnmelden(v: Pick<OffeneVeranstaltung, 'personen'>): boolean {
  return v.personen.some((p) => p.stand === 'NOT_CLICKED');
}

/**
 * **Passt die Veranstaltung zu den Personen, die man anmelden darf?** (L3, E104) – `passt` und das Etikett „passt für …“
 * kommen aus `veranstaltungPasst`; die Personen tragen Geschlecht und Geburtstag, soweit ChurchTools sie nennt.
 */
export function passtStand(v: OffeneVeranstaltung) {
  return veranstaltungPasst(v.fuerWen, v.tag, v.personen);
}

/**
 * **Sortieren, nicht sperren** (E105): Passendes oben (die Reihenfolge der Liste bleibt, also nach Beginn), der Rest
 * kommt in `weitere` („Weitere offene Veranstaltungen“). Wo schon alle angemeldet sind, gibt es nichts zu beurteilen –
 * sie bleiben oben wie bisher.
 */
export function nachPassen(liste: readonly OffeneVeranstaltung[]): {
  passend: OffeneVeranstaltung[];
  weitere: OffeneVeranstaltung[];
} {
  const passend: OffeneVeranstaltung[] = [];
  const weitere: OffeneVeranstaltung[] = [];
  for (const v of liste) (passtStand(v).passt ? passend : weitere).push(v);
  return { passend, weitere };
}
