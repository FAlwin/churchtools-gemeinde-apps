/**
 * **„Anmerkungen übernehmen“** – Fenster aus dem Lied-Menü („Anzeige · Anmerkungen übernehmen ›“) und aus der Meldung
 * nach „Ablauf ändern“ am Original (Alwin, 21.12.2026, Entwurf `anmerkungen-uebernehmen-v1`, Platz A1).
 *
 * Zwei Schritte in EINEM Fenster: erst „Woher?“ (andere Versionen und Darstellungen, Dateien „nur auf diesem Gerät“),
 * dann immer die Rückfrage (entschieden: immer fragen) – Quelle → Ziel, welche Seite wohin, was nicht passt, und nur
 * wenn das Blatt schon Anmerkungen hat die Wahl „Dazulegen | Ersetzen“ (vorausgewählt Dazulegen: nie stillschweigend
 * überschreiben). Rechnen und Kopieren gehören nicht hierher (`useAnmerkungenUebernehmen`).
 */
import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import type { KopierArt } from '../services/annotations';
import styles from './AnmerkungenUebernehmenFenster.module.scss';

/** Eine Quelle, wie das Fenster sie zeigt. */
export interface QuelleZeile {
  id: string;
  titel: string;
  unter: string;
  datei: boolean;
  /** Bei einer Datei: „PDF“ oder „Bild“. */
  dateiArt?: string;
  /** Welche Seite der Quelle auf welche des Blatts geht – 1-basiert für die Anzeige. */
  zuordnung: { von: number; nach: number }[];
  /** Seiten der Quelle ohne Gegenstück im Blatt – 1-basiert. */
  uebrig: number[];
  /** Hat das Blatt auf den betroffenen Seiten schon eigene Anmerkungen? */
  zielBelegt: boolean;
  /** „Nur Text“ ↔ „Akkorde & Text“ (OSN N7d): Die Striche kommen an ihre Stelle im Text, nicht Seite auf Seite. */
  amTeil?: boolean;
}

interface Props {
  /** „Gottesdienst · Akkorde & Text“ – was gerade gezeigt wird. */
  zielName: string;
  zielSeiten: number;
  quellen: QuelleZeile[];
  /** Direkt die Rückfrage zu dieser Quelle (aus der Meldung nach „Ablauf ändern“). */
  start?: string | null;
  /** `false`, solange das Blatt noch aufgebaut wird – dann wartet „Übernehmen“. */
  bereit: boolean;
  uebernehmen: (quelleId: string, art: KopierArt) => Promise<void>;
  onClose: () => void;
  /** „‹“ in der Liste: zurück ins Lied-Menü. Fehlt, wenn das Fenster aus der Meldung kam. */
  zurueck?: () => void;
}

const seitenText = (n: number) => (n === 1 ? '1 Seite' : `${n} Seiten`);

