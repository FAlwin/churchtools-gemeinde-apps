import { BEITRAG_SPAETER_SATZ, beitragRechteSatz } from '@shared/dienstplan/abfrageBeitrag';
import type { AbfrageBeitragStand } from './useAbfrageBeitrag';
import styles from './AbfrageBeitrag.module.scss';

/** **„Als Beitrag in der Gruppe veröffentlichen“** im Formular „Abfrage starten“ (Bauplan Z5). Nur die Anzeige. */
export function AbfrageBeitrag({ beitrag: b }: { beitrag: AbfrageBeitragStand }) {
  if (!b.da) return null;
  if (b.fehlgeschlagen)
    return (
      <p className={styles.satz}>
        Ob du Beiträge schreiben darfst, lässt sich gerade nicht prüfen.
      </p>
    );
  // Noch nicht geprüft: nichts – das Fenster wartet nur, wenn der Haken schon gesetzt war.
  if (b.gruppen === null) return b.fehler ? <p className={styles.satz}>{b.fehler}</p> : null;
  const rechte = beitragRechteSatz(b.gruppen);
  if (b.moeglich.length === 0) return <p className={styles.satz}>{rechte}</p>;
  if (!b.sofort) return <p className={styles.satz}>{BEITRAG_SPAETER_SATZ}</p>;
  return (
    <div className={styles.block}>
      <label className={styles.haken}>
        <input type="checkbox" checked={b.an} onChange={(e) => b.setAn(e.target.checked)} />
        <span>Als Beitrag in der Gruppe veröffentlichen</span>
      </label>
      {b.an && (
        <>
          {b.moeglich.length === 1 ? (
            <p className={styles.satz}>In der Gruppe „{b.moeglich[0].name}“.</p>
          ) : (
            <div className={styles.gruppen} role="group" aria-label="Gruppen für den Beitrag">
              {b.moeglich.map((g) => (
                <label key={g.id} className={styles.haken}>
                  <input
                    type="checkbox"
                    checked={b.istGewaehlt(g.id)}
                    onChange={(e) => b.setGewaehlt(g.id, e.target.checked)}
                  />
                  <span>{g.name}</span>
                </label>
              ))}
            </div>
          )}
          {rechte && <p className={styles.satz}>{rechte}</p>}
          <label className={styles.feldName} htmlFor="abfrage-beitrag-titel">
            Titel
          </label>
          <input
            id="abfrage-beitrag-titel"
            className={styles.feld}
            value={b.titel}
            onChange={(e) => b.setTitel(e.target.value)}
          />
          <label className={styles.feldName} htmlFor="abfrage-beitrag-text">
            Text
          </label>
          <textarea
            id="abfrage-beitrag-text"
            className={styles.feld}
            rows={7}
            value={b.text}
            onChange={(e) => b.setText(e.target.value)}
          />
          {b.fehler && (
            <p className={styles.fehler} role="status">
              {b.fehler}
            </p>
          )}
        </>
      )}
    </div>
  );
}
