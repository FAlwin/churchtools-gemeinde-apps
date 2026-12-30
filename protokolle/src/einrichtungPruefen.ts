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
 * - Warten und Anhalten: `lauf` (`ui/einrichtung/useLauf`). Fortschritt wird in **Gruppen** gemeldet.
 * - Ein Gruppenrecht, das ChurchTools nicht nennen kann, ist kein Urteil je Gruppe: Sein Punkt fällt weg, `unbekannt`
 *   nennt es einmal (ER-7b).
 */
import {
  einrichtungPruefen,
  istFremd,
  modulLageLesen,
  type Befund,
  type ModulLage,
  type Punkt,
} from '@shared/ct/einrichtung';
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
} from '@shared/protokolle/einrichtungSoll';
import { gruppenNameAus } from '@shared/protokolle/gruppen';
import { kuerzelLesen, kuerzelMitarbeit, kuerzelProtokolle } from '@shared/protokolle/speicher';
import { ApiError } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import { MODUL_KUERZEL } from './einrichten';
import { saetzeAus, type GruppenErgebnis, type RolleMitStufe } from './pruefSaetze';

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
  /** Je geprüfte Gruppe die Sätze, nach Namen geordnet. */
  gruppen: GruppenErgebnis[];
  /** Was für alle Gruppen gilt (die Ablage „Vorlagen“). */
  alle: Pick<GruppenErgebnis, 'abweichungen' | 'ungeprueft'>;
  /** Rechte, die ChurchTools nicht nennen kann – niemand hat sie geprüft. */
  unbekannt: string[];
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

/** `nur`: nur diese eine Gruppe (nach „Gruppe einrichten“). */
export async function gruppenPruefen(
  modul: number,
  lauf: Lauf = OHNE_WARTEN,
  nur?: number,
): Promise<Pruefung> {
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
    return await pruefen(ct, port, modul, lauf, merken, nur);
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
  nur: number | undefined,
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
    .filter((g) => nur === undefined || g.id === nur)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  /** Warum eine Gruppe sich nicht lesen ließ. */
  const ungelesen = new Map<number, string>();
  const lageVon = async (id: number): Promise<GruppenLage> => {
    const roh = gruppenRoh.find((g) => g.id === id);
    // Ohne sie ist unbekannt, ob die Gruppe versteckt ist.
    if (!roh) {
      ungelesen.set(id, 'ChurchTools nennt dir diese Gruppe nicht.');
      return { lesbar: false };
    }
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
      ungelesen.set(id, 'ChurchTools hat Rollen oder Einstellung dieser Gruppe nicht geliefert.');
      return { lesbar: false };
    }
  };
  const befunde: Befund[] = [];
  const gruppen: GruppenErgebnis[] = [];
  const alle: Pruefung['alle'] = { abweichungen: [], ungeprueft: [] };
  const unbekannt = new Set<string>();
  const hinweise: Hinweis[] = [];
  // Der Kern zählte Punkte; gezeigt werden Gruppen.
  const still: Lauf = { ...lauf, fortschritt: () => {} };

  for (const [nr, g] of ids.entries()) {
    lauf.fortschritt(nr, ids.length);
    const gruppenLage = await lageVon(g.id);
    const { punkte, kacheln } = punkteAus([{ ...g, lage: gruppenLage }], {
      kalenderName: (id) => kalender.find((k) => k.id === id)?.name ?? null,
    });
    const fehlend = await nichtNennbar(lage, punkte, lauf);
    for (const text of fehlend) unbekannt.add(text);
    const pruefbar = punkte.filter(
      (p) => !(p.art === 'rechte' && p.rechte.every((r) => istFremd(r) && fehlend.has(r.text))),
    );
    const neu = await einrichtungPruefen(ct, port, modul, pruefbar, [], undefined, still);
    // „vorlagen“ gilt für alle und kommt mit jeder Gruppe wieder.
    const eigene = neu.filter((b) => kacheln.zu(b.punkt.id).length > 0);
    const gemeinsam = neu.filter((b) => kacheln.zu(b.punkt.id).length === 0);
    befunde.push(
      ...eigene,
      ...gemeinsam.filter((b) => !befunde.some((x) => x.punkt.id === b.punkt.id)),
    );
    Object.assign(alle, saetzeAus(gemeinsam, kacheln.luecken, new Map(), ''));

    const rollen = new Map<number, RolleMitStufe>();
    if (gruppenLage.lesbar && gruppenLage.einstellung && gruppenLage.einstellung !== 'unklar')
      for (const { rolle, stufe } of gruppenLage.einstellung.rollen) {
        const r = gruppenLage.rollen.find((x) => x.id === rolle);
        if (r) rollen.set(rolle, { name: r.name, stufe });
      }
    gruppen.push({
      ...g,
      ...saetzeAus(eigene, kacheln.luecken, rollen, ungelesen.get(g.id) ?? ''),
    });

    for (const [rolle, { name, stufe }] of rollen) {
      if (stufe !== 'keine') continue;
      const hinweis = { gruppe: g.id, gruppenName: g.name, rolle, rollenName: name };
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
  return {
    befunde,
    gruppen,
    alle,
    unbekannt: [...unbekannt],
    hinweise,
    versteckte: lage.versteckte,
  };
}

/**
 * Die Gruppenrechte dieser Punkte, die ChurchTools nicht nennen kann (nicht in `scope=internal` oder die Liste ist
 * nicht zu lesen). Das trifft jede Gruppe gleich – „nicht prüfbar“ je Gruppe leuchtete dann immer.
 */
async function nichtNennbar(
  lage: ModulLage,
  punkte: readonly Punkt[],
  lauf: Lauf,
): Promise<Set<string>> {
  const fehlend = new Set<string>();
  for (const p of punkte) {
    if (p.art !== 'rechte') continue;
    for (const r of p.rechte) {
      if (!istFremd(r) || !r.gruppenrecht) continue;
      try {
        await lauf.lesen(() => lage.fremdeNummer(r));
      } catch (e) {
        if (e instanceof Angehalten) throw e;
        fehlend.add(r.text);
      }
    }
  }
  return fehlend;
}
