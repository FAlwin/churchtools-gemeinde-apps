import { useState } from 'react';
import { Pruefliste } from '@ui/einrichtung/Pruefliste';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { Sheet } from '@ui/fenster/Sheet';
import { ZUGANG_ABLAGEN } from '@shared/organigramm/zugangSoll';
import { ladeZugangPruefung } from './zugangDaten';
import { ZugangAssistent } from './ZugangAssistent';
import fenster from './GruppenFenster.module.scss';

/** Was der Assistent zuerst zeigt. */
type Assistent = { fragen: boolean };

/**
 * **Die Einrichtung des Organigramms** (ER-5b): Prüfliste und Assistent, immer nur eines der beiden Fenster. Aus der Prüfliste
 * geht es zum Assistenten und danach zurück – dann wird frisch geprüft. `direkt`: gleich der Assistent (Hinweis „Einrichten“).
 */
export function ZugangEinrichtung({
  direkt = false,
  zurueck,
  onGeschrieben,
  onSchliessen,
}: {
  direkt?: boolean;
  /** Zurück zum Fenster, aus dem die Prüfliste aufging. */
  zurueck?: () => void;
  /** Es wurde (vielleicht) etwas geschrieben. */
  onGeschrieben: () => void;
  onSchliessen: () => void;
}) {
  const [assistent, setAssistent] = useState<Assistent | null>(direkt ? { fragen: true } : null);
  if (assistent)
    return (
      <ZugangAssistent
        fragen={assistent.fragen}
        aendern={!direkt}
        onSchliessen={(gelaufen) => {
          if (gelaufen) onGeschrieben();
          if (direkt) onSchliessen();
          else setAssistent(null);
        }}
      />
    );
  return (
    <Sheet title="Einrichtung" mittel knoepfe={null} zurueck={zurueck} onClose={onSchliessen}>
      <ZugangPruefliste onAssistent={(fragen) => setAssistent({ fragen })} />
    </Sheet>
  );
}

/** Die Prüfliste: geprüft wird erst hier, frisch bei jedem Öffnen. Liest nur. */
function ZugangPruefliste({ onAssistent }: { onAssistent: (fragen: boolean) => void }) {
  const { daten, statt, neu } = useLadenMitWarten((lauf) => ladeZugangPruefung(lauf), [], {
    text: 'Wird geprüft …',
    fehlerText: (text) => `Nicht prüfbar: ${text}`,
  });
  if (!daten) return statt;
  const ablage = daten.befunde.filter((b) => b.punkt.art === 'ablage');
  return (
    <Pruefliste
      abschnitte={[
        {
          id: 'ablage',
          titel: 'Ablage',
          text: 'Hier steht, was das Organigramm für alle zeigt.',
          befunde: ablage,
        },
        {
          id: 'zugang',
          titel: 'Wer darf das Organigramm öffnen?',
          text: 'Alle, die „Organigramm sehen“ in ChurchTools heute haben. Fehlt das Leserecht an der Ablage, sieht jemand auch das, was für alle ausgeblendet ist.',
          befunde: daten.befunde.filter((b) => b.punkt.art !== 'ablage'),
          onAendern: () => onAssistent(true),
        },
      ]}
      ablagen={ZUGANG_ABLAGEN}
      onBeheben={() => onAssistent(daten.neu)}
      onNeu={neu}
    >
      <p className={fenster.leise}>
        Rollen, die gerade niemand hat, nennt ChurchTools hier nicht. Sie fehlen dann in dieser
        Liste, auch wenn sie Zugang haben. Hat jemand Zugang, der ihn nicht haben soll, nimmst du
        ihn in ChurchTools weg.
      </p>
      <p className={fenster.leise}>
        „Kinder &amp; Jugend“ hat eine eigene Einrichtung im gleichnamigen Reiter.
      </p>
    </Pruefliste>
  );
}
