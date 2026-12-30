/**
 * **Gruppe einrichten** (Bauplan Protokolle S2-1) – der schreibende Teil der Verwaltung, nur für Admins. Die
 * Regeln stehen in `@shared/protokolle/einrichten`; hier wird nur bei ChurchTools gelesen und geschrieben.
 * Gemessen: `protokolle-planung/docs/messung-s2-1-2026-10-22.md` (und S0).
 *
 * **Reihenfolge – jeder Schritt nachgelesen:**
 * 1. Rechte-Nummern aus den Definitionen (je Modul verschieden).
 * 2. Kategorien „Protokolle“ und „Mitarbeit“ der Gruppe und die gemeinsamen „Vorlagen“ finden oder anlegen.
 * 3. Rechte ausrichten: setzen, entziehen, eins nachschieben (sonst wirkt ein Entzug weiter), nachlesen.
 * 4. **Erst dann** die Einstellung schreiben – sie ist der Vermerk „eingerichtet“.
 *    Die Kategorie „Vorlagen“ bekommt beim Anlegen die drei Standard-Vorlagen (Alwin, 22.10.2026; `./vorlagen`).
 *
 * Erneut aufrufen ist gefahrlos (Soll gegen Ist) – auch nach einem Abbruch mittendrin. Ein Fehler wird
 * geworfen; es wird nichts gelöscht, was schon da war (vorübergehend ist nicht ungültig). Eine leere oder unlesbare
 * **Rechte-Antwort** ist so ein Fehler – nie „keine Rechte“ (ER-7a).
 */
import {
  kategorieSicherstellen,
  kategorieSuchen,
  kategorienLesen,
  werteLesen,
  wertAendern,
  wertAnlegen,
  type KategorieAngabe,
  type ModulPort,
} from '@shared/ct/modulDaten';
import { rechteAntwortPruefen } from '@shared/ct/rechte';
import { rechteFehler, rechteLesen } from './rechteLesen';
import {
  darfVerwalten,
  gruppenRollenAus,
  entzogenMeldung,
  rechteAusrichten,
  rollenIdsAus,
  rollenLesen,
  type GruppenRolle,
} from '@shared/ct/rollenRechte';
import {
  einstellungAus,
  rechteNummernAus,
  rollenMitTyp,
  sollRechte,
  vergebenNachher,
  vergebenPruefen,
  verwaltetVon,
  type GruppenEinstellung,
  type PunkteVonMitgliedern,
  type Stufe,
} from '@shared/protokolle/einrichten';
import { gruppenAblagen } from '@shared/protokolle/einrichtungSoll';
import { kuerzelLesen, kuerzelProtokolle } from '@shared/protokolle/speicher';
import { ApiError, Entzogen, NichtUebernommen } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';
import { NUR_ADMIN, vorlagenKategorie } from './vorlagen';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';

/** Kürzel des Moduls – danach heißen die Rechte in `/permissions/definitions`. */
export const MODUL_KUERZEL = 'protokolle';

/**
 * Derselbe Anschluss, der bei Rechte-Zeilen (`/permissions/group_role/{rolle}`) eine Antwort verlangt, die eine Liste
 * ist. `[]` heißt „keine Rechte“, alles andere ist ein Aussetzer – sonst setzte das Ausrichten auf einem leeren Ist auf.
 */
const rechtePort: ModulPort = {
  ...modulPort,
  async daten<T>(pfad: string): Promise<T> {
    const roh = await modulPort.daten<T>(pfad);
    if (pfad.startsWith('/permissions/') && !Array.isArray(roh))
      rechteAntwortPruefen(null, rechteFehler);
    return roh;
  },
};

export interface VerwaltungsGruppe {
  id: number;
  name: string;
  versteckt: boolean;
  /** Beide Kategorien der Gruppe gibt es schon. */
  eingerichtet: boolean;
}

export interface Kalender {
  id: number;
  name: string;
}

export interface Verwaltung {
  darf: boolean;
  gruppen: VerwaltungsGruppe[];
  kalender: Kalender[];
}

interface GruppeRoh {
  id: number;
  name: string;
  settings?: { isHidden?: boolean };
}

/**
 * Was die Verwaltung zeigt: **alle** Gruppen der Gemeinde (auch versteckte – Alwin, 22.10.2026) und die
 * Kalender. Wer nicht verwalten darf, bekommt `darf: false` und sonst nichts.
 */
