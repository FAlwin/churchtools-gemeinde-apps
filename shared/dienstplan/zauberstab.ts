/**
 * **Zauberstab – automatische Planung** (Bauplan E5, Entwurf `e5-entwurf.html`, Alwin 16.10.2026). Nur Regeln;
 * geladen wird in `dienstplaner/src/ladeZauberstab.ts`, gezeigt im Zauberstab-Fenster (E5-2).
 *
 * **Wie der ChurchTools-Zauberstab** (nachgelesen 16.10.2026 in `cs_listview.js`, `selectPossiblePersonForService`):
 * je freiem Platz die Person mit der höchsten Punktzahl, **nur wenn sie über −100 liegt**, und nur wenn sie in
 * diesem Termin noch keinen Vorschlag hat. Die Punktzahl rechnet ChurchTools (`candidates`); die Kandidaten
 * kommen aus derselben Funktion wie „Wer kann?“ (`kandidatenAus`). **Anders als dort zählt hier der Abzug „hat zuvor
 * abgesagt“ (−500) mit – wie im ChurchTools-Zauberstab** (Alwin, 16.10.2026, nach der Prüfung an Termin 148). Er
 * trifft auch, wer vom Planer herausgenommen wurde (ChurchTools unterscheidet das nicht); der Planer kann so jemanden
 * im Fenster trotzdem bewusst wählen.
 *
 * **Anders als ChurchTools: Der Lauf geht über mehrere Termine, und die eigenen Vorschläge zählen mit** (Alwin,
 * 16.10.: „mitzählen“). ChurchTools kennt sie nicht und würde sonst an jedem Sonntag dieselbe Person nennen.
 * Mitgezählt wird **wie eine echte Einteilung, mit den Abzügen von ChurchTools selbst** (gemessen E5-0, 16.10.,
 * Messprotokoll) – keine eigene Regel:
 * - selber Tag −250 (`service.same-day`) – damit ausgeschlossen, z. B. 9- und 11-Uhr-Gottesdienst;
 * - je Dienst im Monat des Termins −3, einen Monat daneben −2, zwei Monate daneben −1 (`month.utilization…`);
 * - Abstand zum nächsten Dienst davor/danach: unter 7 Tagen −50, 7–13 Tage −10 (`last/next.service.near`) –
 *   ChurchTools nimmt nur den jeweils nächsten, also gilt der nähere von beiden, nicht die Summe;
 * - „höchstens N× im Monat“ erreicht −100 (`preference.max-reached`) – damit ausgeschlossen.
 * Bei Gleichstand zuerst, wer im Lauf seltener dran ist (Alwin, 16.10.), dann nach Namen.
 *
 * **Antworten aus „Verfügbarkeit“ (E5c-4, Alwin 19.11.2026):** Sind sie sichtbar (`ZauberPlatz.antworten`), gehen **Stufen vor
 * Punkten**: erst wer **Ja** gesagt hat, dann **Vielleicht**, dann **keine Antwort** (`antwortStufe`, dieselbe Einordnung wie
 * in „Wer kann?“ und im Raster); **innerhalb** einer Stufe gilt wie bisher Punktzahl, dann `imLauf`, dann Name. Die Grenze
 * −100 bleibt: Eine Ja-Person unter −100 wird nicht genommen. Wer „nur bestimmte Dienste“ gesagt hat, ohne diesen Dienst,
 * wird für diesen Dienst **nicht** genommen (`laufGrund: 'andere-dienste'`, wie ausgeschlossen, mit Grund). Ohne sichtbare
 * Antworten (`antworten` fehlt) ist alles wie vor E5c-4 – eine fehlende Antwort darf nie wie „keine Antwort“ zählen.
 *
 * **Pause (PL-3):** Wer in der Personenliste der Dienstgruppe (`ZauberPlatz.personenliste`) an dem Tag des Termins pausiert
 * (`pauseDerPerson` – dieselbe Frage wie in „Wer kann?“), wird **nie vorgeschlagen** (`passt: false`, `pause` gesetzt) und
 * steht – wie ein Abwesender – in der Stufe „Kann nicht“. Von Hand wählen lässt er sich trotzdem. Eine Pause gilt nur für die
 * Dienstgruppe ihrer Liste: Die Liste gehört zum Platz, nicht zur Person.
 *
 * **Ziel je Person (Z1-1, Alwin 15.12.2026, Regeln in `zauberRegeln.ts`):** Ist die Regel der Dienstgruppe **an**
 * (`ZielLage.regel.an`), zählt der Zauberstab, wie oft jemand im Block des Platzes schon dran ist (Plan + Entwürfe + Lauf,
 * jeder Platz einmal). Wer den Höchstwert erreicht hat, wird nicht vorgeschlagen (`laufGrund: 'ziel-erreicht'`, von Hand
 * wählbar); wer unter dem Mindestwert liegt, rückt **innerhalb seiner Antwort-Stufe** nach vorn (`zielVorrang`, zwischen
 * Stufe und Punktzahl). „Höchstens N× im Monat“ und die Abstands-Abzüge bleiben, wie sie sind – beide Grenzen gelten, die
 * strengere schließt aus. Ist die Zählung des Blocks unvollständig (`vollstaendig`), hat die Regel dort **keine** Wirkung.
 * **Ohne Regel (Option fehlt oder `an: false`) rechnet alles wie vorher** – festgehalten in `zauberstab.ohneRegeln.test.ts`.
 *
 * **Nicht zu oft hintereinander (Z1-2, Alwin 16.12.2026, Regeln in `folge.ts`):** Ist die Regel der Dienstgruppe an
 * (`FolgeLage.regel.an`), zählt der Zauberstab die Folge, die entstünde, wenn die Person an dem Tag des Platzes dran ist:
 * die Diensttage der Gruppe **davor und danach** (Nachbarn nach beiden Seiten) plus der Tag selbst, aus den Einsätzen im Plan
 * (Basis, mit gültigen Entwürfen) und im Lauf. Ist sie länger als `max`, wird die Person nicht vorgeschlagen
 * (`laufGrund: 'zu-oft-in-folge'`, von Hand wählbar). **Alle Grenzen gelten – die strengere schließt aus.** Sind die Nachbartage
 * nicht vollständig bekannt (`sicht(tag).vollstaendig`), hat die Regel dort keine Wirkung. Das Ergebnisfeld `folge` gibt es nur
 * bei eingeschalteter Regel, genau wie `ziel`.
 *
 * **Wichtige Termine zuerst (Z1-3, Alwin 16.12.2026, Regeln in `vorrang.ts`):** Ändert nur die **Reihenfolge**, in der
 * `vorschlagen` die Termine füllt (Option `vorrang`: zuerst – normal – später, sonst früher zuerst). Jeder Vorschlag zählt für
 * die folgenden mit – wer früher gefüllt wird, nimmt Ziel, Folge und Abstände für die späteren mit (auch nach hinten: Die
 * Folge-Prüfung schaut in beide Richtungen). Ohne die Option rechnet alles wie vorher (`zauberstab.ohneRegeln.test.ts`).
 */
