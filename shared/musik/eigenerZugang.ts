/**
 * **Die Rechte der Person, die die Musik-App verwaltet** (ER-5a, Entscheidung Alwin 28.12.2026: „Nur wer einrichtet“) – jede
 * Admin-Person gibt sie sich selbst, nach der Vorschau.
 *
 * Anders als bei Status und Rollen zählt, was bei der Person **wirkt** (`/permissions/global`): Wer die Rechte über einen
 * Status oder eine Gruppe hat, dem fehlt nichts.
 *
 * Fehlt das Recht, die Ablage zu sehen, nennt ChurchTools sie nicht in der Liste, wohl aber bei den Rechten zur Auswahl –
 * mit Nummer und Name. Nur wenn der Name genau einmal vorkommt, gilt sie als gefunden; sonst wird nichts geraten.
 */
import { ctId } from '../ct/ctId';
import { rechtText, type EigenerPunkt, type JedesRecht } from '../ct/einrichtung';
import {
  fehlendeRechte,
  GruppenartFehler,
  listeHolen,
  modulRechtVerlangen,
  rechteErgaenzenAn,
  type CtPort,
  type RechtRoh,
  type RechtZiel,
  type SollRecht,
} from '../ct/gruppenart';
import {
  kategorieAusListe,
  kategorienLesen,
  type KategorieAngabe,
  type ModulPort,
} from '../ct/modulDaten';
import { DATEN_RECHT_SCHLUESSEL, datenRechteNummernAus } from '../ct/rollenRechte';
import { ABLAGEN, rechteVerwaltung } from './einrichtungSoll';

const TITEL = 'Du selbst';

/** Die Nummer einer Ablage, die man nicht sehen darf – aus der Auswahl, die ChurchTools beim Vergeben der Rechte zeigt. */
function verborgeneAblage(
  definitionen: unknown,
  kategorieSehen: number,
  k: KategorieAngabe,
): number | null {
  const module = (definitionen as { modules?: { permissions?: unknown }[] } | null)?.modules ?? [];
  const rechte = module.flatMap((m) =>
    Array.isArray(m?.permissions)
      ? (m.permissions as { authId?: unknown; selections?: unknown }[])
      : [],
  );
  const auswahl = rechte.find((r) => ctId(r?.authId) === kategorieSehen)?.selections;
  const ids = (Array.isArray(auswahl) ? (auswahl as { dataId?: unknown; name?: unknown }[]) : [])
    .filter((s) => s?.name === k.name)
    .map((s) => ctId(s.dataId))
    .filter((id): id is number => id !== null && id >= 0);
  return ids.length === 1 ? ids[0] : null;
}

/** Wirkt das Recht bei der angemeldeten Person? ChurchTools nennt je Recht `true` oder die Nummern der Ablagen. */
function wirkt(eigene: Record<string, unknown>, schluessel: string, dataId: number | null) {
  const wert = eigene[schluessel];
  if (dataId === null) return wert === true;
  return Array.isArray(wert) && wert.some((x) => x === dataId || x === -1);
}

type Offen = SollRecht & { quelle: JedesRecht };

export interface Zugang {
  /** Gibt es die Ablage der Einstellungen – ob man sie sieht oder nicht? */
  einstellungenDa: boolean;
  /** Fehlt an einer vorhandenen Ablage etwas? Dann geht das Verwalten nicht richtig. */
  luecke: boolean;
  /** Was fehlt und sich jetzt setzen lässt. */
  offen: Offen[];
  /** Rechte an Ablagen, die es noch nicht gibt. */
  ohneAblage: boolean;
}

/** Frisch gelesen; wirft bei jedem Lesefehler. */
export async function zugangLesen(
  ct: Pick<CtPort, 'holen'>,
  p: ModulPort,
  modul: number,
  person: number,
): Promise<Zugang> {
  const kuerzel = p.kuerzel() ?? '';
  const [definitionen, global, kategorien] = await Promise.all([
    ct.holen<unknown>('/permissions/definitions'),
    ct.holen<Record<string, Record<string, unknown>> | null>('/permissions/global'),
    kategorienLesen(p, modul),
  ]);
  const nummern = datenRechteNummernAus(definitionen, kuerzel);
  if (!nummern || !global || typeof global !== 'object')
    throw new GruppenartFehler('unlesbar', 'Deine Rechte ließen sich nicht lesen.', TITEL);
  const ablagen = new Map(
    ABLAGEN.map((k) => [
      k.kuerzel,
      kategorieAusListe(kategorien, k.kuerzel) ??
        verborgeneAblage(definitionen, nummern.kategorieSehen, k),
    ]),
  );
  const eigene = global[kuerzel] ?? {};
  let ohneAblage = false;
  const fehlt: Offen[] = [];
  for (const r of rechteVerwaltung(kuerzel)) {
    const name = rechtText(r, ABLAGEN);
    if ('modul' in r) {
      if (!wirkt(eigene, r.schluessel, null))
        fehlt.push({
          ...modulRechtVerlangen(definitionen, r.modul, r.schluessel, name),
          quelle: r,
        });
      continue;
    }
    const dataId = r.kategorie === null ? null : (ablagen.get(r.kategorie) ?? null);
    if (r.kategorie !== null && dataId === null) ohneAblage = true;
    else if (!wirkt(eigene, DATEN_RECHT_SCHLUESSEL[r.recht], dataId))
      fehlt.push({ authId: nummern[r.recht], dataId, name, quelle: r });
  }
  // Steht es schon an der Person, wirkt aber noch nicht, ist nichts mehr zu setzen.
  const offen = fehlt.length
    ? fehlendeRechte(await listeHolen<RechtRoh>(ct, `/permissions/person/${person}`, TITEL), fehlt)
    : [];
  return {
    einstellungenDa: ablagen.get(ABLAGEN[0].kuerzel) !== null,
    luecke: offen.some((r) => r.dataId !== null),
    offen,
    ohneAblage,
  };
}

/** Der Punkt „Du selbst“. Setzt nur, was fehlt, und nur an der eigenen Person. */
export function zugangsPunkt(
  ct: CtPort,
  p: ModulPort,
  modul: number,
  person: number,
  /** Nur Rechte an Ablagen, die es gibt („Rechte geben“) – sonst gehört dazu, dass beide Ablagen da sind. */
  nurVorhandene = false,
): EigenerPunkt {
  const ziel: RechtZiel = { art: 'person', id: person };
  const lesen = () => zugangLesen(ct, p, modul, person);
  return {
    art: 'eigen',
    id: `verwaltung:person:${person}`,
    titel: TITEL,
    zweck: 'darfst die App verwalten',
    zeilen: rechteVerwaltung(p.kuerzel() ?? '').map((r) => rechtText(r, ABLAGEN)),
    async stimmt() {
      const z = await lesen();
      return z.offen.length === 0 && (nurVorhandene || !z.ohneAblage);
    },
    async tun() {
      const { offen } = await lesen();
      if (offen.length > 0) await rechteErgaenzenAn(ct, ziel, offen, '(Du selbst)');
    },
  };
}