export function AnmerkungenUebernehmenFenster({
  zielName,
  zielSeiten,
  quellen,
  start = null,
  bereit,
  uebernehmen,
  onClose,
  zurueck,
}: Props) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(start);
  const [art, setArt] = useState<KopierArt>('dazu');
  const [laeuft, setLaeuft] = useState(false);
  const quelle = quellen.find((q) => q.id === gewaehlt) ?? null;

  // Aus der Meldung nach „Ablauf ändern“ geöffnet, das Blatt steht aber noch auf dem Original: warten, bis die neue
  // Version gezeigt wird – erst dann ist das Original eine Quelle.
  if (!quelle && start && gewaehlt === start && !bereit) {
    return (
      <Sheet title="Anmerkungen übernehmen" onClose={onClose} knoepfe={null}>
        <p className={styles.hinweis}>Das Blatt wird gerade aufgebaut …</p>
      </Sheet>
    );
  }

  if (!quelle) {
    return (
      <Sheet title="Anmerkungen übernehmen" onClose={onClose} zurueck={zurueck} knoepfe={null}>
        <div className={styles.ziel}>
          Ziel: <b>{zielName}</b> (dieses Blatt, {seitenText(zielSeiten)})
        </div>
        {quellen.length === 0 && (
          <p className={styles.hinweis}>
            Auf keiner anderen Version oder Datei dieses Lieds hast du Anmerkungen.
          </p>
        )}
        {(['version', 'datei'] as const).map((gruppe) => {
          const zeilen = quellen.filter((q) => q.datei === (gruppe === 'datei'));
          if (zeilen.length === 0) return null;
          return (
            <section key={gruppe} aria-label={gruppe === 'datei' ? 'Dateien' : 'Versionen'}>
              <div className={styles.gruppe}>
                {gruppe === 'datei' ? 'Dateien · nur auf diesem Gerät' : 'Versionen'}
              </div>
              {zeilen.map((q) => (
                <KlickZeile
                  key={q.id}
                  className={styles.zeile}
                  onClick={() => {
                    setArt('dazu');
                    setGewaehlt(q.id);
                  }}
                >
                  <span className={styles.name}>
                    {q.titel}
                    <span className={styles.unter}>{q.unter}</span>
                  </span>
                </KlickZeile>
              ))}
            </section>
          );
        })}
        <p className={styles.hinweis}>
          Nur Stellen mit deinen eigenen Anmerkungen stehen hier. Anmerkungen auf Dateien bleiben
          auf dem Gerät, auf dem du sie gemacht hast – übernommen gehen sie mit deinem Konto auf
          alle Geräte. Die Quelle bleibt unverändert.
        </p>
      </Sheet>
    );
  }

  async function los() {
    if (!quelle || laeuft || !bereit) return;
    setLaeuft(true);
    try {
      await uebernehmen(quelle.id, art);
      onClose();
    } finally {
      setLaeuft(false);
    }
  }

  const ersteUebrig = quelle.uebrig[0];
  const letzteUebrig = quelle.uebrig[quelle.uebrig.length - 1];
  return (
    <Sheet
      title="Anmerkungen übernehmen"
      onClose={onClose}
      zurueck={() => setGewaehlt(null)}
      beschaeftigt={laeuft}
      onAbbrechen={() => (start ? onClose() : setGewaehlt(null))}
      knoepfe={
        <FensterKnopf
          // Am Teil können Striche auch von Seiten kommen, die das Blatt nicht hat – sie wandern an ihren Teil.
          disabled={laeuft || !bereit || (!quelle.amTeil && quelle.zuordnung.length === 0)}
          onClick={() => void los()}
        >
          {laeuft ? 'Wird übernommen …' : bereit ? 'Übernehmen' : 'Blatt wird aufgebaut …'}
        </FensterKnopf>
      }
    >
      <div className={styles.ziel}>
        Aus <b>{quelle.titel}</b> ({quelle.datei ? quelle.dateiArt : quelle.unter.split(' · ')[0]})
        <br />
        in <b>{zielName}</b>
      </div>
      {!quelle.amTeil && (
        <div className={styles.seiten} aria-label="Seiten">
          {quelle.zuordnung.map((z) => (
            <span key={z.von}>
              Seite {z.von} → {z.nach}
            </span>
          ))}
          {quelle.uebrig.map((s) => (
            <span key={s} className={styles.weg}>
              Seite {s}
            </span>
          ))}
        </div>
      )}
      {!quelle.amTeil && ersteUebrig !== undefined && (
        <p className={styles.warn}>
          Das Blatt hat nur {seitenText(zielSeiten)}.{' '}
          {quelle.uebrig.length === 1
            ? `Seite ${ersteUebrig} wird nicht übernommen und bleibt in der Quelle.`
            : `Seite ${ersteUebrig}–${letzteUebrig} werden nicht übernommen und bleiben in der Quelle.`}
        </p>
      )}
      {quelle.zielBelegt && (
        <div className={styles.wahl}>
          <p>Auf diesem Blatt hast du schon Anmerkungen.</p>
          <Segment
            value={art}
            onChange={setArt}
            ariaLabel="Vorhandene Anmerkungen"
            options={[
              { value: 'dazu', label: 'Dazulegen' },
              { value: 'ersetzen', label: 'Ersetzen' },
            ]}
          />
          <p className={styles.unter}>
            {art === 'dazu'
              ? 'Deine bleiben, die übernommenen kommen dazu.'
              : quelle.amTeil
                ? 'Deine Anmerkungen auf diesem Blatt werden gelöscht.'
                : 'Deine Anmerkungen auf diesen Seiten werden gelöscht.'}
          </p>
        </div>
      )}
      <p className={styles.hinweis}>
        {quelle.datei
          ? 'Von einer Datei auf das Akkordblatt sitzen die Striche an anderen Stellen. '
          : ''}
        {quelle.amTeil
          ? 'Die Striche kommen an ihre Stelle im Text – an Teil, Zeile und Wort.'
          : 'Danach mit dem Lasso (Anmerken › Lasso) zurechtschieben.'}
      </p>
    </Sheet>
  );
}
