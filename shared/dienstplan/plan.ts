/**
 * **Die Planen-Matrix des Dienstplaners** (Bauplan E3-4, Entwurf v17): Termine als Spalten, Dienstgruppen
 * und ihre Dienste als Zeilen, in jeder Zelle die Plätze. Nur lesen – Einteilen kommt mit E4.
 *
 * Aus derselben `/events`-Antwort wie die Termine-Liste (`termine.ts`), mit denselben Regeln: frei = ohne
 * Namen (`istFrei`), „Namen verbergen“ (`personId: -2`) zeigt nie einen Namen, zugesagt = `isAccepted`.
 * Welche Dienste überhaupt kommen, entscheidet ChurchTools (gemessen 08.10.2026: `eventServices` enthält
 * nur Dienste der Gruppen, die man sehen darf). **Aber** aus anderen Gruppen kommen die eigenen Einträge
 * mit (gemessen 13.10.2026) – solche Dienste lässt die Matrix weg (`ganzSichtbar`, Regel in
 * `siehtDienstGanz`), sonst stünden die übrigen Plätze als „nicht vorgesehen“ da.
 */
import type { Dienst } from '../ct/dienste';
import type { Dienstgruppe } from '../ct/dienstgruppen';
import { ablaufTerminVon, type AblaufTermin } from '../ct/ablaufRecht';
import { darfLiveLeiten, darfLiveSteuern, eigeneDienstgruppen } from '../ct/liveAgenda';
import { terminKalenderAus, type TerminKalender } from '../ct/kalenderFilter';
import { infosAus } from '../ct/terminInfos';
import { dateienAus, type TerminDatei } from '../ct/terminDateien';
import { ortszeitAus } from '../ct/zeit';
import { belegungAus, type Belegung } from './einteilen';
import { zaehleFrei, type EntwurfSuche } from './platzNachEntwurf';
import {
  istFrei,
  istTerminAdmin,
  terminEnde,
  VERBORGENE_PERSON,
  type RohPlatz,
  type RohTermin,
} from './termine';

export type PlatzArt = 'frei' | 'zugesagt' | 'angefragt';

export interface PlanPlatz {
  art: PlatzArt;
  /**
   * Wie ChurchTools den Platz belegt hat – mit derselben Regel wie der Schreibkern (`belegungAus`). Daran
   * prüft die Matrix, ob ein Entwurf veraltet ist (E4-3-3).
   */
  belegung: Belegung;
  /** Der Name zum Anzeigen; `null` bei freien und verborgenen Plätzen. */
  name: string | null;
  /** Eingetragen ohne Person (nur ein Name) – in ChurchTools ein Gast. */
  gast: boolean;
  /** „Namen verbergen“: besetzt, aber für einen selbst nicht sichtbar. */
  verborgen: boolean;
  /** Der eigene Platz. */
  ich: boolean;
  /** Die Person – `null` bei freien, verborgenen und Gast-Plätzen („Auswertung“ zählt danach). */
  personId: number | null;
  /** `index` des Platzes in ChurchTools (`null` bei nur einem Platz) – damit findet der Schreibkern ihn. */
  index: number | null;
}

export interface PlanSpalte {
  id: number;
  name: string;
  tag: string;
  uhrzeit: string;
  abgesagt: boolean;
  /** Admin dieses Termins – plant dann jeden Dienst darin. */
  admin: boolean;
  /** Beginn wie von ChurchTools (`startDate`, ISO) – „Ablauf anlegen“ in der Matrix braucht ihn (E6-6a). */
  beginn: string;
  /** Ende wie `TerminZeile.ende` (`terminEnde`) – für Abwesenheiten (`decktTermin`) in der Ansicht „Personen“. */
  ende: string;
  /** Kalender und Admins für die Bearbeiten-Regel des Ablaufs (`ablaufBearbeitbar`, E6-6a). */
  ablaufTermin: AblaufTermin;
  /** Bin ich an diesem Termin zum Steuern der Live-Agenda eingeteilt (`darfLiveSteuern`, E6b-2 L3)? */
  liveSteuern: boolean;
  /**
   * Darf ich ihn als Leitung steuern – Verantwortliche des Termins oder wer einen steuernden Dienst an ihm planen darf
   * (`darfLiveLeiten`, 21.12.2026)? Ob das gilt, sagt die Einstellung (`darfLiveSteuernMit`).
   */
  liveLeitung: boolean;
  /** Die Dienstgruppen, in denen ich an diesem Termin eingeteilt bin (`eigeneDienstgruppen`) – Infos in „Live“ (A16). */
  eigeneGruppen: number[];
  /** „Weitere Infos“ am Termin (`infosAus`), leer ohne. */
  infos: string;
  /** Die Dateien am Termin (`dateienAus`, T2a) – ohne Größe, die steht erst im Dateien-Fenster. */
  dateien: TerminDatei[];
  /** Der Kalender des Termins – für den Filter „Kalender“ (Wunsch 6), `null` ohne Angabe. */
  kalender: TerminKalender | null;
  /**
   * Der Kalendereintrag des Termins (`appointmentId`, T3a) – `null`/fehlt ohne: dann lassen sich Titel, Zeit und Kalender
   * nicht ändern. Geschrieben wird immer über den Eintrag; gelesen wird beim Speichern frisch (`terminAendern`).
   */
  eintrag?: number | null;
}

