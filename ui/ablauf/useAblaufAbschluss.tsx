import { useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../fenster/ConfirmDialog';
import { KopfKnopf } from '../bedienung/KopfKnopf';
import type { Option } from '../bedienung/OptionWaehlen';
import { Icon } from '../icons/icons';

/**
 * **Ablauf abschließen und öffnen – eine Stelle für Dienstplaner und Musik-App** (Alwin, 04.12.2026, Entwurf
 * `entwurf/ablauf-abschliessen.html`). Beide Apps zeigen es in der Ansicht, ohne vorher „Bearbeiten“ zu tippen:
 *  - **offen:** letzter Punkt im „⋯“ („Ablauf abschließen …“) mit Rückfrage, dann abschließen;
 *  - **abgeschlossen:** statt „Bearbeiten“ steht „Öffnen“, ohne Rückfrage (es geht nichts kaputt).
 * Nur wer den Ablauf bearbeiten darf (`darf`) bekommt Punkt und Knopf; alle anderen sehen nur das Schloss.
 *
 * Wie geschrieben wird, bleibt bei der App (`setzen`, wirft bei Fehler) – hier stehen nur Wortlaut, Rückfrage und die
 * Meldung bei einem Fehler. Die Meldung ist ein kleines Fenster, nicht die Fehlerzeile der Bearbeiten-Liste: Die gibt
 * es in der Ansicht nicht.
 */

/** Die Rückfrage – Wortlaut aus der Musik-App, jetzt für beide Apps. */
export const ABSCHLIESSEN_TITEL = 'Ablauf abschließen?';
export const ABSCHLIESSEN_TEXT =
  'Danach kann niemand den Ablauf mehr ändern – weder hier noch in ChurchTools –, bis ihn jemand wieder öffnet. Teilen sich mehrere Termine diesen Ablauf, gilt es für alle.';

export interface AblaufAbschlussArgs {
  /** In ChurchTools abgeschlossen (`isLocked`)? */
  abgeschlossen: boolean;
  /** Darf man den Ablauf bearbeiten? Nur dann gibt es Punkt und Knopf. */
  darf: boolean;
  /** Abschließen (`true`) oder öffnen (`false`) – **wirft**, wenn es nicht geklappt hat; danach neu laden ist Sache der App. */
  setzen: (zu: boolean) => Promise<unknown>;
}

export interface AblaufAbschluss {
  /** Der Punkt für das „⋯“ – letzter Eintrag. `null`: abgeschlossen oder ohne Recht. */
  option: Option | null;
  /** „Öffnen“ an der Stelle von „Bearbeiten“. `null`: offen oder ohne Recht. */
  oeffnenKnopf: ReactNode;
  /** Rückfrage und Fehlermeldung – schweben über der Seite. */
  dialog: ReactNode;
}

export function useAblaufAbschluss({
  abgeschlossen,
  darf,
  setzen,
}: AblaufAbschlussArgs): AblaufAbschluss {
  const [frage, setFrage] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  // Nicht doppelt schreiben, solange eine Antwort aussteht (ein Ref, damit auch ein zweiter Klick im selben Takt zählt).
  const laeuft = useRef(false);

  function ausfuehren(zu: boolean): void {
    if (laeuft.current) return;
    laeuft.current = true;
    setzen(zu)
      .catch((e: unknown) => {
        setFehler(
          e instanceof Error && e.message
            ? e.message
            : zu
              ? 'Ablauf konnte nicht abgeschlossen werden.'
              : 'Ablauf konnte nicht geöffnet werden.',
        );
      })
      .finally(() => {
        laeuft.current = false;
      });
  }

  return {
    option:
      darf && !abgeschlossen
        ? {
            label: 'Ablauf abschließen …',
            symbol: <Icon name="lock" size={16} />,
            onClick: () => setFrage(true),
          }
        : null,
    oeffnenKnopf:
      darf && abgeschlossen ? (
        <KopfKnopf
          onClick={() => ausfuehren(false)}
          label="Öffnen"
          title="Ablauf öffnen"
          aktiv
          symbol={<Icon name="lock-open" size={18} stroke={2.2} />}
        />
      ) : null,
    dialog: (
      <>
        {frage && (
          <ConfirmDialog
            title={ABSCHLIESSEN_TITEL}
            message={ABSCHLIESSEN_TEXT}
            confirmLabel="Abschließen"
            onConfirm={() => {
              setFrage(false);
              ausfuehren(true);
            }}
            onCancel={() => setFrage(false)}
          />
        )}
        {fehler !== null && (
          <ConfirmDialog
            title="Das hat nicht geklappt"
            message={fehler}
            confirmLabel="OK"
            cancelLabel={null}
            harmlos
            onConfirm={() => setFehler(null)}
            onCancel={() => setFehler(null)}
          />
        )}
      </>
    ),
  };
}
