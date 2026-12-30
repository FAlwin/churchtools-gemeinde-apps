/**
 * „Notizen von …" – Personen-/Ebenen-Wähler, ein kleines Fenster an dem Knopf, der es öffnet (28.12.2026). (#198, Team-Notizen #124; vorher inline in
 * `pages/ChordChart.tsx`).
 *
 * Zwei Stufen in einem Fenster: erst **wer** teilt Anmerkungen zu diesem Lied, dann **welche Ebene**
 * dieser Person (Version + Darstellungsart). Angezeigt werden nur Ebenen, in denen wirklich etwas
 * steht – eine leere Auswahl wäre eine Sackgasse.
 */
import type { ReactNode } from 'react';
import type { Sharer } from '../services/teamNotes';
import { beschreibeEbene } from '../utils/annotationLevelLabel';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Spinner } from '@ui/bedienung/Spinner';
import { Icon } from '@ui/icons/icons';
import { WerkzeugFenster, type FensterAnker } from './WerkzeugFenster';
import styles from '../pages/ChordChart.module.scss';

/** Das Minimum einer Anmerkungs-Ebene, das der Wähler braucht (Rest siehe `annotationKeys`). */
interface LevelChoice {
  versionKey: string;
  lyr: boolean;
  /** Arrangement der Ebene (#320, 3c) – `null` bei Bestandsnotizen ohne Segment. */
  arrangementId: number | null;
  pages: number[];
}