export interface PlanZeile {
  dienst: Dienst;
  /** Darf man diesen Dienst planen (ohne Termin-Admin)? Dann lassen sich freie Plätze antippen (E4-2). */
  planbar: boolean;
  /** Je Spalte die Plätze; `null` = der Dienst ist an diesem Termin nicht vorgesehen. */
  zellen: (PlanPlatz[] | null)[];
}

export interface PlanGruppe {
  /** `null` = Dienste ohne (bekannte) Dienstgruppe. */
  gruppe: Dienstgruppe | null;
  /** Darf man in dieser Gruppe (ohne Termin-Admin) etwas planen? */
  planbar: boolean;
  zeilen: PlanZeile[];
  /** Je Spalte freie Plätze der Gruppe; `null` = die Gruppe hat dort keinen Dienst. */
  frei: (number | null)[];
}

export interface Plan {
  spalten: PlanSpalte[];
  gruppen: PlanGruppe[];
}

/** Der Name einer Gruppe in Matrix und Termin-Ansicht – Dienste ohne (bekannte) Dienstgruppe stehen unter „Weitere Dienste“. */
export const gruppenName = (g: PlanGruppe) => g.gruppe?.name ?? 'Weitere Dienste';

/** Schlüssel einer Gruppe (Filter, Zuklappen) – `null` (ohne Dienstgruppe) bekommt einen eigenen. */
export const gruppenSchluessel = (g: PlanGruppe) => (g.gruppe ? String(g.gruppe.id) : 'ohne');

/** Ein Platz, wie er in der Matrix steht. */
export function platzAus(p: RohPlatz, ichId: number): PlanPlatz {
  const index = typeof p.index === 'number' ? p.index : null;
  const belegung = belegungAus(p);
  if (istFrei(p)) {
    return {
      belegung,
      art: 'frei',
      name: null,
      gast: false,
      verborgen: false,
      ich: false,
      personId: null,
      index,
    };
  }
  const art: PlatzArt = p.isAccepted === true ? 'zugesagt' : 'angefragt';
  if (p.personId === VERBORGENE_PERSON) {
    return {
      belegung,
      art,
      name: null,
      gast: false,
      verborgen: true,
      ich: false,
      personId: null,
      index,
    };
  }
  return {
    belegung,
    art,
    name: String(p.name).trim(),
    gast: p.personId == null,
    verborgen: false,
    ich: p.personId === ichId,
    personId: typeof p.personId === 'number' ? p.personId : null,
    index,
  };
}

/**
 * **Welche Dienste zu einer Dienstgruppe gehören** – `gid === null` ist die Gruppe „Weitere“: Dienste ohne Dienstgruppe
 * oder mit einer, die ChurchTools nicht (mehr) nennt. Eine Stelle für die Matrix (`planAus`) und das Plätze-Fach
 * (`plaetzeZeilen`) – sonst stünde dort eine andere Gruppe als hier.
 */
export function diensteDerGruppe(
  dienste: readonly Dienst[],
  dienstgruppen: readonly Dienstgruppe[],
  gid: number | null,
): Dienst[] {
  return dienste.filter((d) =>
    gid === null
      ? d.dienstgruppeId === null || !dienstgruppen.some((x) => x.id === d.dienstgruppeId)
      : d.dienstgruppeId === gid,
  );
}