import { monateBis, tageBis } from '../ct/datum';
import { antwortStufe, STUFEN, type AntwortStufe, type ZellenAntwort } from './personenAntworten';
import type { Pause, Personenliste } from './personenliste';
import { kandidatenAus, pauseDerPerson, type Kandidat, type RohKandidat } from './werKann';
import {
  zielBlock,
  zielFuer,
  zielZahl,
  type FolgeRegel,
  type VorrangStufe,
  type ZielEinsatz,
  type ZielRegel,
} from './zauberRegeln';
import { einsatzTageVon, folgeLaenge, folgeUm, type FolgeSicht } from './folge';
import { VORRANG_RANG } from './vorrang';

/** Ab hier nimmt der Zauberstab niemanden (ChurchTools: `if (-100 < e)`). */
export const GRENZE = -100;

/** Ein freier Platz für den Zauberstab. `tag` = Datum des Termins in Ortszeit (`JJJJ-MM-TT`). */
export interface ZauberPlatz {
  /** Eindeutig je Platz (z. B. `ortSchluessel`) – damit ordnen Fenster und Vorschläge einander zu. */
  schluessel: string;
  terminId: number;
  serviceId: number;
  tag: string;
  /** Wer an diesem Dienst im Termin schon eingeteilt ist – steht nicht zur Wahl (wie in „Wer kann?“). */
  schonDa: readonly number[];
  /** Die Antwort von `candidates` für diesen Termin und Dienst. */
  roh: readonly RohKandidat[];
  /**
   * Die Antworten aus „Verfügbarkeit“ für diesen Termin und Dienst, je Person (nur wer geantwortet hat) – `antwortenFuerPlatz`.
   * **Fehlt** = nicht sichtbar oder nicht geladen: dann gibt es keine Stufen, alles wie bisher.
   */
  antworten?: ReadonlyMap<number, ZellenAntwort>;
  /** Die Personenliste der Dienstgruppe dieses Platzes (PL-3, Pause) – fehlt sie, gibt es keine Pause. */
  personenliste?: Personenliste | null;
}

