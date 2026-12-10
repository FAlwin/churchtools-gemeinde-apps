import type { ReactNode } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import a from './AnmeldungenReiter.module.scss';
import h from './SpaltenHaken.module.scss';

/** Eine Zeile der Hakenliste: eine Spalte mit ihrer Überschrift (Kurzname, sonst die Frage). */
export interface HakenZeile {
  schluessel: string;
  titel: string;
  an: boolean;
  /** Nicht abwählbar (angeheftet, die letzte sichtbare Spalte). */
  gesperrt?: boolean;
}

export interface HakenGruppe {
  titel: string;
  zeilen: HakenZeile[];
}

/**
 * **Die Hakenliste für Spalten** (Paket D, Entwurf `d-ansichten-druckliste-v1`) – EINE Komponente für das Spalten-Fenster,
 * „Neue Ansicht“ und die Druckliste: oben „Alle“ / „Keine“, darunter die Spalten in Gruppen, je Zeile ein Haken und die
 * Überschrift (lang → gekürzt, ganz im `title`). `zweiSpaltig` stellt kurze Listen nebeneinander; `nach` hängt etwas an
 * die Zeile (Spalten-Fenster: Pfeile und Stecknadel). Was gewählt ist, hält der Aufrufer – hier wird nur gezeichnet.
 */
export function SpaltenHaken({
  gruppen,
  onWechsel,
  onAlle,
  onKeine,
  zweiSpaltig = false,
  ueberschrift,
  nach,
}: {
  gruppen: HakenGruppe[];
  onWechsel: (schluessel: string) => void;
  onAlle: () => void;
  onKeine: () => void;
  zweiSpaltig?: boolean;
  /** Links neben „Alle“ / „Keine“, z. B. „Spalten · 3 gewählt“. */
  ueberschrift?: string;
  nach?: (z: HakenZeile, stelle: number, gruppe: HakenGruppe) => ReactNode;
}) {
  return (
    <div className={h.haken}>
      <div className={h.alleKeine}>
        {ueberschrift && <span className={h.ueberschrift}>{ueberschrift}</span>}
        <TextKnopf onClick={onAlle}>Alle</TextKnopf>
        <TextKnopf onClick={onKeine}>Keine</TextKnopf>
      </div>
      {gruppen
        .filter((g) => g.zeilen.length > 0)
        .map((g) => (
          <section key={g.titel} className={a.teil} aria-label={g.titel}>
            <h3>{g.titel}</h3>
            <div className={zweiSpaltig ? h.zweiSpalten : undefined}>
              {g.zeilen.map((z, i) => (
                <div key={z.schluessel} className={h.zeile}>
                  <label className={h.wahl} title={z.titel}>
                    <input
                      type="checkbox"
                      checked={z.an}
                      disabled={z.gesperrt}
                      onChange={() => onWechsel(z.schluessel)}
                    />
                    <span>{z.titel}</span>
                  </label>
                  {nach?.(z, i, g)}
                </div>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
