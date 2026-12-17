import { useEffect, useMemo, useRef, useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { kandidatHinweis, type RohKandidat } from '@shared/dienstplan/werKann';
import { pauseText, type Personenliste } from '@shared/dienstplan/personenliste';
import {
  bewerte,
  vorschlagen,
  type Bewertet,
  type Eingeplant,
  type ZauberPlatz,
} from '@shared/dienstplan/zauberstab';
import {
  antwortenFuerPlatz,
  antwortText,
  KEINE_ANTWORTEN,
  type PersonenAntworten,
} from '@shared/dienstplan/personenAntworten';
import type { EntwurfErgebnis } from '@shared/dienstplan/entwuerfe';
import type { Belegung } from '@shared/dienstplan/einteilen';
import {
  zielText,
  type FolgeRegel,
  type VorrangRegel,
  type VorrangStufe,
  type ZielRegel,
} from '@shared/dienstplan/zauberRegeln';
import type { SpeicherGrund } from '@shared/ct/versionierterWert';
import { vorrangStufe } from '@shared/dienstplan/vorrang';
import type { FolgeLage, ZielLage } from '@shared/dienstplan/zauberstab';
import type { ZielQuelle } from './useZielLage';
import { einstellungenFehlerText } from './einstellungenTexte';
import {
  einsatzWort,
  FOLGE_NICHT_VOLLSTAENDIG,
  folgeGrund,
  folgeSatz,
  NICHT_VOLLSTAENDIG,
  regelSatz,
  vorrangSatz,
  VORRANG_NICHT_GEMERKT,
  VORRANG_STUFEN,
} from './zielTexte';
import { abfrageSchluessel, ladeZauberstab } from './ladeZauberstab';
import { grundText, type EntwurfAnschluss } from './ladeEntwuerfe';
import { vergissWerKann } from './ladeWerKann';
import type { AntwortenLader } from './ladeAntworten';
import { StiftKnopf, VorliebenFach } from './VorliebenFach';
import styles from './ZauberstabFach.module.scss';

/** Ein freier Platz im Fenster – was der Kern braucht und was die Zeile zeigt. */
export interface ZauberZeile {
  /** `ortSchluessel` des Platzes. */
  schluessel: string;
  terminId: number;
  serviceId: number;
  /** `JJJJ-MM-TT` in Ortszeit. */
  tag: string;
  schonDa: number[];
  dienst: string;
  /** Platz `nr` von `von` dieses Dienstes am Termin. */
  nr: number;
  von: number;
  /** Überschrift des Termins, z. B. „So, 25.10. · Gottesdienst · 10:00 Uhr“ – Zeilen mit gleichem Kopf stehen zusammen. */
  kopf: string;
  /** Der Name des Termins allein („Gottesdienst“) – für „Wichtige Termine zuerst“ (Stichwort, Auswahl am Kopf). */
  terminName: string;
  /** „Oktober“ – für „N× im Oktober“. */
  monatName: string;
  /** Wo der Entwurf hinkommt: `index` des Platzes, die Dienstgruppe (Schublade) und was dort jetzt steht. */
  index: number | null;
  gruppeId: number;
  gesehen: Belegung;
  /** Darf man hier Vorlieben ändern (Stift, E5-3)? Nur wo man die Dienstgruppe plant – nicht als Termin-Admin. */
  stift: boolean;
}

/** Was übernommen wird. */
export interface Wahl {
  zeile: ZauberZeile;
  personId: number;
  name: string;
}

type Zustand =
  | { art: 'laedt'; fertig: number; gesamt: number }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'pruefen' }
  | { art: 'speichert' }
  | { art: 'fertig' };

/** Der Antworten-Teil eines Platzes: `null` = nicht sichtbar (Stufen gibt es dann nicht). */
function antwortenDes(
  z: ZauberZeile,
  antworten: PersonenAntworten,
  dienstName: (id: number) => string | undefined,
): ZauberPlatz['antworten'] {
  return (
    antwortenFuerPlatz(antworten, {
      gruppeId: z.gruppeId > 0 ? z.gruppeId : null,
      terminId: z.terminId,
      dienstId: z.serviceId,
      dienstName,
    }) ?? undefined
  );
}