/** Schon im Lauf eingeplant: ein eigener Vorschlag, ein von Hand gewählter Name oder ein vorhandener Entwurf. */
export interface Eingeplant {
  personId: number;
  tag: string;
  /**
   * Der Platz (`ortSchluessel`) – damit die Zählung „je Dienst“ und die Entdopplung gegen den Plan funktionieren (ein
   * vorhandener Entwurf steht im Plan **und** hier). Fehlt er, zählt der Eintrag als eigener Platz.
   */
  ort?: string;
  /**
   * Ein vorhandener Entwurf: Fürs Ziel (`ZielLage.basis`) und die Folge (`FolgeLage.basis`) zählt er **nur** über die Basis – dort steht er, wenn er gilt (nicht veraltet,
   * vorbei oder abgesagt). Sonst zählte der Zauberstab Entwürfe mit, die „Personen“ und „Wer kann?“ weglassen.
   */
  entwurf?: true;
}

/** Was der Zauberstab für das Ziel je Person braucht (Z1-1). */
export interface ZielLage {
  regel: ZielRegel;
  /** Alle Einsätze der Dienstgruppe im Plan samt gültigen Entwürfen (`zielEinsaetzeAus`). */
  basis: readonly ZielEinsatz[];
  /** Ist die Zählung für den Block, der am Tag `blockVon` beginnt, vollständig geladen? Nein = keine Wirkung. */
  vollstaendig: (blockVon: string) => boolean;
}

/** Was der Zauberstab für „Nicht zu oft hintereinander“ braucht (Z1-2). */
export interface FolgeLage {
  regel: FolgeRegel;
  /** Alle Einsätze der Dienstgruppe im Plan samt gültigen Entwürfen – dieselbe Zählung wie beim Ziel (`zielEinsaetzeAus`). */
  basis: readonly ZielEinsatz[];
  /** Was für den Tag bekannt ist (`folgeSicht`): Diensttage der Gruppe und ob die Nachbartage vollständig geladen sind. */
  sicht: (
    tag: string,
  ) => Pick<FolgeSicht, 'vollstaendig' | 'diensttage' | 'davorEnde' | 'danachEnde'>;
}

