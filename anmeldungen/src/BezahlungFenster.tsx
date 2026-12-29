import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import {
  DATUM_FEHLT,
  NACHNAME,
  STANDARD_BEZAHLUNG,
  ZWECK_MAX,
  ibanGueltig,
  ibanNormal,
  ibanText,
  pruefeBezahlung,
  verwendungszweck,
  type Bezahlung,
} from '@shared/anmeldung/bezahlung';
import { fristAmProblem } from '@shared/anmeldung/zahlungsziel';
import { zahlartenFuer } from '@shared/anmeldung/zahlung';
import { datumText } from './anzeige';
import { Fehler } from './Bearbeiten';
import { speichereBezahlung } from './bezahlungSpeichern';
import { useSpeichern } from './useSpeichern';
import f from './Formular.module.scss';
import s from './Startseite.module.scss';

/**
 * **Bezahlung** (A4): Konto, Zahlungsfrist (Tage oder festes Datum, `zahlungsziel.ts`), Verwendungszweck. Die IBAN wird
 * beim Tippen geprüft (`ibanGueltig`); gespeichert wird nur, was `pruefeBezahlung` durchlässt.
 */
export function BezahlungFenster({
  id,
  bezahlung,
  kostet,
  schluss,
  zahlarten,
  onClose,
  onGespeichert,
}: {
  id: number;
  bezahlung: Bezahlung;
  /** Kann die Anmeldung etwas kosten (`kannEtwasKosten`)? */
  kostet: boolean;
  /** Letzter Anmeldetag (`YYYY-MM-DD`) – ohne ihn gibt es kein festes Zahlungsziel. */
  schluss: string | null;
  /** Die Zahlarten der Gemeinde (A7-2) – hier nur an- und abwählen. */
  zahlarten: string[];
  onClose: () => void;
  onGespeichert: () => void;
}) {
  const [inhaber, setInhaber] = useState(bezahlung.kontoinhaber);
  const [iban, setIban] = useState(ibanText(bezahlung.iban));
  const [bic, setBic] = useState(bezahlung.bic);
  const [art, setArt] = useState<'tage' | 'datum'>(bezahlung.fristAm ? 'datum' : 'tage');
  // Beim Wechsel zurück auf Tage steht die Vorgabe da, nicht die 0, die mit einem Datum gespeichert ist.
  const [frist, setFrist] = useState(
    String(bezahlung.fristAm ? STANDARD_BEZAHLUNG.fristTage : bezahlung.fristTage),
  );
  const [am, setAm] = useState(bezahlung.fristAm ?? '');
  const [zweck, setZweck] = useState(bezahlung.zweck);
  const [ohne, setOhne] = useState(bezahlung.ohneZahlarten ?? []);
  const { arbeitet, fehler, speichern } = useSpeichern(onGespeichert);

  const neu: Bezahlung = {
    kontoinhaber: inhaber.trim(),
    iban: ibanNormal(iban),
    bic: ibanNormal(bic),
    ...(art === 'datum'
      ? { fristTage: 0, fristAm: am }
      : { fristTage: frist === '' ? -1 : Number(frist) }),
    zweck: zweck.trim(),
    // Nur, was es bei der Gemeinde (noch) gibt – eine entfernte Zahlart der Gemeinde fällt hier mit weg.
    ohneZahlarten: ohne.filter((z) => zahlarten.includes(z)),
  };
  // Ohne Anmeldeschluss gibt es nur diesen einen Grund – „Bitte ein Datum wählen“ dazu hülfe niemandem.
  const ohneSchluss = art === 'datum' && !schluss;
  // Der Grund steht direkt am Datum – unten im Fenster sähe ihn niemand, ohne zu scrollen.
  const ziel = fristAmProblem(neu, schluss) ?? (art === 'datum' && !am ? DATUM_FEHLT : null);
  const gewaehlt = zahlartenFuer(zahlarten, neu.ohneZahlarten ?? []);
  const probleme = [
    ...(ohneSchluss ? [] : pruefeBezahlung(neu)),
    ...(ziel && ziel !== DATUM_FEHLT ? [ziel] : []),
    ...(zahlarten.length > 0 && gewaehlt.length === 0
      ? ['Bitte mindestens eine Zahlart wählen.']
      : []),
  ];

  return (
    <Sheet
      title="Bezahlung"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={probleme.length > 0 || arbeitet}
          onClick={() => speichern(() => speichereBezahlung(id, neu))}
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <p className={f.hinweis}>
        Die Bankverbindung steht im Anmeldeformular und in der Bestätigung – sie ist öffentlich
        lesbar. Bitte nur das Konto der Gemeinde eintragen.
      </p>
      {kostet && !neu.iban && (
        <p className={f.fehler}>Es gibt Preise, aber noch keine Bankverbindung.</p>
      )}
      <label className={f.feld}>
        <span>Kontoinhaber</span>
        <input
          className={f.eingabe}
          value={inhaber}
          maxLength={70}
          autoComplete="off"
          placeholder="z. B. Evangeliumschristen-Gemeinde e.V."
          onChange={(e) => setInhaber(e.target.value)}
        />
      </label>
      <label className={f.feld}>
        <span>IBAN</span>
        <input
          className={f.eingabe}
          value={iban}
          maxLength={42}
          autoComplete="off"
          spellCheck={false}
          placeholder="DE00 0000 0000 0000 0000 00"
          aria-label="IBAN"
          onChange={(e) => setIban(e.target.value)}
        />
        {neu.iban &&
          (ibanGueltig(neu.iban) ? (
            <small className={f.gut}>IBAN stimmt (Prüfziffer passt).</small>
          ) : (
            <small className={f.fehler}>
              Die IBAN stimmt nicht. Bitte Ziffer für Ziffer prüfen.
            </small>
          ))}
      </label>
      <label className={f.feld}>
        <span>BIC (freiwillig)</span>
        <input
          className={f.eingabe}
          value={bic}
          maxLength={11}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setBic(e.target.value)}
        />
      </label>
      <div className={f.feld}>
        <span>Zahlungsfrist</span>
        <Segment
          ariaLabel="Zahlungsfrist"
          value={art}
          onChange={setArt}
          options={[
            { value: 'tage', label: 'Tage' },
            { value: 'datum', label: 'Festes Datum' },
          ]}
        />
      </div>
      {art === 'tage' ? (
        <label className={f.feld}>
          <span>Tage nach der Anmeldung (0 = keine Frist)</span>
          <input
            className={f.eingabe}
            inputMode="numeric"
            value={frist}
            onChange={(e) => setFrist(e.target.value.replace(/\D/g, ''))}
          />
        </label>
      ) : (
        schluss && (
          <label className={f.feld}>
            <span>Zahlen bis zum</span>
            <input
              type="date"
              className={f.eingabe}
              value={am}
              min={schluss}
              onChange={(e) => setAm(e.target.value)}
            />
            <small className={f.hinweis}>
              Frühestens am letzten Anmeldetag ({datumText(schluss)}). Wer später nachrückt, liest
              in der Mail, dass die Überweisung gleich fällig ist.
            </small>
          </label>
        )
      )}
      {ziel && <p className={f.fehler}>{ziel}</p>}
      <label className={f.feld}>
        <span>Verwendungszweck</span>
        <input
          className={f.eingabe}
          value={zweck}
          maxLength={ZWECK_MAX}
          aria-label="Verwendungszweck"
          onChange={(e) => setZweck(e.target.value)}
        />
        <small className={f.hinweis}>
          {NACHNAME} wird durch den Nachnamen ersetzt, z. B. „{verwendungszweck(zweck, 'Müller')}“.
        </small>
      </label>
      <div className={f.feld}>
        <span>Zahlarten bei dieser Veranstaltung</span>
        <div className={s.chips}>
          {zahlarten.map((z) => (
            <button
              key={z}
              type="button"
              className={s.filterChip}
              aria-pressed={!ohne.includes(z)}
              onClick={() => setOhne(ohne.includes(z) ? ohne.filter((x) => x !== z) : [...ohne, z])}
            >
              {ohne.includes(z) ? z : `✓ ${z}`}
            </button>
          ))}
        </div>
        <small className={f.hinweis}>
          Die Liste legt die Gemeinde fest („Einstellungen“). Beim Abhaken von „bezahlt“ stehen nur
          die gewählten zur Wahl.
        </small>
      </div>
      {probleme
        .filter((p) => !p.startsWith('Die IBAN') && p !== ziel)
        .map((p) => (
          <p key={p} className={f.fehler}>
            {p}
          </p>
        ))}
      <Fehler text={fehler} />
    </Sheet>
  );
}
