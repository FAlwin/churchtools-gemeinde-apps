import { Fragment } from 'react';
import { Icon } from '@ui/icons/icons';
import {
  nimmtEintraegeAn,
  type PlanPlatz,
  type PlanSpalte,
  type PlanZeile,
} from '@shared/dienstplan/plan';
import { zielText, type Entwurf } from '@shared/dienstplan/entwuerfe';
import type { Schild } from '@shared/dienstplan/vertretung';
import { platzPerson } from '@shared/dienstplan/fokus';
import { darfPlanen, type EntwurfAmPlatz, type FolgeMarke, type Sicht } from './planSicht';
import { useLangDruck } from './useLangDruck';
import styles from './Planen.module.scss';

/** Was die Plätze zum Einteilen brauchen – aus `useEinteilen` (Matrix und Termin-Ansicht, F1). */
export type AmPlatz = Pick<
  Sicht,
  | 'onFrei'
  | 'entwurf'
  | 'ohnePlatz'
  | 'onOhnePlatz'
  | 'vertretung'
  | 'onBelegt'
  | 'onEntwurf'
  | 'darfAendern'
  | 'ichId'
  | 'fokusId'
  | 'onFokus'
  | 'folge'
  | 'gesperrt'
>;

/**
 * **Die Plätze einer Zelle zum Einteilen** – mit genau den Knöpfen, die man dort haben darf. **Eine** Regel für die
 * Tabelle und das Handy in „Planen“ und für die Termin-Ansicht (F1, 09.11.2026; vorher stand sie zweimal in
 * `PlanAnsicht`): freier und belegter Platz, wo man den Dienst planen darf (`darfPlanen`); Entwurf und Schild nur, wo man
 * die Entwürfe der Gruppe auch ändern darf.
 */
export function EinteilPlaetze({
  am,
  s,
  i,
  z,
}: {
  am: AmPlatz;
  s: PlanSpalte;
  /** Die Spalte in `plan.spalten`. */
  i: number;
  z: PlanZeile;
}) {
  const planen = darfPlanen(z, s);
  const aendern = planen && am.darfAendern(z);
  return (
    <Plaetze
      plaetze={z.zellen[i] ?? []}
      // Ein abgesagter Termin nimmt keine Einträge an (P2a-2) – der freie Platz ist dort kein Knopf.
      onFrei={planen && nimmtEintraegeAn(s) ? (nr) => am.onFrei(i, z, nr) : undefined}
      entwurf={(p) => am.entwurf(i, z, p)}
      schilder={am.vertretung?.(i, z)}
      ohnePlatz={am.ohnePlatz(i, z)}
      onOhnePlatz={aendern ? (e) => am.onOhnePlatz(i, z, e) : undefined}
      onBelegt={planen ? (nr) => am.onBelegt(i, z, nr) : undefined}
      onEntwurf={aendern ? (nr) => am.onEntwurf(i, z, nr) : undefined}
      ichId={am.ichId}
      fokusId={am.fokusId}
      onFokus={am.onFokus}
      folge={am.folge ? (p) => am.folge?.(i, z, p) ?? null : undefined}
      gesperrt={am.gesperrt ? (p) => am.gesperrt?.(i, z, p) ?? false : undefined}
    />
  );
}

/** „»3“ hinter dem Namen – orange wie das Ziel über dem Höchstwert (Z1-2). */
function FolgeZeichen({ m }: { m: FolgeMarke | null | undefined }) {
  if (!m) return null;
  return (
    <span className={styles.folgeZeichen} role="img" aria-label={m.titel} title={m.titel}>
      {m.text}
    </span>
  );
}

/** Der Hinweis am Schloss eines gesperrten Platzes. */
const SPERRE_TITEL = 'Für den Zauberstab gesperrt';