export function planAus(
  roh: RohTermin[],
  o: {
    ichId: number;
    dienste: Map<number, Dienst>;
    dienstgruppen: Dienstgruppe[];
    zeitzone: string;
    /** Darf man diesen Dienst planen (ohne Termin-Admin)? */
    planbar: (dienst: Dienst) => boolean;
    /** Liefert ChurchTools alle Plätze dieses Dienstes (`siehtDienstGanz`)? Sonst bleibt er draußen. */
    ganzSichtbar: (dienst: Dienst) => boolean;
    /**
     * Dienste, die **immer eine Zeile** bekommen – auch ohne einen einzigen Platz im Zeitraum (alle Zellen `null` =
     * „aus“). So lässt sich ein Dienst einschalten, den bisher niemand vorgesehen hat (Fund 20.11.2026: „Abendmahl“).
     * Ohne die Option stehen nur Dienste da, die irgendwo vorkommen.
     */
    immerZeigen?: (dienst: Dienst) => boolean;
  },
): Plan {
  const termine = [...roh].sort(
    (a, b) => Date.parse(a.startDate) - Date.parse(b.startDate) || a.id - b.id,
  );
  // Nur Dienste, die eine Zeile bekommen: bekannt und vollständig geliefert. Kopf und Zeilen zählen dasselbe.
  const inMatrix = (p: RohPlatz): boolean => {
    const dienst = typeof p.serviceId === 'number' ? o.dienste.get(p.serviceId) : undefined;
    return dienst !== undefined && o.ganzSichtbar(dienst);
  };
  const spalten: PlanSpalte[] = termine.map((t) => {
    const lokal = ortszeitAus(t.startDate, o.zeitzone);
    return {
      id: t.id,
      name: t.name,
      tag: lokal.slice(0, 10),
      uhrzeit: lokal.slice(11, 16),
      abgesagt: t.isCanceled === true,
      admin: istTerminAdmin(t, o.ichId),
      beginn: t.startDate,
      ende: terminEnde(t),
      ablaufTermin: ablaufTerminVon(t),
      liveSteuern: darfLiveSteuern(t, o.dienste, o.ichId),
      liveLeitung: darfLiveLeiten(
        t,
        o.dienste,
        (id) => {
          const d = o.dienste.get(id);
          return d !== undefined && o.planbar(d);
        },
        istTerminAdmin(t, o.ichId),
      ),
      eigeneGruppen: eigeneDienstgruppen(t, o.dienste, o.ichId),
      infos: infosAus(t),
      dateien: dateienAus(t),
      kalender: terminKalenderAus(t),
      eintrag: typeof t.appointmentId === 'number' ? t.appointmentId : null,
    };
  });

  // Je Dienst und Spalte die Plätze; Dienste, die nirgends vorkommen, bleiben draußen – außer `immerZeigen`.
  const zellen = new Map<number, (PlanPlatz[] | null)[]>();
  termine.forEach((t, i) => {
    for (const p of t.eventServices ?? []) {
      if (typeof p.serviceId !== 'number' || !inMatrix(p)) continue;
      let reihe = zellen.get(p.serviceId);
      if (!reihe) {
        reihe = termine.map(() => null);
        zellen.set(p.serviceId, reihe);
      }
      (reihe[i] ??= []).push(platzAus(p, o.ichId));
    }
  });
  // In der Reihenfolge der Platznummer (`index`), nicht wie ChurchTools sie liefert – gemessen 16.10.2026: Gesang mit
  // `index 2` (frei) kam vor `index 1`; „Platz 1 von 2“ zeigte dann auf Platz 2. Alles danach zählt so (Matrix, „Wer
  // kann?“, Zauberstab, „Platz x von y“); gespeichert wird ohnehin über den `index`.
  for (const reihe of zellen.values())
    for (const zelle of reihe) zelle?.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

  const gruppen: PlanGruppe[] = [];
  const gruppeFuer = (g: Dienstgruppe | null): PlanGruppe => {
    let pg = gruppen.find((x) => x.gruppe?.id === g?.id);
    if (!pg) {
      pg = { gruppe: g, planbar: false, zeilen: [], frei: spalten.map(() => null) };
      gruppen.push(pg);
    }
    return pg;
  };
  // In der Reihenfolge der Gemeinde: erst die Dienstgruppen, darin die Dienste (Map ist sortiert).
  const reihenfolge = [...o.dienstgruppen.map((g) => g.id), null];
  const bekannte = [...o.dienste.values()].filter(
    (d) => zellen.has(d.id) || (o.immerZeigen?.(d) === true && o.ganzSichtbar(d)),
  );
  for (const gid of reihenfolge) {
    const g = gid === null ? null : (o.dienstgruppen.find((x) => x.id === gid) ?? null);
    const imGruppe = diensteDerGruppe(bekannte, o.dienstgruppen, gid);
    if (imGruppe.length === 0) continue;
    const pg = gruppeFuer(g);
    for (const dienst of imGruppe) {
      const reihe = zellen.get(dienst.id) ?? termine.map(() => null);
      const planbar = o.planbar(dienst);
      pg.zeilen.push({ dienst, planbar, zellen: reihe });
      if (planbar) pg.planbar = true;
      reihe.forEach((plaetze, i) => {
        if (plaetze === null) return;
        // `frei` der Gruppe ist der Stand in ChurchTools; was mit Entwürfen gilt, rechnet `gruppenFrei`.
        pg.frei[i] = (pg.frei[i] ?? 0) + zaehleFrei(plaetze);
      });
    }
  }
  return { spalten, gruppen };
}

