import { Fragment, useEffect, useId, useMemo, useState } from 'react';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '../../icons/icons';
import { useZiehSensoren } from '../../bedienung/useZiehSensoren';
import { innerScrollOnly } from '../../bedienung/dndAutoScroll';
import {
  EIGENER_EINTRAG_MAX,
  eigenerEintrag,
  flowEintraege,
  parseChordPro,
  parseMetadata,
  teileImFlow,
} from '@shared/lieder/chordpro';
import styles from './AblaufKarte.module.scss';

interface Props {
  /** Der ChordPro-Text, wie er gerade im Editor steht. */
  text: string;
  /** Neue Reihenfolge übernehmen – leer heißt „wie im Text“ (die Flow-Zeile fällt weg). */
  setzen: (eintraege: string[]) => void;
  /** Handy: Liste untereinander statt Kärtchen in Reihen – im eigenen Reiter, deshalb immer offen. */
  kompakt?: boolean;
  /** Im Ablauf-Fenster am Liedblatt (#1216): immer offen, Kärtchen in Reihen, ohne „Fertig“ (das Fenster hat Knöpfe). */
  immerOffen?: boolean;
  /**
   * Steht das Feld „Eigener Eintrag“ offen? Dann sperrt der Aufrufer sein Speichern – „Zwischenspiel“ steht dort schon
   * da und sähe eingetragen aus, ginge ohne „Hinzufügen“ aber still verloren.
   */
  onEingabe?: (offen: boolean) => void;
}

/**
 * **Der Ablauf eines Lieds als Kärtchen** (Lied-Editor L2, 22.10.2026; Alwin: „wie in ProPresenter“ –
 * Teile hinzufügen, verschieben, entfernen). Geschrieben wird nur die `{flow: …}`-Zeile (`flowSetzen`); die
 * Regeln, welche Namen zu welchem Teil passen, stehen in `teileImFlow` (#606) und werden hier nicht
 * nachgebaut.
 *
 * **Eigene Einträge** (Alwin, 24.12.2026): „Zwischenspiel“ und Ähnliches, das es im Text nicht als Teil gibt, kommt über
 * „Eigener Eintrag …“ in dieselbe Zeile. Es steht schräg mit „nicht im Text“ da – ruhig, denn es ist gewollt, aber
 * sichtbar, damit ein vertippter Teil-Name auffällt.
 *
 * Ohne Flow-Zeile zeigt die Karte die Teile in der Reihenfolge des Texts – so wie das Blatt sie dann auch
 * zeigt. Die erste Änderung legt die Zeile an; „Wie im Text“ nimmt sie wieder heraus.
 *
 * **Breit eingeklappt** (Alwin am iPad, 22.10.2026: mit Tastatur blieb für den Text zu wenig Platz): eine
 * Zeile mit dem Ablauf als Kurzform; ein eigener Ablauf ist als solcher markiert, damit man sieht, dass das
 * Lied nicht in der Reihenfolge des Texts gesungen wird. Aufgeklappt wird nur zum Bearbeiten.
 */