/** Die Plätze eines Dienstes am Termin – ohne Knöpfe nur zum Ansehen (Termin-Ansicht ohne Planen-Recht). */
export function Plaetze({
  plaetze,
  onFrei,
  entwurf,
  onEntwurf,
  onBelegt,
  ohnePlatz = [],
  onOhnePlatz,
  schilder = [],
  ichId = null,
  fokusId = null,
  onFokus,
  folge,
  gesperrt,
}: {
  plaetze: PlanPlatz[];
  /**
   * Ist dieser freie Platz für den Zauberstab gesperrt (Z2)? Dann steht ein Schloss vor „frei“ (nur bei freien Plätzen ohne
   * gültigen Entwurf – besetzte und Entwurf-Plätze zeigen nichts). Der Platz bleibt, was er war: antippbar wie sonst.
   */
  gesperrt?: (p: PlanPlatz) => boolean;
  /** Das Zeichen „»3“ für die Person an einem Platz (Z1-2) – ohne die Funktion steht nichts da. */
  folge?: (p: PlanPlatz) => FolgeMarke | null;
  /** Entwürfe dieses Dienstes am Termin, deren Platz es nicht mehr gibt (#582) – als Schild darunter. */
  ohnePlatz?: Entwurf[];
  onOhnePlatz?: (e: Entwurf) => void;
  /**
   * „⚑ Vertretung gesucht“ (E5c-6): je Schild eines, am **freien** Platz in der Reihenfolge der freien Plätze (das erste Schild
   * am ersten freien). Der Platz bleibt, was er war – Planen geht dort normal weiter.
   */
  schilder?: Schild[];
  /** Nur wo man planen darf: freier Platz wird ein Knopf (Platz 1 … n). */
  onFrei?: (nr: number) => void;
  /** Nur wo man planen darf: ein belegter Platz (ohne Entwurf, Name sichtbar) wird ein Knopf (E4-5). */
  onBelegt?: (nr: number) => void;
  /** Der Entwurf an einem Platz (E4-3) – gültig steht er statt „frei“ da, veraltet als Schild darunter. */
  entwurf?: (p: PlanPlatz) => EntwurfAmPlatz | null;
  /** Entwurf bzw. Schild antippen → Entwurfs-Fach (nur wo man planen und ändern darf). */
  onEntwurf?: (nr: number) => void;
  ichId?: number | null;
  /** Fokus-Modus (Wunsch 11): wessen Plätze umrandet sind. */
  fokusId?: number | null;
  /** Eine Person in den Fokus nehmen – Symbol am Namen und langes Drücken; ohne bleibt der Platz, wie er war. */
  onFokus?: (personId: number, name: string) => void;
}) {
  // Ein Schild gehört an den Platz mit seinem `index` (die Suche gilt genau für ihn). Schilder alter Markierungen ohne `index`
  // nehmen der Reihe nach die freien Plätze, die kein gezieltes Schild tragen.
  const gezielt = schilder.filter((s) => s.index !== undefined);
  const alt = schilder.filter((s) => s.index === undefined);
  const ohneZiel = plaetze.flatMap((p, i) =>
    p.art === 'frei' && !gezielt.some((s) => s.index === p.index) ? [i] : [],
  );
  const schildAn = (i: number): Schild | null =>
    gezielt.find((s) => s.index === plaetze[i].index) ?? alt[ohneZiel.indexOf(i)] ?? null;
  return (
    <div className={styles.plaetze}>
      {plaetze.map((p, i) => {
        const a = entwurf?.(p) ?? null;
        const oeffnen = onEntwurf ? () => onEntwurf(i + 1) : undefined;
        // Das Schild gehört zum Platz in ChurchTools, der frei ist – auch wenn ein Entwurf ihn gerade füllen soll (der Planer
        // soll wissen, woher die Lücke kommt).
        const schild = p.art === 'frei' ? schildAn(i) : null;
        const schildZeile = schild && (
          <span className={styles.gesucht} title={schild.hinweis}>
            <Icon name="flag" size={10} /> Vertretung gesucht
          </span>
        );
        if (a && !a.veraltet) {
          return (
            <Fragment key={i}>
              <EntwurfPlatz
                e={a.entwurf}
                bisher={p.art === 'frei' || p.verborgen ? null : p.name}
                eigener={a.entwurf.von.personId === ichId}
                onOeffnen={oeffnen}
                fokus={fokusId !== null && platzPerson(p, a)?.personId === fokusId}
                folge={folge?.(p)}
              />
              {schildZeile}
            </Fragment>
          );
        }
        const zu = p.art === 'frei' && (gesperrt?.(p) ?? false);
        const platz =
          p.art === 'frei' && onFrei ? (
            <button
              type="button"
              className={`${styles.platz} ${styles.frei} ${styles.freiKnopf}${zu ? ' ' + styles.gesperrt : ''}`}
              onClick={() => onFrei(i + 1)}
              aria-label={`${zu ? 'gesperrt, ' : ''}frei – Wer kann? (Platz ${i + 1} von ${plaetze.length})`}
              title={zu ? SPERRE_TITEL : undefined}
            >
              {zu && <Icon name="lock" size={12} />}
              frei
            </button>
          ) : p.art !== 'frei' && !p.verborgen && !a && onBelegt ? (
            <Platz
              p={p}
              onAntippen={() => onBelegt(i + 1)}
              fokusId={fokusId}
              onFokus={onFokus}
              folge={folge?.(p)}
            />
          ) : (
            <Platz p={p} fokusId={fokusId} onFokus={onFokus} folge={folge?.(p)} gesperrt={zu} />
          );
        if (!a)
          return (
            <Fragment key={i}>
              {platz}
              {schildZeile}
            </Fragment>
          );
        // Veraltet: ChurchTools gilt – darunter ein Schild, das zum Entwurf führt (Alwin, 14.10.2026).
        const text = `Entwurf veraltet: „${zielText(a.entwurf.ziel)}“ von ${a.entwurf.von.name}`;
        return (
          <Fragment key={i}>
            {platz}
            {schildZeile}
            {oeffnen ? (
              <button
                type="button"
                className={`${styles.veraltet} ${styles.veraltetKnopf}`}
                onClick={oeffnen}
                aria-label={text}
              >
                <Icon name="pencil" size={10} /> Entwurf veraltet
              </button>
            ) : (
              <span className={styles.veraltet} title={text}>
                <Icon name="pencil" size={10} /> Entwurf veraltet
              </span>
            )}
          </Fragment>
        );
      })}
      {ohnePlatz.map((e) => {
        // Entwurf ohne Platz (#582): Platzzahl in ChurchTools geändert – Schild wie „veraltet“.
        const text = `Entwurf ohne Platz: „${zielText(e.ziel)}“ von ${e.von.name}`;
        const k = `ohne-${e.ort.index ?? '-'}`;
        return onOhnePlatz ? (
          <button
            key={k}
            type="button"
            className={`${styles.veraltet} ${styles.veraltetKnopf}`}
            onClick={() => onOhnePlatz(e)}
            aria-label={text}
          >
            <Icon name="pencil" size={10} /> Entwurf ohne Platz
          </button>
        ) : (
          <span key={k} className={styles.veraltet} title={text}>
            <Icon name="pencil" size={10} /> Entwurf ohne Platz
          </span>
        );
      })}
    </div>
  );
}