export interface Bewertet extends Kandidat {
  /** ChurchTools' Punktzahl (mit „hat zuvor abgesagt“) und die Abzüge aus dem Lauf. */
  wert: number;
  /** Wie oft die Person im Lauf schon eingeplant ist (alle Termine). */
  imLauf: number;
  /** Warum der Lauf sie ausschließt – `null`, wenn er es nicht tut. */
  laufGrund:
    | 'am-tag'
    | 'hoechstens'
    | 'andere-dienste'
    | 'ziel-erreicht'
    | 'zu-oft-in-folge'
    | null;
  /** Die Antwort aus „Verfügbarkeit“ auf diesen Termin (`null` = keine, oder Antworten nicht sichtbar). */
  antwort: ZellenAntwort | null;
  /** Die Stufe (`antwortStufe`); `null`, wenn die Antworten nicht sichtbar sind – dann ordnet nur die Punktzahl. */
  stufe: AntwortStufe | null;
  /** Die Pause der Person am Tag des Termins (PL-3) – `null`, wenn sie nicht pausiert. */
  pause: Pause | null;
  /** Kommt für den Zauberstab in Frage (`wert` über der Grenze, nicht pausiert, Antwort gilt für den Dienst, Ziel nicht erreicht). */
  passt: boolean;
  /**
   * Das Ziel je Person im Block des Platzes (Z1-1) – **nur gesetzt, wenn die Regel an ist**. `zahl: null` = Zählung
   * unvollständig (keine Wirkung, Anzeige „?“). `block` = Kurzname des Blocks („Okt–Dez“).
   */
  ziel?: { zahl: number | null; min: number; max: number | null; block: string };
  /**
   * Die Folge, die entstünde, wenn die Person an dem Tag des Platzes dran ist (Z1-2) – **nur gesetzt, wenn die Regel an ist**.
   * `laenge: null` = Nachbartage nicht vollständig bekannt (keine Wirkung). `davor`/`danach` = Diensttage in Folge direkt vor/nach
   * dem Tag; `plus` = die Folge reicht bis an den Rand des Bekannten, sie ist womöglich länger.
   */
  folge?: { max: number; laenge: number | null; davor: number; danach: number; plus: boolean };
}

/** ChurchTools' Abzug für den Abstand zum nächsten Dienst (gemessen E5-0). */
export function abstandsAbzug(tage: number): number {
  if (tage < 7) return -50;
  if (tage < 14) return -10;
  return 0;
}

/** ChurchTools' Abzug je Dienst in einem Monat, `abstand` Monate vom Monat des Termins entfernt (gemessen E5-0). */
export function monatsAbzug(abstand: number): number {
  return abstand <= 2 ? -(3 - abstand) : 0;
}