/** Der Grund eines misslungenen Merkens in Worten – die Regeln liegen bei den Einstellungen, also deren Worte; dazu „unlesbar“. */
const fehlerGrund = (grund: SpeicherGrund | 'unlesbar'): string =>
  grund === 'unlesbar'
    ? 'Die gespeicherten Regeln sind nicht lesbar – bitte in den Einstellungen nachsehen.'
    : einstellungenFehlerText(grund, false);

/** Die Antwort aus „Verfügbarkeit“ als kurzer Text hinter dem Namen („Ja“, „Vielleicht – nur bis 12 Uhr“). */
const antwortKurz = (k: Bewertet): string | null => (k.antwort ? antwortText(k.antwort) : null);

/** Was das Band über die Regeln der Gruppe sagt (Z1-1) – gerechnet beim Laden, damit es zu den Vorschlägen passt. */
type ZielInfo =
  | { art: 'fehler' }
  | {
      art: 'an';
      /** Das Ziel – `null`, wenn nur „Nicht zu oft hintereinander“ an ist (Z1-2). */
      regel: ZielRegel | null;
      folge: FolgeRegel | null;
      /** „Wichtige Termine zuerst“ (Z1-3) – `null`, wenn aus. */
      vorrang: VorrangRegel | null;
      /** Die Folge kann an mindestens einem Termin nicht rechnen (Quartal nicht geladen). */
      folgeFehlt: boolean;
      namen: string[];
      fehlt: string[];
    }
  | null;

/** „noch 1 bis zum Mindestwert (1/2 Okt–Dez)“ – nur wer unter dem Mindestwert liegt und die Zählung kennt. */
function zielRest(k: Bewertet): string | null {
  const z = k.ziel;
  if (!z || z.zahl === null || z.zahl >= z.min) return null;
  return `noch ${z.min - z.zahl} bis zum Mindestwert (${zielText(z.zahl, z)} ${z.block})`;
}

/** Warum jemand eher nicht passt – die Texte von „Wer kann?“ und ChurchTools, dazu was der Lauf beiträgt. */
function eherNichtText(k: Bewertet, zaehlen: ZielRegel['zaehlen'] = 'tag'): string {
  const h = kandidatHinweis(k);
  if (h.warnung) return h.text;
  if (k.pause) return pauseText(k.pause);
  if (k.laufGrund === 'am-tag') return 'an diesem Tag schon vorgeschlagen';
  if (k.laufGrund === 'ziel-erreicht' && k.ziel)
    return k.ziel.max === 0
      ? 'laut „Wie oft je Person“ nie vorschlagen'
      : `schon ${k.ziel.zahl ?? 0} ${einsatzWort(k.ziel.zahl ?? 0, zaehlen)} ${k.ziel.block} (höchstens ${k.ziel.max})`;
  if (k.laufGrund === 'zu-oft-in-folge' && k.folge && k.folge.laenge !== null)
    return folgeGrund({ ...k.folge, laenge: k.folge.laenge }, k.folge.max);
  if (k.laufGrund === 'hoechstens') return `höchstens ${k.hoechstensImMonat}× im Monat`;
  if (k.laufGrund === 'andere-dienste' && k.antwort)
    return `Antwort gilt nicht für diesen Dienst: ${antwortText(k.antwort)}`;
  // ChurchTools unterscheidet nicht, ob jemand selbst abgesagt hat oder vom Planer herausgenommen wurde (E4-0).
  if (k.frueherAbgesagt < 0) return 'hat zuvor abgesagt oder wurde herausgenommen';
  return k.hauptGrund ?? 'passt laut ChurchTools nicht';
}

/** „1 gesperrter Platz bleibt frei“ / „N gesperrte Plätze bleiben frei“. */
const gesperrtText = (n: number) =>
  n === 1 ? '1 gesperrter Platz bleibt frei' : `${n} gesperrte Plätze bleiben frei`;