export function AblaufKarte({
  text,
  setzen,
  kompakt = false,
  immerOffen = false,
  onEingabe,
}: Props) {
  const sensors = useZiehSensoren();
  const hinweisId = useId();
  const [offenBreit, setOffen] = useState(false);
  const offen = kompakt || immerOffen || offenBreit;
  /** Das Feld „Eigener Eintrag“ – `null` = zu. */
  const [eigen, setEigen] = useState<string | null>(null);
  const { abschnitte, eintraege, ausFlow, unbekannt, passtNichts, teile } = useMemo(() => {
    const abschnitte = parseChordPro(text);
    const flow = flowEintraege(parseMetadata(text).flow);
    // Teile mit Überschrift, je Name einmal – nur die kann eine Flow-Zeile nennen.
    const namen: string[] = [];
    for (const s of abschnitte) {
      const n = s.label.trim();
      if (n && !namen.some((x) => x.toLowerCase() === n.toLowerCase())) namen.push(n);
    }
    const imFlow = teileImFlow(abschnitte, parseMetadata(text).flow);
    return {
      abschnitte,
      eintraege: flow.length > 0 ? flow : namen,
      ausFlow: flow.length > 0,
      unbekannt: imFlow.unbekannt,
      // Kein einziger Eintrag ist ein Teil: Das Blatt zeigt dann alles wie im Text (`teileImFlow`).
      passtNichts: flow.length > 0 && imFlow.flow.length === 0,
      teile: namen,
    };
  }, [text]);

  const feldOffen = offen && eigen !== null;
  useEffect(() => {
    onEingabe?.(feldOffen);
    return () => onEingabe?.(false);
  }, [feldOffen, onEingabe]);

  const neu = eigen === null ? null : eigenerEintrag(eigen, abschnitte);

  function eigenenHinzufuegen() {
    if (!neu || !neu.name || neu.teil) return;
    setzen([...eintraege, neu.name]);
    setEigen(null);
  }

  const ids = eintraege.map((e, i) => `${i}:${e}`);

  function ziehenEnde(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const von = ids.indexOf(String(active.id));
    const nach = ids.indexOf(String(over.id));
    if (von < 0 || nach < 0) return;
    setzen(arrayMove(eintraege, von, nach));
  }

  return (
    <section
      aria-label="Ablauf"
      className={`${styles.karte}${kompakt ? ' ' + styles.kompakt : ''}`}
    >
      {!offen ? (
        <div className={`${styles.kopf} ${styles.zu}`}>
          <span className={styles.titel}>Ablauf</span>
          {ausFlow ? (
            <>
              <span className={styles.eigen}>Eigener Ablauf</span>
              <span className={styles.kurz}>
                {eintraege.map((e, i) => (
                  <Fragment key={i}>
                    {i > 0 && ' · '}
                    {unbekannt.includes(e) ? <em>{e}</em> : e}
                  </Fragment>
                ))}
              </span>
            </>
          ) : (
            <span className={styles.kurz}>Wie im Text</span>
          )}
          {unbekannt.length > 0 && (
            <span className={styles.eigenText}>
              {passtNichts ? 'Kein Eintrag passt zum Text' : `${unbekannt.length} nicht im Text`}
            </span>
          )}
          <button
            type="button"
            className={styles.zurueck}
            aria-expanded={false}
            onClick={() => setOffen(true)}
          >
            Bearbeiten
          </button>
        </div>
      ) : (
        <div className={styles.kopf}>
          <span className={styles.titel}>Ablauf</span>
          <span className={styles.hinweis}>
            {ausFlow ? 'So wird das Lied gesungen' : 'Wie im Text'} · am Griff ziehen zum
            Verschieben
          </span>
          {ausFlow && (
            <button type="button" className={styles.zurueck} onClick={() => setzen([])}>
              Wie im Text
            </button>
          )}
          {!kompakt && !immerOffen && (
            <button
              type="button"
              className={styles.zurueck}
              aria-expanded={true}
              onClick={() => setOffen(false)}
            >
              Fertig
            </button>
          )}
        </div>
      )}

      {!offen ? null : teile.length === 0 ? (
        <p className={styles.leer}>
          Noch keine Teile mit Überschrift – zuerst im Text einen Teil anlegen (Format → Abschnitt).
        </p>
      ) : (
        <>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={ziehenEnde}
            autoScroll={innerScrollOnly}
          >
            <SortableContext
              items={ids}
              strategy={kompakt ? verticalListSortingStrategy : rectSortingStrategy}
            >
              <ol className={styles.reihe}>
                {eintraege.map((e, i) => (
                  <Kaertchen
                    key={ids[i]}
                    id={ids[i]}
                    name={e}
                    eigen={unbekannt.includes(e)}
                    entfernen={() => setzen(eintraege.filter((_, j) => j !== i))}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>

          {passtNichts && (
            <p className={styles.leer}>
              Kein Eintrag passt zu einem Teil im Text – das Blatt zeigt das Lied deshalb wie im
              Text.
            </p>
          )}

          <div className={styles.hinzu}>
            <span className={styles.hinzuLbl}>Hinzufügen:</span>
            {teile.map((t) => (
              <button
                key={t}
                type="button"
                className={styles.hinzuKnopf}
                onClick={() => setzen([...eintraege, t])}
              >
                <Icon name="plus" size={14} stroke={2} />
                {t}
              </button>
            ))}
            {eigen === null && (
              <button
                type="button"
                className={`${styles.hinzuKnopf} ${styles.hinzuEigen}`}
                // „Zwischenspiel“ steht schon da – außer das Lied hat selbst einen solchen Teil.
                onClick={() =>
                  setEigen(eigenerEintrag(VORSCHLAG, abschnitte).teil ? '' : VORSCHLAG)
                }
              >
                <Icon name="plus" size={14} stroke={2} />
                Eigener Eintrag …
              </button>
            )}
          </div>
          {eigen !== null && neu && (
            <form
              className={styles.eigenForm}
              onSubmit={(e) => {
                e.preventDefault();
                eigenenHinzufuegen();
              }}
            >
              <input
                className={styles.eigenFeld}
                aria-label="Name des eigenen Eintrags"
                aria-describedby={hinweisId}
                value={eigen}
                maxLength={EIGENER_EINTRAG_MAX}
                autoFocus
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEigen(e.target.value)}
              />
              <button
                type="submit"
                className={styles.eigenKnopf}
                disabled={!neu.name || neu.teil !== null}
              >
                Hinzufügen
              </button>
              <button type="button" className={styles.zurueck} onClick={() => setEigen(null)}>
                Doch nicht
              </button>
              <p id={hinweisId} className={styles.eigenHinweis} role="status">
                {neu.teil
                  ? `„${neu.name}“ steht für den Teil „${neu.teil}“ im Text. Bitte einen anderen Namen nehmen.`
                  : 'Steht nur im Ablauf, nicht im Text. Speichern geht wieder nach „Hinzufügen“ oder „Doch nicht“.'}
              </p>
            </form>
          )}
        </>
      )}
    </section>
  );
}

/** Womit das Feld „Eigener Eintrag“ vorbelegt ist. */
const VORSCHLAG = 'Zwischenspiel';

function Kaertchen({
  id,
  name,
  eigen,
  entfernen,
}: {
  id: string;
  name: string;
  /** Kein Teil im Text: ein eigener Eintrag – oder ein vertippter Name. */
  eigen: boolean;
  entfernen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      // `Translate`, nicht `Transform`: Kärtchen sind verschieden breit, und `rectSortingStrategy` würde sie
      // beim Ziehen auf die Größe des Nachbarn strecken (Alwin am iPad: „verziehen sich ganz komisch“).
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${styles.kaertchen}${eigen ? ' ' + styles.eigenEintrag : ''}${isDragging ? ' ' + styles.zieht : ''}`}
    >
      <button
        type="button"
        className={styles.griff}
        aria-label={`${name} verschieben`}
        {...attributes}
        {...listeners}
      >
        <Icon name="grip" size={16} />
      </button>
      <span className={styles.name}>{name}</span>
      {eigen && <span className={styles.eigenText}>nicht im Text</span>}
      <button
        type="button"
        className={styles.weg}
        aria-label={`${name} aus dem Ablauf nehmen`}
        onClick={entfernen}
      >
        <Icon name="x" size={14} stroke={2} />
      </button>
    </li>
  );
}
