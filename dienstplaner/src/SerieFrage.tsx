import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  SERIE_HINWEIS,
  serienOptionen,
  type AenderungsZeile,
  type SerienInfo,
  type SerienUmfang,
} from '@shared/dienstplan/terminAendern';
import styles from './TerminBearbeitenFenster.module.scss';

/**
 * **„Was soll sich ändern?“ bei einem Serien-Termin** (T3a, Entwurf Variante B, wie „Auswirkungen bestätigen“ in
 * ChurchTools): oben, was sich ändert (alt durchgestrichen → neu), darunter die Wahl „Nur dieser Termin“ (Vorgabe) ·
 * „Dieser und alle folgenden“ (fehlt am ersten Termin) · „Ganze Serie“. Die Rückfrage kommt nur bei Serien und nur, wenn
 * Titel, Datum, Zeit oder Kalender geändert sind. Die Regeln (Optionen, Texte) stehen in `@shared/dienstplan/terminAendern`.
 */
export function SerieFrage({
  tag,
  serie,
  zeilen,
  laeuft,
  fehler,
  onZurueck,
  onAusfuehren,
}: {
  /** Der Tag dieses Termins (`JJJJ-MM-TT`). */
  tag: string;
  serie: SerienInfo;
  zeilen: readonly AenderungsZeile[];
  laeuft: boolean;
  fehler: string | null;
  onZurueck: () => void;
  onAusfuehren: (umfang: SerienUmfang) => void;
}) {
  const [wahl, setWahl] = useState<SerienUmfang>('diese');
  return (
    <Sheet
      title="Was soll sich ändern?"
      onClose={onZurueck}
      cancelLabel="Zurück"
      beschaeftigt={laeuft}
      knoepfe={
        <FensterKnopf disabled={laeuft} onClick={() => onAusfuehren(wahl)}>
          {laeuft ? 'Speichert …' : 'Ausführen'}
        </FensterKnopf>
      }
    >
      <div className={styles.aenderungen}>
        {zeilen.map((z) => (
          <p key={z.label}>
            {z.label}: <del>{z.alt}</del> → <b>{z.neu}</b>
          </p>
        ))}
      </div>
      <fieldset className={styles.wahl} disabled={laeuft} aria-label="Was soll sich ändern?">
        {serienOptionen(tag, serie).map((o) => (
          <label
            key={o.umfang}
            className={`${styles.option}${wahl === o.umfang ? ` ${styles.optionAn}` : ''}`}
          >
            <input
              type="radio"
              name="serienUmfang"
              checked={wahl === o.umfang}
              onChange={() => setWahl(o.umfang)}
            />
            <span>
              <b>{o.titel}</b>
              <small>{o.text}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <p className={styles.hinweis}>{SERIE_HINWEIS}</p>
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}