/** Die Kandidaten eines Platzes mit dem, was der Lauf schon eingeplant hat – beste zuerst. */
export function bewerte(
  platz: ZauberPlatz,
  eingeplant: readonly Eingeplant[],
  o: { ziel?: ZielLage; folge?: FolgeLage } = {},
): Bewertet[] {
  const folgeLage = o.folge?.regel.an ? o.folge : null;
  const folgeSicht = folgeLage ? folgeLage.sicht(platz.tag) : null;
  const zielRegel = o.ziel?.regel.an ? o.ziel : null;
  const block = zielRegel ? zielBlock(platz.tag, zielRegel.regel.monate) : null;
  // Der Lauf als Einsätze – ein Eintrag ohne Platz zählt als eigener (`#<Nummer>`), nie als Doppelter eines anderen.
  const lauf: ZielEinsatz[] = zielRegel
    ? eingeplant.flatMap((e, i) =>
        e.entwurf ? [] : [{ personId: e.personId, tag: e.tag, ort: e.ort ?? `#${i}` }],
      )
    : [];
  const kandidaten = kandidatenAus([...platz.roh], {
    monat: platz.tag.slice(0, 7),
    schonDa: new Set(platz.schonDa),
  });
  // Wer unter dem Mindestwert liegt (Zählung vollständig) – rückt innerhalb seiner Stufe vor.
  const unterMindestwert = new Set<number>();
  const out = kandidaten.map((k): Bewertet => {
    const meine = eingeplant.filter((e) => e.personId === k.personId);
    let abzug = 0;
    let laufGrund: Bewertet['laufGrund'] = null;

    if (meine.some((e) => e.tag === platz.tag)) {
      if (!k.gruende.includes('service.same-day')) abzug -= 250;
      laufGrund = 'am-tag';
    }
    for (const e of meine) abzug += monatsAbzug(Math.abs(monateBis(e.tag, platz.tag)));

    // Davor/danach: der nähere Dienst zählt – ist ein eingeplanter näher als der echte, ersetzt sein Abzug den echten.
    const davor = meine.map((e) => tageBis(e.tag, platz.tag)).filter((t) => t > 0);
    const danach = meine.map((e) => tageBis(platz.tag, e.tag)).filter((t) => t > 0);
    if (davor.length) abzug += Math.min(0, abstandsAbzug(Math.min(...davor)) - k.abstandDavor);
    if (danach.length) abzug += Math.min(0, abstandsAbzug(Math.min(...danach)) - k.abstandDanach);

    const imMonat = meine.filter((e) => e.tag.slice(0, 7) === platz.tag.slice(0, 7)).length;
    if (
      k.hoechstensImMonat !== null &&
      imMonat > 0 &&
      k.imMonat + imMonat >= k.hoechstensImMonat &&
      !k.gruende.includes('preference.max-reached')
    ) {
      abzug -= 100;
      laufGrund ??= 'hoechstens';
    }

    const antwort = platz.antworten?.get(k.personId) ?? null;
    const pause = pauseDerPerson({ liste: platz.personenliste, tag: platz.tag }, k.personId);
    // Wer pausiert, steht – wie ein Abwesender – unter „Kann nicht“ (dieselbe Einordnung wie in „Wer kann?“).
    const stufe = platz.antworten
      ? antwortStufe(k.abwesend !== null || pause !== null, antwort)
      : null;
    // „Nur andere Dienste“ (Antwort gilt hier nicht): wie ausgeschlossen. Abwesenheit regelt ChurchTools' Punktzahl (−1000).
    const andereDienste = antwort !== null && !antwort.gilt;
    if (andereDienste) laufGrund ??= 'andere-dienste';

    // Ziel je Person (Z1-1): nur mit Regel, nur bei vollständig gezähltem Block – sonst ohne Wirkung.
    let ziel: Bewertet['ziel'];
    let zielErreicht = false;
    let zielUnter = false;
    if (zielRegel && block) {
      const grenzen = zielFuer(zielRegel.regel, k.personId);
      const zahl = zielRegel.vollstaendig(block.von)
        ? zielZahl([...zielRegel.basis, ...lauf], k.personId, block, zielRegel.regel.zaehlen)
        : null;
      ziel = { zahl, min: grenzen.min, max: grenzen.max, block: block.name };
      if (zahl !== null) {
        zielErreicht = grenzen.max !== null && zahl >= grenzen.max;
        zielUnter = zahl < grenzen.min;
      }
      if (zielUnter) unterMindestwert.add(k.personId);
      if (zielErreicht) laufGrund ??= 'ziel-erreicht';
    }

    // Nicht zu oft hintereinander (Z1-2): nur mit Regel, nur bei vollständig bekannten Nachbartagen – sonst ohne Wirkung.
    let folge: Bewertet['folge'];
    let folgeZuLang = false;
    if (folgeLage && folgeSicht) {
      const max = folgeLage.regel.max;
      if (folgeSicht.vollstaendig) {
        const tage = einsatzTageVon(folgeLage.basis, k.personId);
        // Der Lauf zählt mit; ein vorhandener Entwurf nur über die Basis (`Eingeplant.entwurf`).
        for (const e of meine) if (!e.entwurf) tage.add(e.tag);
        const st = folgeUm(tage, folgeSicht, platz.tag);
        const laenge = folgeLaenge(st);
        folge = {
          max,
          laenge,
          davor: st.davor,
          danach: st.danach,
          plus: st.davorPlus || st.danachPlus,
        };
        folgeZuLang = laenge > max;
        if (folgeZuLang) laufGrund ??= 'zu-oft-in-folge';
      } else {
        folge = { max, laenge: null, davor: 0, danach: 0, plus: false };
      }
    }

    const wert = k.punkte + k.frueherAbgesagt + abzug;
    return {
      ...k,
      wert,
      imLauf: meine.length,
      laufGrund,
      antwort,
      stufe,
      pause,
      passt: wert > GRENZE && !andereDienste && pause === null && !zielErreicht && !folgeZuLang,
      ...(ziel ? { ziel } : {}),
      ...(folge ? { folge } : {}),
    };
  });
  const rang = (b: Bewertet): number => (b.stufe === null ? 0 : STUFEN.indexOf(b.stufe));
  const zielVorrang = (b: Bewertet): number => (unterMindestwert.has(b.personId) ? 0 : 1);
  return out.sort(
    (a, b) =>
      rang(a) - rang(b) ||
      zielVorrang(a) - zielVorrang(b) ||
      b.wert - a.wert ||
      a.imLauf - b.imLauf ||
      a.name.localeCompare(b.name, 'de'),
  );
}