/**
 * **Das Zauberstab-Fenster** (Bauplan E5-2, Entwurf `e5-entwurf.html`, Alwin 16.10.2026): erst „Wer kann?“ für
 * alle freien Plätze laden (mit Fortschritt, abbrechbar), dann die Vorschläge zum Prüfen – je Platz eine Auswahl,
 * oben „Passt“, darunter „Passt eher nicht“ mit Grund. „Neu vorschlagen“ rechnet mit den von Hand gewählten Namen
 * neu; „Übernehmen“ legt **Entwürfe** an (gesendet wird wie immer mit „Ansehen und senden“). Die Regeln stehen im
 * Kern (`zauberstab.ts`), hier wird nur gezeigt und gewählt.
 *
 * `onClose(n)`: wie viele Entwürfe eingetragen wurden (0 = nichts).
 */
export function ZauberstabFach({
  titel,
  unter,
  zeilen,
  eingeplant,
  mitEntwurf,
  gesperrt = 0,
  uebernehmen,
  onClose,
  gruppe,
  vorlieben,
  antworten,
  personenliste,
  ziel,
}: {
  titel: string;
  unter: string;
  zeilen: ZauberZeile[];
  /** Was im Lauf schon feststeht – vorhandene Entwürfe der Gruppe (zählen mit, Alwin 16.10.). */
  eingeplant: Eingeplant[];
  /** Freie Plätze mit Entwurf – bleiben, wie sie sind. */
  mitEntwurf: number;
  /** Freie Plätze, die für den Zauberstab gesperrt sind (Z2) – bleiben frei. */
  gesperrt?: number;
  uebernehmen: (
    wahlen: Wahl[],
    melde: (index: number, ergebnis: EntwurfErgebnis) => void,
  ) => Promise<void>;
  onClose: (eingetragen: number) => void;
  /** Die Dienstgruppe – für den Stift (E5-3). */
  gruppe: { id: number; name: string };
  /** Ohne Anschluss kein Stift. */
  vorlieben?: EntwurfAnschluss['vorlieben'];
  /**
   * Die Antworten aus „Verfügbarkeit“ (E5c-4): Ja vor Vielleicht vor keiner Antwort. Ohne Angabe – oder wenn sie nicht
   * sichtbar sind oder nicht geladen werden konnten – rechnet der Zauberstab wie vor E5c-4.
   */
  antworten?: { lader: AntwortenLader; dienstName: (id: number) => string | undefined };
  /** Die Personenliste der Dienstgruppe (PL-3): Wer an dem Termin pausiert, wird nie vorgeschlagen. Ohne Angabe keine Pause. */
  personenliste?: Personenliste | null;
  /**
   * Das Ziel je Person (Z1-1): dieselbe Quelle wie „Personen“ und „Wer kann?“. Das Fenster lädt die Regeln der Gruppe und
   * die Blöcke seiner Termine mit den Kandidaten; ohne Regel – oder ohne Angabe – rechnet alles wie vorher.
   */
  ziel?: ZielQuelle;
}) {
  const [zustand, setZustand] = useState<Zustand>({ art: 'laedt', fertig: 0, gesamt: 0 });
  const [versuch, setVersuch] = useState(0);
  const [roh, setRoh] = useState<Map<string, RohKandidat[]> | null>(null);
  // Die Antworten – geladen mit den Kandidaten; scheitern sie, rechnet der Zauberstab ohne und sagt es (`antwortFehler`).
  const [antw, setAntw] = useState<PersonenAntworten>(KEINE_ANTWORTEN);
  const [antwortFehler, setAntwortFehler] = useState(false);
  // Die Regel der Gruppe beim Laden festgehalten (`lage` für den Kern, `info` fürs Band).
  const [zielLage, setZielLage] = useState<ZielLage | undefined>(undefined);
  const [zielInfo, setZielInfo] = useState<ZielInfo>(null);
  const [folgeLage, setFolgeLage] = useState<FolgeLage | undefined>(undefined);
  // „Wichtige Termine zuerst“ (Z1-3): die Regel beim Laden und die Wahlen dieses Fensters (gelten sofort, auch wenn das
  // Merken scheitert). Die Ref ist, was die Rechnung liest – so sieht sie auch eine Wahl, die eben erst kam.
  const [vorrangRegel, setVorrangRegel] = useState<VorrangRegel | undefined>(undefined);
  const lokalRef = useRef(new Map<number, VorrangStufe>());
  const [lokal, setLokal] = useState<Map<number, VorrangStufe>>(new Map());
  const [vorrangFehler, setVorrangFehler] = useState<{ termin: string; text: string } | null>(null);
  const [wahl, setWahl] = useState<Map<string, number | null>>(new Map());
  const [hand, setHand] = useState<Set<string>>(new Set());
  const [ergebnisse, setErgebnisse] = useState<Map<string, EntwurfErgebnis>>(new Map());
  const [eingetragen, setEingetragen] = useState(0);

  const plaetze = useMemo<ZauberPlatz[]>(
    () =>
      roh
        ? zeilen.map((z) => ({
            ...z,
            roh: roh.get(abfrageSchluessel(z.terminId, z.serviceId)) ?? [],
            antworten: antworten ? antwortenDes(z, antw, antworten.dienstName) : undefined,
            personenliste,
          }))
        : [],
    // `antworten` ist je Öffnen derselbe Lader; die Namen ändern sich nicht, solange das Fenster offen ist.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roh, zeilen, antw, personenliste],
  );

  // Abbrechen hält die Abfragen selbst an – nicht erst, wenn der Aufrufer das Fenster entfernt.
  const abbruch = useRef<AbortController | null>(null);
  // Der Stift (E5-3): für wen das Vorlieben-Fenster offen ist; nach dem Speichern wird neu geladen und mit den von Hand
  // gewählten Namen neu gerechnet (`fest`) – die Handwahl bleibt, wie bei „Neu vorschlagen“.
  const [stiftFuer, setStiftFuer] = useState<{ id: number; name: string } | null>(null);
  const [notiz, setNotiz] = useState<string | null>(null);
  const festNachLaden = useRef<Map<string, number | null>>(new Map());
  /** Die Stufe eines Platzes für die Reihenfolge der Rechnung – `undefined` ohne eingeschalteten Vorrang (dann rechnet alles wie vorher). */
  const stufenFuer = (regel: VorrangRegel | undefined) =>
    regel
      ? (p: ZauberPlatz): VorrangStufe =>
          lokalRef.current.get(p.terminId) ??
          vorrangStufe(regel, {
            id: p.terminId,
            name: zeilen.find((z) => z.terminId === p.terminId)?.terminName ?? '',
          })
      : undefined;
  /** EINE Stelle für alle Rechnungen des Fensters (erstes Rechnen, „Neu vorschlagen“, Neuladen nach dem Stift, Wahl am Termin). */
  const rechne = (
    p: ZauberPlatz[],
    fest: Map<string, number | null>,
    zl: ZielLage | undefined,
    fl: FolgeLage | undefined,
    vr: VorrangRegel | undefined,
  ) => vorschlagen(p, { eingeplant, fest, ziel: zl, folge: fl, vorrang: stufenFuer(vr) });
  useEffect(() => {
    const ab = new AbortController();
    abbruch.current = ab;
    setZustand({ art: 'laedt', fertig: 0, gesamt: 0 });
    // Die Antworten stören den Lauf nie: Scheitert das Laden, rechnet der Zauberstab ohne sie (nichts sichtbar, keine Stufen) und
    // sagt es – er sortiert nie alle als „keine Antwort“ ein.
    const antwortenLaden: Promise<{ a: PersonenAntworten; fehler: boolean }> =
      antworten && gruppe.id > 0
        ? antworten.lader([gruppe.id]).then(
            (a) => ({ a, fehler: false }),
            () => ({ a: KEINE_ANTWORTEN, fehler: true }),
          )
        : Promise.resolve({ a: KEINE_ANTWORTEN, fehler: false });
    Promise.all([
      ladeZauberstab(zeilen, {
        signal: ab.signal,
        fortschritt: (fertig, gesamt) =>
          !ab.signal.aborted && setZustand({ art: 'laedt', fertig, gesamt }),
      }),
      antwortenLaden,
      // Regeln und Blöcke der Termine – scheitert etwas, ist es „keine Wirkung“ (die Quelle wirft nie).
      ziel && gruppe.id > 0
        ? ziel.bereit([gruppe.id], [...new Set(zeilen.map((z) => z.tag))])
        : Promise.resolve(),
    ]).then(
      ([m, { a, fehler }]) => {
        if (ab.signal.aborted) return;
        const zl = ziel && gruppe.id > 0 ? ziel.lage(gruppe.id) : undefined;
        const fl = ziel && gruppe.id > 0 ? ziel.folge(gruppe.id) : undefined;
        const rl = ziel && gruppe.id > 0 ? ziel.regel(gruppe.id) : null;
        const staende = zl && ziel ? zeilen.map((z) => ziel.blockStand(gruppe.id, z.tag)) : [];
        const vr = ziel && gruppe.id > 0 ? ziel.vorrang(gruppe.id) : undefined;
        setZielLage(zl);
        setFolgeLage(fl);
        setVorrangRegel(vr);
        setZielInfo(
          rl?.art === 'fehler'
            ? { art: 'fehler' }
            : rl?.art === 'an'
              ? {
                  art: 'an',
                  regel: rl.regel.an ? rl.regel : null,
                  folge: rl.folge ?? null,
                  vorrang: rl.vorrang ?? null,
                  folgeFehlt: !!fl && zeilen.some((z) => !fl.sicht(z.tag).vollstaendig),
                  namen: [...new Set(staende.flatMap((b) => (b ? [b.block.name] : [])))],
                  fehlt: [
                    ...new Set(
                      staende.flatMap((b) => (b && b.lage !== 'da' ? [b.block.name] : [])),
                    ),
                  ],
                }
              : null,
        );
        const p = zeilen.map((z) => ({
          ...z,
          roh: m.get(abfrageSchluessel(z.terminId, z.serviceId)) ?? [],
          antworten: antworten ? antwortenDes(z, a, antworten.dienstName) : undefined,
          personenliste,
        }));
        setRoh(m);
        setAntw(a);
        setAntwortFehler(fehler);
        const fest = festNachLaden.current;
        setWahl(rechne(p, fest, zl, fl, vr));
        setHand(new Set(fest.keys()));
        setZustand({ art: 'pruefen' });
      },
      (e: unknown) => {
        if (ab.signal.aborted) return;
        setZustand({ art: 'fehler', fehler: fehlerMeldung(e) });
      },
    );
    return () => ab.abort();
    // `zeilen`/`eingeplant` stehen beim Öffnen fest; neu geladen wird nur über „Erneut versuchen“.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versuch]);

  /** Die Auswahl eines Platzes: alle anderen gewählten Namen zählen mit, dieser nicht. */
  const optionen = (p: ZauberPlatz): Bewertet[] => {
    const andere: Eingeplant[] = [...eingeplant];
    for (const q of plaetze) {
      const person = wahl.get(q.schluessel);
      if (q.schluessel !== p.schluessel && person != null)
        andere.push({ personId: person, tag: q.tag, ort: q.schluessel });
    }
    return bewerte(p, andere, { ziel: zielLage, folge: folgeLage });
  };

  const neuVorschlagen = () => {
    const fest = new Map([...hand].map((k) => [k, wahl.get(k) ?? null] as const));
    setWahl(rechne(plaetze, fest, zielLage, folgeLage, vorrangRegel));
  };

  /**
   * Eine Wahl am Kopf eines Termins: wirkt **sofort** (neu rechnen, die von Hand gewählten Namen bleiben fest) und wird
   * gemerkt. Scheitert das Merken, gilt sie im Fenster weiter – mit dem Grund darunter.
   */
  const waehleVorrang = (z: ZauberZeile, stufe: VorrangStufe) => {
    lokalRef.current.set(z.terminId, stufe);
    setLokal(new Map(lokalRef.current));
    setVorrangFehler(null);
    const fest = new Map([...hand].map((k) => [k, wahl.get(k) ?? null] as const));
    setWahl(rechne(plaetze, fest, zielLage, folgeLage, vorrangRegel));
    if (!ziel) return;
    void ziel
      .vorrangWaehlen(gruppe.id, { id: z.terminId, name: z.terminName, tag: z.tag }, stufe)
      .then((r) => {
        if (!r.ok) setVorrangFehler({ termin: z.kopf, text: fehlerGrund(r.grund) });
      });
  };

  const waehle = (k: string, person: number | null) => {
    setWahl((alt) => new Map(alt).set(k, person));
    setHand((alt) => new Set(alt).add(k));
  };

  const zaehlen = zielInfo?.art === 'an' ? (zielInfo.regel?.zaehlen ?? 'tag') : 'tag';
  const zeilenMitOptionen = plaetze.map((p) => ({ p, opts: optionen(p) }));
  const wahlen: Wahl[] = zeilenMitOptionen.flatMap(({ p, opts }) => {
    const person = wahl.get(p.schluessel);
    const k = opts.find((o) => o.personId === person);
    const zeile = zeilen.find((z) => z.schluessel === p.schluessel)!;
    return person != null && k ? [{ zeile, personId: person, name: k.name }] : [];
  });
  const ohnePassende = zeilenMitOptionen.filter(
    ({ p, opts }) => wahl.get(p.schluessel) == null && !opts.some((o) => o.passt),
  ).length;

  const los = async () => {
    const liste = wahlen;
    setZustand({ art: 'speichert' });
    let ok = 0;
    await uebernehmen(liste, (i, r) => {
      if (r.ok) ok++;
      setErgebnisse((alt) => new Map(alt).set(liste[i].zeile.schluessel, r));
    });
    setEingetragen(ok);
    if (ok === liste.length) onClose(ok);
    else setZustand({ art: 'fertig' });
  };

  const schliessen = () => {
    if (zustand.art === 'speichert') return;
    abbruch.current?.abort();
    onClose(eingetragen);
  };

  // Nach Terminen geordnet (die Zeilen kommen schon sortiert).
  const gruppen: { kopf: string; zeile: ZauberZeile; zeilen: typeof zeilenMitOptionen }[] = [];
  for (const z of zeilenMitOptionen) {
    const zeile = zeilen.find((x) => x.schluessel === z.p.schluessel)!;
    const letzte = gruppen.at(-1);
    if (letzte?.kopf === zeile.kopf) letzte.zeilen.push(z);
    else gruppen.push({ kopf: zeile.kopf, zeile, zeilen: [z] });
  }
  const zeileVon = (k: string) => zeilen.find((x) => x.schluessel === k)!;
  const zeigtListe =
    zustand.art === 'pruefen' || zustand.art === 'speichert' || zustand.art === 'fertig';

  return (
    <Sheet
      title={titel}
      onClose={schliessen}
      cancelLabel={zustand.art === 'fertig' ? 'Schließen' : 'Abbrechen'}
      beschaeftigt={zustand.art === 'speichert'}
      knoepfe={
        zustand.art === 'pruefen' ? (
          <FensterKnopf disabled={wahlen.length === 0} onClick={() => void los()}>
            {wahlen.length === 1
              ? '1 als Entwurf übernehmen'
              : `${wahlen.length} als Entwurf übernehmen`}
          </FensterKnopf>
        ) : null
      }
    >
      <p className={styles.unter}>{unter}</p>

      {zustand.art === 'laedt' && (
        <>
          <p className={styles.zusammen}>
            Vorschläge werden berechnet …{' '}
            {zustand.gesamt > 0 && (
              <b>
                {zustand.fertig} von {zustand.gesamt}
              </b>
            )}
          </p>
          <div className={styles.fortschritt} aria-hidden>
            <i style={{ width: `${(100 * zustand.fertig) / Math.max(1, zustand.gesamt)}%` }} />
          </div>
          {mitEntwurf > 0 && (
            <p className={styles.hinweis}>
              Plätze, an denen schon ein Entwurf liegt, bleiben, wie sie sind.
            </p>
          )}
          {gesperrt > 0 && <p className={styles.hinweis}>{gesperrtText(gesperrt)}</p>}
        </>
      )}

      {notiz && <p className={styles.notiz}>{notiz}</p>}

      {zielInfo && zustand.art !== 'laedt' && (
        <p className={styles.hinweis} role="status">
          {zielInfo.art === 'fehler'
            ? 'Regeln der Gruppe nicht lesbar – der Zauberstab rechnet gerade ohne eigene Regeln, wie in ChurchTools.'
            : `Eigene Regeln: ${[
                zielInfo.regel
                  ? `${regelSatz(zielInfo.regel)} (${zielInfo.namen.join(', ')})`
                  : null,
                zielInfo.folge ? folgeSatz(zielInfo.folge.max) : null,
                zielInfo.vorrang ? vorrangSatz(zielInfo.vorrang.woerter) : null,
              ]
                .filter((t) => t !== null)
                .join(' · ')}`}
        </p>
      )}
      {zielInfo?.art === 'an' && zielInfo.fehlt.length > 0 && zustand.art !== 'laedt' && (
        <p className={styles.hinweis} role="status">
          {zielInfo.fehlt.map((n) => NICHT_VOLLSTAENDIG({ name: n })).join('; ')} – „Wie oft je
          Person“ greift gerade nicht.
        </p>
      )}

      {zielInfo?.art === 'an' && zielInfo.folgeFehlt && zustand.art !== 'laedt' && (
        <p className={styles.hinweis} role="status">
          {FOLGE_NICHT_VOLLSTAENDIG} – „Nicht zu oft hintereinander“ greift gerade nicht.
        </p>
      )}

      {vorrangFehler && zustand.art !== 'laedt' && (
        <p className={styles.hinweis} role="status">
          {VORRANG_NICHT_GEMERKT} ({vorrangFehler.termin}: {vorrangFehler.text})
        </p>
      )}

      {antwortFehler && zustand.art !== 'laedt' && (
        <p className={styles.hinweis} role="status">
          Antworten aus „Verfügbarkeit“ gerade nicht geladen – die Vorschläge sind ohne sie
          berechnet.
        </p>
      )}

      {zustand.art === 'fehler' && (
        <FehlerKasten fehler={zustand.fehler} onNochmal={() => setVersuch((v) => v + 1)} />
      )}

      {zeigtListe && (
        <>
          {zustand.art === 'pruefen' && (
            <p className={styles.zusammen}>
              <b>
                {wahlen.length} {wahlen.length === 1 ? 'Vorschlag' : 'Vorschläge'}
              </b>{' '}
              {/* Ein Nebenweg, kein Abschluss – darum oben am Ergebnis statt unten bei den Knöpfen (Alwin, E6-O F2). */}
              <button type="button" className={styles.neu} onClick={neuVorschlagen}>
                Neu vorschlagen
              </button>
              {ohnePassende > 0 && (
                <span className={styles.warnung}>
                  {' '}
                  · <b>{ohnePassende}</b> ohne passende Person
                </span>
              )}
              {mitEntwurf > 0 && (
                <span className={styles.leise}>
                  {' '}
                  · {mitEntwurf} {mitEntwurf === 1 ? 'Platz' : 'Plätze'} mit Entwurf bleiben, wie
                  sie sind
                </span>
              )}
              {gesperrt > 0 && <span className={styles.leise}> · {gesperrtText(gesperrt)}</span>}
              <small>Nichts wird gesendet: „Übernehmen“ legt Entwürfe an.</small>
            </p>
          )}
          {zustand.art === 'speichert' && (
            <div className={styles.fortschritt} aria-hidden>
              <i style={{ width: `${(100 * ergebnisse.size) / Math.max(1, wahlen.length)}%` }} />
            </div>
          )}
          {zustand.art === 'fertig' && (
            <p className={styles.zusammen}>
              <b>{eingetragen} eingetragen</b>, {ergebnisse.size - eingetragen} nicht – siehe unten.
            </p>
          )}

          {gruppen.map((g) => (
            <section key={g.kopf} className={styles.termin} aria-label={g.kopf}>
              <header className={styles.terminKopf}>
                <h4>{g.kopf}</h4>
                {vorrangRegel && (
                  <select
                    className={styles.vorrang}
                    aria-label={`Reihenfolge – ${g.kopf}`}
                    value={
                      lokal.get(g.zeile.terminId) ??
                      vorrangStufe(vorrangRegel, {
                        id: g.zeile.terminId,
                        name: g.zeile.terminName,
                      })
                    }
                    disabled={zustand.art !== 'pruefen'}
                    onChange={(e) => waehleVorrang(g.zeile, e.target.value as VorrangStufe)}
                  >
                    {VORRANG_STUFEN.map((s) => (
                      <option key={s.stufe} value={s.stufe}>
                        {s.text}
                      </option>
                    ))}
                  </select>
                )}
              </header>
              {g.zeilen.map(({ p, opts }) => {
                const z = zeileVon(p.schluessel);
                const person = wahl.get(p.schluessel) ?? null;
                const gewaehlt = opts.find((o) => o.personId === person) ?? null;
                const passt = opts.filter((o) => o.passt);
                const eher = opts.filter((o) => !o.passt);
                const r = ergebnisse.get(p.schluessel);
                const label = `${z.dienst}${z.von > 1 ? ` (Platz ${z.nr} von ${z.von})` : ''} – ${g.kopf}`;
                return (
                  <div key={p.schluessel} className={styles.zeile}>
                    <span className={styles.dienst}>
                      {z.dienst}
                      {z.von > 1 && (
                        <small>
                          Platz {z.nr} von {z.von}
                        </small>
                      )}
                    </span>
                    <select
                      className={`${styles.auswahl} ${person === null ? styles.leer : ''}`}
                      aria-label={label}
                      value={person ?? ''}
                      disabled={zustand.art !== 'pruefen'}
                      onChange={(e) =>
                        waehle(p.schluessel, e.target.value === '' ? null : Number(e.target.value))
                      }
                    >
                      <option value="">— frei lassen —</option>
                      {passt.length > 0 && (
                        <optgroup label="Passt">
                          {passt.map((o) => (
                            <option key={o.personId} value={o.personId}>
                              {o.name} ({o.imMonat}×){antwortKurz(o) ? ` – ${antwortKurz(o)}` : ''}
                              {zielRest(o) ? ` – ${zielRest(o)}` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {eher.length > 0 && (
                        <optgroup label="Passt eher nicht">
                          {eher.map((o) => (
                            <option key={o.personId} value={o.personId}>
                              {o.name} – {eherNichtText(o, zaehlen)}
                              {antwortKurz(o) && o.laufGrund !== 'andere-dienste'
                                ? ` (${antwortKurz(o)})`
                                : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    {vorlieben && z.stift && (
                      <StiftKnopf
                        name={gewaehlt?.name ?? 'der gewählten Person'}
                        disabled={!gewaehlt || zustand.art !== 'pruefen'}
                        onKlick={() =>
                          gewaehlt && setStiftFuer({ id: gewaehlt.personId, name: gewaehlt.name })
                        }
                      />
                    )}
                    <small
                      className={
                        r
                          ? r.ok
                            ? styles.ok
                            : styles.warnung
                          : person === null
                            ? passt.length === 0
                              ? styles.warnung
                              : undefined
                            : gewaehlt && !gewaehlt.passt
                              ? styles.warnung
                              : undefined
                      }
                    >
                      {r
                        ? r.ok
                          ? 'als Entwurf eingetragen'
                          : grundText(r.grund)
                        : person === null
                          ? passt.length === 0
                            ? 'Niemand Passendes frei – frei lassen oder bewusst jemanden wählen.'
                            : 'bleibt frei'
                          : gewaehlt && !gewaehlt.passt
                            ? `Achtung: ${eherNichtText(gewaehlt, zaehlen)}`
                            : `${gewaehlt?.imMonat ?? 0}× im ${z.monatName} eingeteilt${gewaehlt && antwortKurz(gewaehlt) ? ` · ${antwortKurz(gewaehlt)}` : ''}${gewaehlt && zielRest(gewaehlt) ? ` · ${zielRest(gewaehlt)}` : ''} · bekommt beim Senden eine Anfrage`}
                    </small>
                  </div>
                );
              })}
            </section>
          ))}
        </>
      )}
      {stiftFuer && vorlieben && (
        <VorliebenFach
          person={stiftFuer}
          gruppe={gruppe}
          vorlieben={vorlieben}
          onClose={(gespeichert) => {
            setStiftFuer(null);
            if (!gespeichert) return;
            // ChurchTools rechnet mit der neuen Vorliebe neue Punkte – alles neu laden, die Handwahl bleibt.
            festNachLaden.current = new Map(
              [...hand].map((k) => [k, wahl.get(k) ?? null] as const),
            );
            for (const z of zeilen) vergissWerKann(z.terminId, z.serviceId);
            setNotiz(`Vorlieben von ${stiftFuer.name} gespeichert – Vorschläge neu berechnet.`);
            setVersuch((v) => v + 1);
          }}
        />
      )}
    </Sheet>
  );
}
