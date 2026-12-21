/**
 * „Datei umbenennen“ (31.10.2026, Entwurf „Auswahl, Anzeige & Dateien“, Board 3).
 *
 * **Die Endung steht fest daneben**, nicht im Feld: An ihr erkennt die App die Art der Datei – wer sie wegtippt, hätte
 * aus einem PDF etwas gemacht, das die App nicht mehr anzeigt. Bei einer Version aus dem Editor steht nur ihr Name im
 * Feld; Lied-Titel, „(App)“ und Endung setzt die App selbst.
 *
 * Die Prüfung ist dieselbe Regel, die der Kern vor dem Schreiben anwendet (`umbenennPruefung` → `neuerDateiname`) –
 * das Fenster sagt es nur früher. Was ChurchTools ablehnt (Recht, gleicher Name), steht danach hier im Fenster.
 *
 * **Auch für eine Version aus der Versionsliste** (`version` statt `datei`, „⋯“ im Lied-Menü, 21.12.2026): Dort gibt es
 * keinen Dateieintrag, nur den Namen – die Prüfung ist dieselbe (`versionNamePruefung`). Den künftigen Dateinamen
 * nennt das Fenster dort nicht: Den bildet ChurchTools aus dem Liednamen, und der Titel auf dem Blatt kann ein anderer
 * sein (`{title}` der Datei) – lieber kein Hinweis als ein falscher.
 */
import { useState } from 'react';
import type { ArrangementFileEntry } from '@shared/types/index';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import {
  umbenennPruefung,
  umbenennVorlage,
  versionNamePruefung,
  versionsDateiname,
} from '../utils/dateiVerwaltung';
import feld from '@ui/lied/SongFields.module.scss';
import styles from '@ui/lied/NewSongSheet.module.scss';
import eigen from './DateiUmbenennenFenster.module.scss';

/** Eine Version ohne Dateieintrag (Versionsliste im Lied-Menü): nur ihr Name. */
export interface VersionZumUmbenennen {
  name: string;
}

type Props = Gemeinsam &
  (
    | { datei: ArrangementFileEntry; version?: never }
    | { version: VersionZumUmbenennen; datei?: never }
  );

interface Gemeinsam {
  /** Läuft das Umbenennen gerade? Dann ist das Fenster gesperrt. */
  benennt: boolean;
  /** Was ChurchTools (oder der Kern) abgelehnt hat. */
  fehler: string | null;
  onUmbenennen: (eingabe: string) => void;
  /** X: schließt alles – das Umbenennen UND die Dateien darunter (02.11.2026). */
  onClose: () => void;
  /** „‹“ und „Abbrechen“: zurück zu den Dateien bzw. zur Versionsliste im Lied-Menü. */
  onZurueck: () => void;
}

export function DateiUmbenennenFenster({
  datei,
  version,
  benennt,
  fehler,
  onUmbenennen,
  onClose,
  onZurueck,
}: Props) {
  const vorlage = datei
    ? umbenennVorlage(datei)
    : { basis: version.name, endung: '', versionKey: null };
  const istVersion = !datei || vorlage.versionKey !== null;
  const [eingabe, setEingabe] = useState(vorlage.basis);
  const pruefung = datei
    ? umbenennPruefung(datei, eingabe)
    : versionNamePruefung(version.name, eingabe);
  const bereit = !benennt && pruefung.fehler === null && !pruefung.gleich;
  // Den Prüf-Fehler erst zeigen, wenn man etwas getippt hat – ein Fenster, das beim Öffnen schon schimpft, wäre falsch.
  const hinweis = fehler ?? (pruefung.gleich ? null : pruefung.fehler);
  const dateiname = datei ? versionsDateiname(datei, eingabe) : null;

  return (
    <Sheet
      title={istVersion ? 'Version umbenennen' : 'Datei umbenennen'}
      onClose={onClose}
      zurueck={onZurueck}
      onAbbrechen={onZurueck}
      beschaeftigt={benennt}
      knoepfe={
        <FensterKnopf disabled={!bereit} onClick={() => onUmbenennen(eingabe)}>
          {benennt ? 'Wird umbenannt …' : 'Umbenennen'}
        </FensterKnopf>
      }
    >
      {hinweis && (
        <div className={styles.err} role="alert">
          {hinweis}
        </div>
      )}
      <form
        className={feld.field}
        onSubmit={(e) => {
          e.preventDefault();
          if (bereit) onUmbenennen(eingabe);
        }}
      >
        <label className={feld.label} htmlFor="datei-neuer-name">
          Name
        </label>
        <div className={eigen.zeile}>
          <input
            id="datei-neuer-name"
            className={`${feld.input}${vorlage.endung ? ' ' + eigen.mitEndung : ''}`}
            value={eingabe}
            maxLength={255}
            autoFocus
            disabled={benennt}
            onChange={(e) => setEingabe(e.target.value)}
          />
          {vorlage.endung && <span className={eigen.endung}>{vorlage.endung}</span>}
        </div>
      </form>
      {dateiname && (
        <p className={eigen.dateiname}>
          Datei in ChurchTools: <span>{dateiname}</span>
        </p>
      )}
      <p className={eigen.erklaerung}>
        {istVersion
          ? 'Die Version bekommt den neuen Namen – Tonart, Aussehen und deine Anmerkungen gehen mit. Liedtitel, „(App)“ und die Endung setzt die App selbst.'
          : 'Die Endung bleibt. Der neue Name gilt für alle – in der App und in ChurchTools.'}
      </p>
    </Sheet>
  );
}