/** Ein Entwurf – noch nicht gesendet: gestrichelt mit Stift, „von …“ wenn von jemand anderem (E4-3). */
function EntwurfPlatz({
  e,
  bisher,
  eigener,
  onOeffnen,
  fokus,
  folge,
}: {
  folge?: FolgeMarke | null;
  e: Entwurf;
  /** Wer in ChurchTools dort steht (E4-5): wird zurückgezogen bzw. ersetzt. */
  bisher: string | null;
  eigener: boolean;
  /** Antippen öffnet das Entwurfs-Fach (E4-3-3) – nur wo man ändern darf. */
  onOeffnen?: () => void;
  /** Fokus-Modus: der Entwurf trägt die fokussierte Person ein (`platzPerson`). */
  fokus: boolean;
}) {
  const gast = e.ziel.art === 'gast';
  // Zurückziehen (rot, der Name durchgestrichen) oder Ersetzen („Neu statt Alt“) – Entwurf Abschnitt 2.
  const zurueck = e.ziel.art === 'frei';
  const statt = !zurueck && e.gesehen.art !== 'frei' ? bisher : null;
  const was = zurueck
    ? `${bisher ?? 'Einteilung'} zurückziehen`
    : `${zielText(e.ziel)}${gast ? ' (Gast)' : ''}${statt ? ` statt ${statt}` : ''}`;
  const Tag = onOeffnen ? 'button' : 'span';
  return (
    <Tag
      {...(onOeffnen
        ? {
            type: 'button' as const,
            onClick: onOeffnen,
            'aria-label': `Entwurf von ${e.von.name}: ${was}`,
          }
        : {})}
      className={`${styles.platz} ${zurueck ? styles.zurueck : styles.entwurf}${!zurueck && (gast || e.modus === 'direkt') ? ' ' + styles.entwurfDirekt : ''}${onOeffnen ? ' ' + styles.entwurfKnopf : ''}${fokus ? ' ' + styles.fokus : ''}`}
      title={
        zurueck
          ? `Wird zurückgezogen – Entwurf von ${e.von.name}, noch nicht gesendet`
          : `Entwurf von ${e.von.name} – noch nicht gesendet`
      }
    >
      <span className={styles.ic} aria-label="Entwurf, noch nicht gesendet">
        {zurueck ? '−' : <Icon name="pencil" size={11} />}
      </span>
      {zurueck ? (
        // Kein Textschild: In schmalen Spalten bliebe vom Namen sonst nur ein Buchstabe (Browser-Check 15.10.) –
        // rot, „−“ und durchgestrichen sagen „kommt weg“, der Vorleser sagt es über `aria-label`.
        <span className={`${styles.name} ${styles.durch}`}>{bisher ?? 'Einteilung'}</span>
      ) : (
        <span className={styles.name}>
          {zielText(e.ziel)}
          {statt && <span className={styles.statt}> statt {statt}</span>}
        </span>
      )}
      <FolgeZeichen m={folge} />
      {gast && <span className={styles.gast}>Gast</span>}
      {!gast && e.modus === 'direkt' && <span className={styles.direkt}>direkt</span>}
      {!eigener && <span className={styles.von}>{e.von.name}</span>}
    </Tag>
  );
}