/** Plätze eines Termins und wie viele davon frei sind. */
export interface TerminStand {
  plaetze: number;
  frei: number;
}

/**
 * **Stand eines Termins über die gezeigten Gruppen** (Fund L2, Alwin 12.11.2026): Kopf, Füllbalken und Datumsleiste
 * zählen nur die Gruppen, die man gerade sieht – wer von der Startseite „Programm · 3 Plätze frei“ kommt, soll an den
 * Terminen Programms Plätze sehen, nicht „12 frei“ für alle Gruppen. Gezählt wird aus den Zellen, also dieselben Plätze
 * wie in den Zeilen. `null`, wenn keine dieser Gruppen an dem Termin einen Dienst hat.
 *
 * Mit `entwurf` (P2a-2, Alwin 16.11.2026) zählen **gültige Entwürfe** mit (`platzGiltFrei`) – so steht „N frei“ in der
 * Matrix schon so da, wie es nach dem Senden gilt. Ohne zählt nur ChurchTools.
 */
export function terminStand(
  gruppen: PlanGruppe[],
  spalte: number,
  entwurf?: EntwurfSuche,
): TerminStand | null {
  let stand: TerminStand | null = null;
  for (const g of gruppen)
    for (const z of g.zeilen) {
      const zelle = z.zellen[spalte];
      if (!zelle) continue;
      stand ??= { plaetze: 0, frei: 0 };
      stand.plaetze += zelle.length;
      stand.frei += zaehleFrei(zelle, entwurf && ((p) => entwurf(spalte, z, p)));
    }
  return stand;
}

/**
 * **Freie Plätze einer Gruppe an einem Termin** (Gruppenzeile, Handy-Zettel) – `null`, wo die Gruppe dort keinen Dienst
 * hat. Mit `entwurf` zählen gültige Entwürfe mit, wie in `terminStand`; `PlanGruppe.frei` bleibt der Stand in ChurchTools
 * (Teilen/PDF).
 */
export function gruppenFrei(g: PlanGruppe, spalte: number, entwurf?: EntwurfSuche): number | null {
  let frei: number | null = null;
  for (const z of g.zeilen) {
    const zelle = z.zellen[spalte];
    if (zelle) frei = (frei ?? 0) + zaehleFrei(zelle, entwurf && ((p) => entwurf(spalte, z, p)));
  }
  return frei;
}

/**
 * **Nimmt der Termin Einträge an?** (P2a-2, Alwin 16.11.2026) Ein **abgesagter** Termin nicht: In der Matrix lässt sich
 * dort kein freier Platz antippen, in „Personen“ gibt es keinen Zellen-Knopf, der Zauberstab füllt ihn nicht. Ein
 * **vergangener** Termin nimmt weiter Einträge an (Nachtragen); nur der Zauberstab lässt ihn zusätzlich aus.
 */
export const nimmtEintraegeAn = (s: Pick<PlanSpalte, 'abgesagt'>): boolean => !s.abgesagt;

/**
 * **Nur die Termine von `von` bis `bis`** (E9-3): Für ＋ bei gewähltem Zeitraum lädt die Matrix ein paar Wochen über den
 * Zeitraum hinaus; was ＋ davon nicht dazunahm, fällt hier weg – sonst stünde es in „Ansehen und senden“, im Teilen und
 * im Zauberstab, ohne dass man es sieht. Unverändert (dasselbe Objekt), wenn alles bleibt.
 */
export function planAusschnitt(plan: Plan, von: string, bis: string): Plan {
  const behalten = plan.spalten.flatMap((s, i) => (s.tag >= von && s.tag <= bis ? [i] : []));
  if (behalten.length === plan.spalten.length) return plan;
  return {
    spalten: behalten.map((i) => plan.spalten[i]),
    gruppen: plan.gruppen.map((g) => ({
      ...g,
      frei: behalten.map((i) => g.frei[i]),
      zeilen: g.zeilen.map((z) => ({ ...z, zellen: behalten.map((i) => z.zellen[i]) })),
    })),
  };
}