/**
 * Vorschläge für alle Plätze, der Reihe nach (früher zuerst – der Aufrufer sortiert). Jeder Vorschlag zählt für
 * die folgenden mit. `fest` = von Hand gewählte Namen (`null` = bewusst frei lassen): Sie bleiben, wie sie sind,
 * und zählen von Anfang an mit. `eingeplant` = was schon vorher feststeht (vorhandene Entwürfe der Gruppe).
 *
 * Ergebnis je Platz: die Person oder `null`, wenn niemand passt.
 */
export function vorschlagen(
  plaetze: readonly ZauberPlatz[],
  o: {
    eingeplant?: readonly Eingeplant[];
    fest?: ReadonlyMap<string, number | null>;
    ziel?: ZielLage;
    folge?: FolgeLage;
    /**
     * „Wichtige Termine zuerst“ (Z1-3): die Stufe des Termins eines Platzes. Ändert **nur die Reihenfolge der Rechnung** –
     * zuerst, normal, später (stabil: innerhalb einer Stufe bleibt die übergebene Reihenfolge). Das Ergebnis hat weiter
     * die Plätze in der übergebenen Reihenfolge. Ohne Angabe rechnet alles wie vorher.
     */
    vorrang?: (platz: ZauberPlatz) => VorrangStufe;
  } = {},
): Map<string, number | null> {
  const fest = o.fest ?? new Map<string, number | null>();
  const lauf: Eingeplant[] = [...(o.eingeplant ?? [])];
  for (const p of plaetze) {
    const person = fest.get(p.schluessel);
    if (person != null) lauf.push({ personId: person, tag: p.tag, ort: p.schluessel });
  }
  // Die Reihenfolge der Rechnung (nur hier): nach Stufe, stabil.
  const stufe = o.vorrang;
  const reihe = stufe
    ? plaetze
        .map((p, i) => ({ p, i, rang: VORRANG_RANG[stufe(p)] }))
        .sort((a, b) => a.rang - b.rang || a.i - b.i)
        .map((x) => x.p)
    : plaetze;
  const gerechnet = new Map<string, number | null>();
  for (const p of reihe) {
    if (fest.has(p.schluessel)) {
      gerechnet.set(p.schluessel, fest.get(p.schluessel) ?? null);
      continue;
    }
    const beste = bewerte(p, lauf, { ziel: o.ziel, folge: o.folge }).find((k) => k.passt) ?? null;
    gerechnet.set(p.schluessel, beste?.personId ?? null);
    if (beste) lauf.push({ personId: beste.personId, tag: p.tag, ort: p.schluessel });
  }
  // Das Ergebnis in der Reihenfolge der übergebenen Plätze (nicht der Rechnung).
  const ergebnis = new Map<string, number | null>();
  for (const p of plaetze) ergebnis.set(p.schluessel, gerechnet.get(p.schluessel) ?? null);
  return ergebnis;
}