/**
 * Ein Platz – zugesagt (Haken), angefragt („?“), frei, verborgen oder Gast.
 *
 * **Fokus-Modus (Wunsch 11):** Ist es der Platz der fokussierten Person, steht er umrandet da (`styles.fokus`). Mit
 * `onFokus` hat ein belegter Platz mit Person zwei Wege in den Fokus: ein **Symbol am Namen** (nur mit echter Maus beim
 * Darüberfahren sichtbar, ein eigener Knopf neben dem Platz – kein Fehltipp auf den Platz) und **langes Drücken**
 * (Handy). Beides lässt das Fenster am Platz zu.
 */
function Platz({
  p,
  onAntippen,
  fokusId = null,
  onFokus,
  folge,
  gesperrt = false,
}: {
  folge?: FolgeMarke | null;
  /** Gesperrter freier Platz (nur zum Ansehen): Schloss vor „frei“. */
  gesperrt?: boolean;
  p: PlanPlatz;
  onAntippen?: () => void;
  fokusId?: number | null;
  onFokus?: (personId: number, name: string) => void;
}) {
  const wer = platzPerson(p, null);
  const fokussierbar = wer !== null && onFokus ? () => onFokus(wer.personId, wer.name) : undefined;
  const lang = useLangDruck(fokussierbar);
  if (p.art === 'frei')
    return gesperrt ? (
      <span className={`${styles.platz} ${styles.frei} ${styles.gesperrt}`} title={SPERRE_TITEL}>
        <span role="img" aria-label="gesperrt" className={styles.schloss}>
          <Icon name="lock" size={12} />
        </span>
        frei
      </span>
    ) : (
      <span className={`${styles.platz} ${styles.frei}`}>frei</span>
    );
  const stand = p.art === 'zugesagt' ? 'zugesagt' : 'angefragt';
  // Antippbar (E4-5): zurückziehen oder ersetzen – ein Knopf mit demselben Aussehen.
  const Tag = onAntippen ? 'button' : 'span';
  const platz = (
    <Tag
      {...(onAntippen
        ? {
            type: 'button' as const,
            onClick: onAntippen,
            'aria-label': `${p.name ?? ''}${p.gast ? ' (Gast)' : ''} – ${stand}: zurückziehen oder ersetzen`,
          }
        : {})}
      {...lang}
      className={`${styles.platz} ${styles[p.art]}${p.ich ? ' ' + styles.ich : ''}${onAntippen ? ' ' + styles.belegtKnopf : ''}${wer !== null && wer.personId === fokusId ? ' ' + styles.fokus : ''}${fokussierbar ? ' ' + styles.langDruck : ''}`}
      title={stand}
    >
      <span className={styles.ic} aria-label={p.art}>
        {p.art === 'zugesagt' ? <Icon name="check" size={11} /> : '?'}
      </span>
      {p.verborgen ? (
        <span className={`${styles.name} ${styles.leise}`}>Nicht sichtbar</span>
      ) : (
        <span className={styles.name}>{p.name}</span>
      )}
      <FolgeZeichen m={folge} />
      {p.gast && <span className={styles.gast}>Gast</span>}
    </Tag>
  );
  if (!fokussierbar || !wer) return platz;
  return (
    <div className={styles.huelle}>
      {platz}
      <button
        type="button"
        className={styles.fokusSymbol}
        aria-label={`Im Plan hervorheben: ${wer.name}`}
        title="Im Plan hervorheben"
        onClick={(e) => {
          e.stopPropagation();
          fokussierbar();
        }}
      >
        <Icon name="fokus" size={14} />
      </button>
    </div>
  );
}
