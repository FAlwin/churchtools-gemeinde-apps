import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { ErweiterungsSeite, type SeitenZustand } from '@ui/erweiterung/ErweiterungsSeite';
import { chipsAus, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import { AnmeldeFenster } from './AnmeldeFenster';
import { ladeStart } from './laden';
import { PersonenChips } from './PersonenChips';
import { VeranstaltungenListe } from './VeranstaltungenListe';
import styles from './App.module.scss';

/** Der Text, wenn nichts offen ist – der Link-Weg bleibt (Entscheidung 19.11.2026: Login ist freiwillig). */
export const LEER_TEXT = 'Gerade ist nichts offen – über einen Anmelde-Link geht es wie bisher.';

/**
 * **Die Seite „Anmelden“** (Paket L): oben „Für wen?“ – die Personen, die man anmelden darf –, darunter alle
 * offenen Veranstaltungen der Anmeldungen (ohne vergangene, E111) mit dem Stand je Person. „Anmelden“ öffnet das
 * Fenster (L2, `AnmeldeFenster`); nach einem Abschicken lädt die Seite neu. „Passt zu mir“ und Sortieren kommen in L3.
 *
 * Scheitert das Laden vorübergehend (Netz, 5xx, Bremse), gibt es „Erneut versuchen“ – `useLaden` hält die Zweige
 * auseinander (`fehlerMeldung`), und ein Fehler wird nie zu „Gerade ist nichts offen“.
 */
export function App() {
  const handy = useMedienAbfrage(HANDY_BREITE);
  const { stand, neu } = useLaden(ladeStart, []);
  const [offen, setOffen] = useState<OffeneVeranstaltung | null>(null);

  const zustand: SeitenZustand =
    stand.art === 'fertig'
      ? { art: 'fertig', vorname: stand.daten.ich.vor }
      : stand.art === 'fehler'
        ? { art: 'fehler', fehler: stand.fehler }
        : { art: 'laedt' };
  const liste = stand.art === 'fertig' ? stand.daten.veranstaltungen : [];

  return (
    <ErweiterungsSeite app="Anmelden" handy={handy} zustand={zustand} onNochmal={neu}>
      {liste.length === 0 ? (
        <p className={styles.leer}>{LEER_TEXT}</p>
      ) : (
        <>
          <PersonenChips personen={chipsAus(liste)} />
          <VeranstaltungenListe veranstaltungen={liste} onAnmelden={setOffen} />
        </>
      )}
      {offen && stand.art === 'fertig' && (
        <AnmeldeFenster
          veranstaltung={offen}
          ich={stand.daten.ich}
          gemeinde={stand.daten.gemeinde}
          formularAdresse={stand.daten.formularAdresse}
          onClose={(neuLaden) => {
            setOffen(null);
            // Etiketten aktuell: Nach einem Abschicken (auch einem teilweisen) liest die Seite den Stand neu.
            if (neuLaden) neu();
          }}
        />
      )}
    </ErweiterungsSeite>
  );
}
