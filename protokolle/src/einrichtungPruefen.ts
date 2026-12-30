/**
 * **Alle eingerichteten Gruppen prüfen** (Bauplan ER-7a) – der lesende Teil; das Soll steht in
 * `@shared/protokolle/einrichtungSoll`. **Hier wird nie geschrieben.**
 *
 * - Geprüft wird jede Gruppe, zu der mindestens eine der beiden Ablagen **sichtbar** ist (`versteckte` im Ergebnis
 *   sagt, dass es weitere geben kann).
 * - Eine Gruppe nach der anderen. Ein Fehler bei einer Gruppe macht nur diese „nicht prüfbar“; was für alle gilt
 *   (Rechte-Nummern, Ablagen, Gruppen, Kalender), wirft.
 * - **401** bricht alles ab. Der Kern macht aus jedem Fehler eines Punkts „nicht prüfbar“, nur `Angehalten` reicht er
 *   durch – darum der Umweg über `abgemeldet`.
 * - Warten und Anhalten: `lauf` (`ui/einrichtung/useLauf`).
 */
import { einrichtungPruefen, modulLageLesen, type Befund } from '@shared/ct/einrichtung';
import type { KachelAngabe } from '@shared/ct/einrichtungKacheln';
import { listeHolen, type CtPort } from '@shared/ct/gruppenart';
import { Angehalten, laufPort, OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { kategorieAusListe, wertePfad, type ModulPort, type Wert } from '@shared/ct/modulDaten';
import { gruppenRollenAus, type RolleRoh } from '@shared/ct/rollenRechte';
import { einstellungAus } from '@shared/protokolle/einrichten';
import {
  punkteAus,
  restRechte,
  VORLAGEN_ABLAGE,
  type GruppenLage,
  type PruefGruppe,
} from '@shared/protokolle/einrichtungSoll';
import { gruppenNameAus } from '@shared/protokolle/gruppen';
import { kuerzelLesen, kuerzelMitarbeit, kuerzelProtokolle } from '@shared/protokolle/speicher';
import { ApiError } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import { MODUL_KUERZEL } from './einrichten';

/** Eine Rolle mit „Kein Zugriff“, die noch Rechte an den Ablagen hat (`rechte`) – `null`: ließ sich nicht lesen. */
export interface Hinweis {
  gruppe: number;
  gruppenName: string;
  rolle: number;
  rollenName: string;
  rechte: number | null;
}

export interface Pruefung {
  befunde: Befund[];
  kacheln: KachelAngabe;
  hinweise: Hinweis[];
  /** Es gibt Ablagen, die man nicht sieht – dann kann eine Gruppe in der Liste ganz fehlen. */
  versteckte: boolean;
}

interface GruppeRoh {
  id: number;
  name: string;
  settings?: { isHidden?: boolean };
}

const nurLesen = (): Promise<never> => Promise.reject(new ApiError(405, 'Die Prüfung liest nur.'));

export async function gruppenPruefen(modul: number, lauf: Lauf = OHNE_WARTEN): Promise<Pruefung> {
  let abgemeldet: unknown = null;
  const merken = async <T>(tun: () => Promise<T>): Promise<T> => {
    if (abgemeldet) throw new Angehalten();
    try {
      return await tun();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
      abgemeldet = e;
      throw new Angehalten();
    }
  };
  const ct = laufPort(
    { holen: <T>(pfad: string) => merken(() => ctDaten<T>(pfad)), schicken: nurLesen },
    () => lauf.pruefeHalt(),
  );
  const port: ModulPort = {
    ...modulPort,
    kuerzel: () => modulPort.kuerzel() ?? MODUL_KUERZEL,
    daten: (pfad) => ct.holen(pfad),
    schreibe: nurLesen,
  };
  try {
    return await pruefen(ct, port, modul, lauf, merken);
  } catch (e) {
    throw abgemeldet ?? e;
  }
}

async function pruefen(
  ct: CtPort,
  port: ModulPort,
  modul: number,
  lauf: Lauf,
  merken: <T>(tun: () => Promise<T>) => Promise<T>,
): Promise<Pruefung> {
  const lage = await lauf.lesen(() => modulLageLesen(ct, port, modul));
  const gruppenRoh = await lauf.lesen(() => merken(() => ctAlleSeiten<GruppeRoh>('/groups')));
  const kalender = await lauf.lesen(() =>
    listeHolen<{ id: number; name: string }>(ct, '/calendars', 'Die Kalender'),
  );

  // Die Gruppen kommen aus den Ablagen – auch eine, von der nur „Mitarbeit“ da ist.
  const namen = new Map<number, string | null>();
  for (const k of lage.kategorien) {
    const z = kuerzelLesen(k.shorty);
    if (z) namen.set(z.gruppe, namen.get(z.gruppe) ?? gruppenNameAus(k.name));
  }
  const ids = [...namen]
    .map(([id, ausAblage]) => ({
      id,
      name: gruppenRoh.find((g) => g.id === id)?.name ?? ausAblage ?? `Gruppe ${id}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  const lageVon = async (id: number): Promise<GruppenLage> => {
    const roh = gruppenRoh.find((g) => g.id === id);
    // Ohne sie ist unbekannt, ob die Gruppe versteckt ist.
    if (!roh) return { lesbar: false };
    try {
      return await lauf.lesen(async (): Promise<GruppenLage> => {
        const rollen = await listeHolen<RolleRoh>(ct, `/groups/${id}/roles`, 'Die Rollen');
        const ablage = kategorieAusListe(lage.kategorien, kuerzelProtokolle(id));
        let einstellung: Extract<GruppenLage, { lesbar: true }>['einstellung'];
        if (ablage === null) einstellung = lage.versteckte ? 'unklar' : null;
        else {
          const werte = await listeHolen<Wert>(ct, wertePfad(modul, ablage), 'Die Einstellung');
          einstellung = einstellungAus(werte, id)?.inhalt ?? null;
        }
        return {
          lesbar: true,
          versteckt: roh.settings?.isHidden === true,
          rollen: gruppenRollenAus(rollen),
          einstellung,
        };
      });
    } catch (e) {
      if (e instanceof Angehalten) throw e;
      return { lesbar: false };
    }
  };
  const gruppen: PruefGruppe[] = [];
  for (const g of ids) gruppen.push({ ...g, lage: await lageVon(g.id) });

  const { punkte, kacheln } = punkteAus(gruppen, {
    kalenderName: (id) => kalender.find((k) => k.id === id)?.name ?? null,
  });
  const befunde = await einrichtungPruefen(ct, port, modul, punkte, [], undefined, lauf);

  const hinweise: Hinweis[] = [];
  for (const g of gruppen) {
    if (!g.lage.lesbar || !g.lage.einstellung || g.lage.einstellung === 'unklar') continue;
    for (const { rolle, stufe } of g.lage.einstellung.rollen) {
      const r = g.lage.rollen.find((x) => x.id === rolle);
      if (stufe !== 'keine' || !r) continue;
      const hinweis = { gruppe: g.id, gruppenName: g.name, rolle, rollenName: r.name };
      try {
        const zeilen = await lauf.lesen(() =>
          listeHolen<unknown>(ct, `/permissions/group_role/${rolle}`, 'Die Rechte'),
        );
        const rest = restRechte(
          rolle,
          zeilen,
          {
            protokolle: kategorieAusListe(lage.kategorien, kuerzelProtokolle(g.id)),
            mitarbeit: kategorieAusListe(lage.kategorien, kuerzelMitarbeit(g.id)),
            vorlagen: kategorieAusListe(lage.kategorien, VORLAGEN_ABLAGE.kuerzel),
          },
          lage.nummern,
        );
        if (rest.length) hinweise.push({ ...hinweis, rechte: rest.length });
      } catch (e) {
        if (e instanceof Angehalten) throw e;
        hinweise.push({ ...hinweis, rechte: null });
      }
    }
  }
  return { befunde, kacheln, hinweise, versteckte: lage.versteckte };
}