/** „Mia K.“ → „MK“. */
function initialen(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/** Ein Satz, dass etwas nicht geladen wurde – mit dem Weg zum zweiten Versuch. */
function Ladefehler({ children, onErneut }: { children: ReactNode; onErneut: () => void }) {
  return (
    <p className={styles.pickHint} role="alert">
      {children}
      <br />
      <TextKnopf onClick={onErneut}>Erneut versuchen</TextKnopf>
    </p>
  );
}

interface SharersSheetProps {
  songTitle: string;
  /** Nur die Personen, die zum AKTIVEN Lied etwas teilen. */
  sharers: Sharer[];
  /** Stand der Liste: `laedt` = noch nie geladen, `fehler` = das letzte Laden scheiterte. */
  stand: 'laedt' | 'da' | 'fehler';
  onErneut: () => void;
  /** Mindestens eine teilende Person war zum aktiven Lied vorübergehend nicht zu lesen. */
  unvollstaendig?: boolean;
  /** Angetippte Person, deren Notizen gerade geladen werden. */
  laedtPerson: number | null;
  /** Person, deren Notizen nicht geladen werden konnten. */
  personFehler: { id: number; name: string } | null;
  /** Gewählte Person → Stufe 2; `null` → Stufe 1. */
  pickerPerson: { id: number; name: string } | null;
  levels: LevelChoice[];
  /** Anzeigename einer Version (Slug → „Akustik"). */
  versionName: (versionKey: string) => string;
  /**
   * Anzeigename eines Arrangements – oder `null`, wenn es nicht in die Zeile gehört.
   *
   * `null` bei einem Lied mit nur EINEM Arrangement: Dann unterscheidet es nichts und macht die
   * Zeile nur länger. Von Alwin so entschieden (11.08.2026), nachdem zwei Zeilen identisch aussahen,
   * weil das Arrangement hier gar nicht vorkam.
   */
  arrangementName: (arrangementId: number | null) => string | null;
  levelKey: (level: LevelChoice) => string;
  onPickPerson: (person: { id: number; name: string }) => void;
  onPickLevel: (level: LevelChoice) => void;
  onBackToPersons: () => void;
  onClose: () => void;
  /** Der Knopf, an dem das Fenster hängt – `null`: unter dem Pfeil in der Kopfleiste. */
  anker?: FensterAnker | null;
}

export function SharersSheet({
  songTitle,
  sharers,
  stand,
  onErneut,
  unvollstaendig = false,
  laedtPerson,
  personFehler,
  pickerPerson,
  levels,
  versionName,
  arrangementName,
  levelKey,
  onPickPerson,
  onPickLevel,
  onBackToPersons,
  onClose,
  anker = null,
}: SharersSheetProps) {
  return (
    <WerkzeugFenster
      className={styles.notizenFenster}
      titel={pickerPerson ? `Notizen von ${pickerPerson.name}` : 'Notizen von …'}
      onClose={onClose}
      anker={anker}
    >
      {!pickerPerson ? (
        <>
          <p className={styles.pickHint}>
            Wähle eine Person, um ihre geteilten Anmerkungen zu „{songTitle}" anzusehen –
            schreibgeschützt, in ihrer Ansicht. Übernehmen ist danach möglich.
          </p>
          {stand === 'fehler' && (
            <Ladefehler onErneut={onErneut}>Die Notizen konnten nicht geladen werden.</Ladefehler>
          )}
          {stand !== 'fehler' && unvollstaendig && (
            <Ladefehler onErneut={onErneut}>
              Nicht alle geteilten Notizen konnten geladen werden.
            </Ladefehler>
          )}
          {personFehler && (
            <Ladefehler onErneut={() => onPickPerson(personFehler)}>
              Die Notizen von {personFehler.name} konnten nicht geladen werden.
            </Ladefehler>
          )}
          {sharers.length === 0 && stand === 'laedt' && (
            <p className={`${styles.pickHint} ${styles.pickLaden}`} role="status">
              <Spinner /> Wird geladen …
            </p>
          )}
          {sharers.length === 0 && stand === 'da' && !unvollstaendig && (
            <p className={styles.pickHint}>Zurzeit teilt niemand Anmerkungen zu diesem Lied.</p>
          )}
          {sharers.map((p) => (
            <button
              key={p.id}
              className={styles.pickRow}
              onClick={() => onPickPerson(p)}
              aria-busy={laedtPerson === p.id}
            >
              <span className={styles.pickIni} aria-hidden="true">
                {initialen(p.name)}
              </span>
              <span className={styles.pickName}>{p.name}</span>
              {laedtPerson === p.id ? (
                <Spinner />
              ) : (
                <Icon name="chev-right" size={16} className={styles.pickChev} />
              )}
            </button>
          ))}
        </>
      ) : (
        <>
          <p className={styles.pickHint}>
            Welche Anmerkungen von {pickerPerson.name} möchtest du ansehen? (Nur Ebenen mit
            Anmerkungen werden angezeigt.)
          </p>
          {levels.length === 0 && (
            <p className={styles.pickHint}>Keine Anmerkungen zu diesem Lied vorhanden.</p>
          )}
          {levels.map((g) => {
            /**
             * Benennung über `beschreibeEbene` – dieselbe Funktion, die den Streifen oben
             * beschriftet. Zwei getrennte Formulierungen derselben Angabe waren genau der Grund,
             * warum unklar war, „was was ist".
             *
             * Zwei Zeilen, jeder Teil beschriftet: Das Arrangement ist die größere Klammer und steht
             * oben (die Versionen sind ChordPro-Dateien INNERHALB eines Arrangements), Version und
             * Anzeige darunter.
             */
            const b = beschreibeEbene(g, { versionName, arrangementName });
            return (
              <button key={levelKey(g)} className={styles.pickRow} onClick={() => onPickLevel(g)}>
                <Icon name="pencil" size={16} stroke={2} />
                <span className={styles.pickLevel}>
                  {b.arrangement && <span className={styles.pickName}>{b.arrangement}</span>}
                  <span className={b.arrangement ? styles.pickSub : styles.pickName}>
                    {b.details}
                  </span>
                </span>
                <span className={styles.pickPages}>
                  {g.pages.length} {g.pages.length === 1 ? 'Seite' : 'Seiten'}
                </span>
              </button>
            );
          })}
          <TextKnopf onClick={onBackToPersons}>Andere Person wählen</TextKnopf>
        </>
      )}
    </WerkzeugFenster>
  );
}