export async function ladeVerwaltung(modul: number): Promise<Verwaltung> {
  if (!darfVerwalten(await rechteLesen('/permissions/global')))
    return { darf: false, gruppen: [], kalender: [] };
  const [gruppen, kalender, kategorien] = await Promise.all([
    ctAlleSeiten<GruppeRoh>('/groups'),
    ctDaten<{ id: number; name: string }[]>('/calendars'),
    kategorienLesen(modulPort, modul),
  ]);
  const beide = new Map<number, Set<string>>();
  for (const k of kategorien) {
    const z = kuerzelLesen(k.shorty);
    if (z) beide.set(z.gruppe, (beide.get(z.gruppe) ?? new Set()).add(z.art));
  }
  return {
    darf: true,
    gruppen: gruppen
      .map((g) => ({
        id: g.id,
        name: g.name,
        versteckt: g.settings?.isHidden === true,
        eingerichtet: beide.get(g.id)?.size === 2,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    kalender: (kalender ?? []).map((k) => ({ id: k.id, name: k.name })),
  };
}

/** Die Rollen der Gruppe und – falls schon eingerichtet – ihre gespeicherte Einstellung. */
export async function ladeGruppe(
  modul: number,
  gruppe: number,
): Promise<{ rollen: GruppenRolle[]; einstellung: GruppenEinstellung | null }> {
  const [rollen, einstellung] = await Promise.all([
    rollenLesen(modulPort, gruppe),
    einstellungLesen(modul, gruppe),
  ]);
  return {
    rollen: gruppenRollenAus(rollen),
    einstellung: einstellung?.inhalt ?? null,
  };
}

async function einstellungLesen(
  modul: number,
  gruppe: number,
): Promise<{ id: number; kategorie: number; inhalt: GruppenEinstellung } | null> {
  const kategorie = await kategorieSuchen(modulPort, modul, kuerzelProtokolle(gruppe));
  if (kategorie === null) return null;
  const da = einstellungAus(await werteLesen(modulPort, modul, kategorie), gruppe);
  return da && { ...da, kategorie };
}

export interface Wahl {
  rollen: { rolle: number; stufe: Stufe }[];
  punkte: PunkteVonMitgliedern;
  kalender: number | null;
}

/**
 * **Vorschlag für eine noch nicht eingerichtete Gruppe**: Leiter-Rollen schreiben, alle anderen lesen und
 * haken eigene To-Dos ab. Der Admin sieht die Tabelle, bevor etwas gesetzt wird.
 */
export function vorschlag(rollen: readonly GruppenRolle[]): Wahl {
  return {
    rollen: rollen.map((r) => ({ rolle: r.id, stufe: r.leitung ? 'leitung' : 'mitglied' })),
    punkte: 'vorschlagen',
    kalender: null,
  };
}

/**
 * **Eine Gruppe einrichten oder ihre Einrichtung ändern.** Liefert die gespeicherte Einstellung; wirft
 * `NichtUebernommen`, wenn das Nachlesen etwas anderes zeigt als verlangt – und ganz zuletzt `Entzogen`, wenn alles steht, aber
 * einzelne Rechte in ChurchTools bewusst entzogen sind.
 */
export async function gruppeEinrichten(
  modul: number,
  gruppe: Pick<VerwaltungsGruppe, 'id' | 'name' | 'versteckt'>,
  wahl: Wahl,
): Promise<GruppenEinstellung> {
  // 1. Rechte-Nummern – fehlt eine, ist das Modul nicht richtig installiert: nichts setzen.
  const definitionen = await ctDaten<{ modules?: unknown }>('/permissions/definitions');
  const module = definitionen?.modules;
  // Ohne ein einziges Modul ist es ein Aussetzer und nicht „die Erweiterung fehlt“.
  rechteAntwortPruefen(
    Array.isArray(module) && module.length ? { definitionen: {} } : null,
    rechteFehler,
  );
  const nummern = rechteNummernAus(definitionen, MODUL_KUERZEL);
  if (!nummern)
    throw new ApiError(
      404,
      'Die Rechte der Erweiterung „Protokolle“ fehlen in ChurchTools – ist sie mit dem Kürzel „protokolle“ installiert?',
    );

  // 2. Kategorien (finden oder anlegen, danach nachgesehen – `kategorieSicherstellen`).
  const ablagen = gruppenAblagen(gruppe);
  const kategorie = (angabe: KategorieAngabe): Promise<number> =>
    kategorieSicherstellen(modulPort, modul, angabe, NUR_ADMIN);
  const kategorien = {
    protokolle: await kategorie(ablagen.protokolle),
    mitarbeit: await kategorie(ablagen.mitarbeit),
    // „Vorlagen“: beim ersten Mal mit den drei Standard-Vorlagen (eine Stelle, `./vorlagen`).
    vorlagen: await vorlagenKategorie(modul),
  };

  // 3. Rechte: Soll gegen Ist, dann nachlesen.
  const einrichtung = {
    rollen: wahl.rollen,
    kategorien,
    kalender: wahl.kalender,
    versteckt: gruppe.versteckt,
  };
  // Zusatzrechte, die die Verwaltung früher selbst gesetzt hat (Kalender, 10119, Gruppentreffen) – nur die darf sie entziehen.
  // Ihre Rollen werden mitgelesen, auch wenn eine davon heute nicht mehr in der Wahl steht. Die Liste steht in einer
  // Kategorie, die die Leitung beschreiben darf – darum erst geprüft (`vergebenPruefen`, Security-Review 16.11.2026):
  // nur Zusatzrechte an Rollen dieser Gruppe (frisch aus ChurchTools), Kalenderrechte nur am alten oder neuen Kalender.
  const [alt, rollenRoh] = await Promise.all([
    einstellungLesen(modul, gruppe.id),
    rollenLesen(modulPort, gruppe.id),
  ]);
  const rollenDerGruppe = rollenIdsAus(rollenRoh);
  const vergeben = vergebenPruefen(
    alt?.inhalt.vergeben ?? [],
    rollenDerGruppe,
    [alt?.inhalt.kalender ?? null, wahl.kalender],
    nummern,
  );
  const rollenIds = [
    ...new Set([...wahl.rollen.map((r) => r.rolle), ...vergeben.map((r) => r.rolle)]),
  ];
  const soll = sollRechte(einrichtung, nummern);
  // Ist lesen → setzen → entziehen → nachschieben → nachlesen: der gemeinsame Ablauf (`@shared/ct/rollenRechte`).
  const ausgerichtet = await rechteAusrichten(rechtePort, {
    rollen: rollenIds,
    soll,
    verwaltet: verwaltetVon(einrichtung, nummern, vergeben),
    modulSehen: nummern.modulSehen,
    verweigert: NUR_ADMIN,
  });
  const plan = ausgerichtet.plan;
  if (ausgerichtet.fehlt.length || ausgerichtet.nochDa.length)
    throw new NichtUebernommen('die Rechte der Rollen');

  // 4. Die Einstellung – erst jetzt, sie ist der Vermerk „eingerichtet“. Scheitert sie, bleiben die gerade
  // gesetzten Zusatzrechte ungemerkt (und werden später nicht entzogen) – lieber das als ein falsches „eingerichtet“.
  const einstellung: GruppenEinstellung = {
    art: 'einstellung',
    fassung: 1,
    gruppe: gruppe.id,
    // Mit der Rolle an der Mitgliedschaft (`typ`) – daran erkennt die Oberfläche später die eigene Stufe (W16).
    rollen: rollenMitTyp(wahl.rollen, rollenRoh),
    punkte: wahl.punkte,
    kalender: wahl.kalender,
    vergeben: vergebenNachher(soll, plan.setzen, vergeben, nummern),
  };
  const text = JSON.stringify(einstellung);
  if (alt) await wertAendern(modulPort, modul, alt.kategorie, alt.id, text, NUR_ADMIN);
  else await wertAnlegen(modulPort, modul, kategorien.protokolle, text, NUR_ADMIN);
  const gespeichert = await einstellungLesen(modul, gruppe.id);
  if (JSON.stringify(gespeichert?.inhalt) !== text)
    throw new NichtUebernommen('die Einstellung der Gruppe');

  // In ChurchTools Entzogenes ist ein Dauerzustand, kein Abbruch: Eingerichtet ist die Gruppe, gesagt wird es zuletzt.
  if (ausgerichtet.entzogen.length)
    throw new Entzogen(entzogenMeldung(ausgerichtet.entzogen, gruppenRollenAus(rollenRoh)));
  return einstellung;
}
