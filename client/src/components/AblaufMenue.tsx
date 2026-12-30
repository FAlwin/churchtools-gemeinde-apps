import type { ReactNode } from 'react';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Sheet } from '@ui/fenster/Sheet';
import type { SetlistSong } from '@shared/types/index';
import type { AblaufPunkt } from '../utils/blattAblauf';
import { klingendeTonart } from '../utils/songVersions';
import styles from './AblaufMenue.module.scss';

/**
 * **Der Ablauf, von links hereingeschoben** (iPad und Rechner, LK2-Entwurf v7): Lieder mit Nummer, Tonart und Tempo, ein Tipp
 * öffnet ihr Blatt. Gebet, Predigt … stehen nur zur Orientierung da. „Live“ legt je Zeile etwas dazu (`rechts`, `markiert`).
 */
export function AblaufMenue({
  punkte,
  songs,
  lieder,
  offen,
  onLied,
  onClose,
  markiert,
  rechts,
}: {
  punkte: readonly AblaufPunkt[];
  songs: readonly SetlistSong[];
  /** Zu jedem Lied die ID seines Ablaufpunkts. */
  lieder: readonly number[];
  /** Punkt des gewählten Lieds. */
  offen: number | null;
  onLied: (punktId: number) => void;
  onClose: () => void;
  /** Dieser Punkt ist hervorgehoben (bei „Live“: er läuft). */
  markiert?: number;
  /** Was rechts in der Zeile steht; `lied`: Der Punkt hat ein Blatt. */
  rechts?: (punktId: number, lied: boolean) => ReactNode;
}) {
  return (
    <Sheet title="Ablauf" onClose={onClose} knoepfe={null} vonLinks>
      {punkte.map((p) => {
        const nr = lieder.indexOf(p.id);
        const lied = nr >= 0 ? songs[nr] : null;
        return (
          <div
            key={p.id}
            className={`${styles.zeile}${p.id === markiert ? ' ' + styles.zeileMarkiert : ''}`}
          >
            {lied ? (
              <KlickZeile
                className={`${styles.zeileText} ${styles.zeileLied}${p.id === offen ? ' ' + styles.zeileOffen : ''}`}
                onClick={() => {
                  onClose();
                  onLied(p.id);
                }}
              >
                <span>
                  {nr + 1} {lied.title}
                  <small>
                    {[
                      klingendeTonart(lied, 'original') || lied.originalKey,
                      lied.bpm && `${lied.bpm} bpm`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              </KlickZeile>
            ) : (
              <span className={styles.zeileText}>{p.name}</span>
            )}
            {rechts?.(p.id, !!lied)}
          </div>
        );
      })}
    </Sheet>
  );
}
