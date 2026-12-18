import { useRef, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { GRENZEN } from '@shared/dienstplan/abfragen';
import {
  PLATZHALTER_BETREFF,
  PLATZHALTER_TEXT,
  STANDARD_BETREFF,
  unbekannteStellen,
} from '@shared/dienstplan/abfrageMail';
import { mailIstStandard } from '@shared/dienstplan/abfragePlan';
import styles from './MailtextFenster.module.scss';

/** Die Platzhalter zum Einfügen – dieselben Namen wie `PLATZHALTER_TEXT`; im Betreff gibt es `{vorname}` nicht. */
const PLATZHALTER = PLATZHALTER_TEXT.map((n) => `{${n}}`);

type Feld = 'betreff' | 'text';

/**
 * **Das Fenster „Mailtext“** (EO-3, Entwurf `erinnerungen-kompakt.html`, Fassung A – nur Felder, keine Vorschau): Betreff und
 * Text der Erinnerungs-Mail, die Platzhalter zum Antippen und die Warnung zu unbekannten Platzhaltern. Löst das Aufklappen
 * „Text ändern“ auf der Seite ab.
 *
 * **Das Fenster arbeitet auf einer Kopie.** „Fertig“ gibt sie zurück (`onFertig`), die Seite legt sie in ihren Entwurf – gespeichert
 * wird wie immer mit der Leiste der Seite. Schließen (X, Esc, Klick daneben) verwirft die Kopie; „Fertig“ ohne Änderung meldet
 * nichts zurück, damit die Seite nicht „ungespeichert“ zeigt.
 *
 * Ein Platzhalter-Knopf fügt an der Stelle ein, an der der Cursor zuletzt stand (Betreff oder Text); war noch nichts angetippt,
 * hängt er ans Ende des Texts. `{vorname}` geht nur in den Text – im Betreff ist der Knopf gesperrt.
 */
export function MailtextFenster({
  betreff: betreffVorher,
  text: textVorher,
  standardText,
  onFertig,
  onClose,
}: {
  betreff: string;
  text: string;
  /** Der Standardtext der gewählten Art – Platzhalter in den leeren Feldern und Ziel von „Auf Standard zurücksetzen“. */
  standardText: string;
  /** Die geänderte Kopie – nur, wenn sich etwas geändert hat. */
  onFertig: (neu: { betreff: string; text: string }) => void;
  onClose: () => void;
}) {
  const [betreff, setBetreff] = useState(betreffVorher);
  const [text, setText] = useState(textVorher);
  const betreffRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  // Wo zuletzt geschrieben wurde; `null` = noch nirgends.
  const [fokus, setFokus] = useState<Feld | null>(null);

  const hinweise = [
    ...unbekannteStellen(betreff, PLATZHALTER_BETREFF).map((s) => `${s} im Betreff`),
    ...unbekannteStellen(text, PLATZHALTER_TEXT).map((s) => `${s} im Text`),
  ];
  const standard = mailIstStandard({ betreff, text });

  const einfuegen = (p: string) => {
    const ziel: Feld = fokus ?? 'text';
    const el = ziel === 'betreff' ? betreffRef.current : textRef.current;
    const alt = ziel === 'betreff' ? betreff : text;
    // Nie angetippt (fokus === null): ans Ende des Texts. Sonst an die Stelle des Cursors (oder die Markierung ersetzen).
    const von = fokus === null ? alt.length : (el?.selectionStart ?? alt.length);
    const bis = fokus === null ? alt.length : (el?.selectionEnd ?? von);
    const neu = alt.slice(0, von) + p + alt.slice(bis);
    if (ziel === 'betreff') setBetreff(neu.slice(0, GRENZEN.betreff));
    else setText(neu.slice(0, GRENZEN.mailText));
    // Der Cursor steht danach hinter dem eingefügten Platzhalter, das Feld hat wieder den Fokus.
    setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(von + p.length, von + p.length);
    }, 0);
  };

  const fertig = () => {
    if (betreff !== betreffVorher || text !== textVorher) onFertig({ betreff, text });
    else onClose();
  };

  return (
    <Sheet
      title="Mailtext"
      onClose={onClose}
      cancelLabel={null}
      mittel
      links={
        standard ? undefined : (
          <TextKnopf
            onClick={() => {
              setBetreff(STANDARD_BETREFF);
              setText(standardText);
            }}
          >
            Auf Standard zurücksetzen
          </TextKnopf>
        )
      }
      knoepfe={<FensterKnopf onClick={fertig}>Fertig</FensterKnopf>}
    >
      <label className={styles.feldName} htmlFor="mailtext-betreff">
        Betreff
      </label>
      <input
        id="mailtext-betreff"
        ref={betreffRef}
        type="text"
        className={styles.feld}
        value={betreff}
        placeholder={STANDARD_BETREFF}
        maxLength={GRENZEN.betreff}
        onFocus={() => setFokus('betreff')}
        onChange={(ev) => setBetreff(ev.target.value)}
      />
      <label className={styles.feldName} htmlFor="mailtext-text">
        Text
      </label>
      <textarea
        id="mailtext-text"
        ref={textRef}
        className={`${styles.feld} ${styles.text}`}
        value={text}
        placeholder={standardText}
        maxLength={GRENZEN.mailText}
        onFocus={() => setFokus('text')}
        onChange={(ev) => setText(ev.target.value)}
      />
      <p className={styles.leise}>Platzhalter – ein Tipp fügt ihn ein:</p>
      <div className={styles.platzhalter} role="group" aria-label="Platzhalter einfügen">
        {PLATZHALTER.map((p) => (
          <TextKnopf
            key={p}
            disabled={p === '{vorname}' && fokus === 'betreff'}
            titel={p === '{vorname}' ? 'Nur im Text, nicht im Betreff' : undefined}
            onClick={() => einfuegen(p)}
          >
            {p}
          </TextKnopf>
        ))}
      </div>
      <p className={styles.leise}>
        Eine Leerzeile macht einen neuen Absatz; der Knopf „Im Dienstplaner eintragen“ steht unter
        dem zweiten Absatz. Im Betreff gibt es {'{vorname}'} nicht.
      </p>
      {hinweise.length > 0 && (
        <p className={styles.warnung} role="status">
          Diesen Platzhalter gibt es nicht: {hinweise.join(', ')}. Er würde so in der Mail stehen.
        </p>
      )}
    </Sheet>
  );
}
