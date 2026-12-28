import { useRef, useState } from 'react';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { useLaden } from '@ui/ct/useLaden';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { ladeRollen } from '@ui/einrichtung/traeger';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { RollenWahl, StatusWahl } from '@ui/einrichtung/ZugriffWahl';
import { Sheet } from '@ui/fenster/Sheet';
import { zielName, type RollenJe } from '@shared/ct/einrichtungAuswahl';
import { zielSchluessel } from '@shared/ct/gruppenart';
import { SICHTBAR_KATEGORIE } from '@shared/organigramm/ablagen';
import { zieleAus, ZUGANG_ABLAGEN, type ZugangWahl } from '@shared/organigramm/zugangSoll';
import {
  ladeZugangStand,
  zugangEinrichten,
  zugangPruefen,
  zugangPunkte,
  type ZugangStand,
} from './zugangDaten';
import fenster from './GruppenFenster.module.scss';

export interface ZugangAssistentProps {
  /** `true`: erst fragen, wer Zugang bekommt; `false`: gleich die Vorschau („Beheben …“). */
  fragen: boolean;
  /** Aus der Prüfliste geöffnet („Ändern …“, „Beheben …“). */
  aendern: boolean;
  onSchliessen: (gelaufen: boolean) => void;
}

const titelVon = (aendern: boolean) =>
  aendern ? 'Einrichtung ergänzen' : 'Organigramm einrichten';

/** Der Assistent des Organigramms (ER-5b): liest, wer heute Zugang hat, dann das gemeinsame Fenster. */
export function ZugangAssistent(props: ZugangAssistentProps) {
  const { daten, statt } = useLadenMitWarten((lauf) => lauf.lesen(ladeZugangStand), [], {
    text: 'Wird geladen …',
  });
  if (daten) return <Fragen {...props} daten={daten} />;
  return (
    <Sheet
      title={titelVon(props.aendern)}
      mittel
      knoepfe={null}
      onClose={() => props.onSchliessen(false)}
    >
      {statt}
    </Sheet>
  );
}

function Fragen({
  fragen,
  aendern,
  onSchliessen,
  daten,
}: ZugangAssistentProps & { daten: ZugangStand }) {
  const heute = daten.wahl;
  const [status, setStatus] = useState(heute.status);
  /** Alle gezeigten – auch solche, bei denen (noch) keine Rolle gewählt ist. */
  const [typen, setTypen] = useState(heute.typen);
  const [gruppen, setGruppen] = useState(heute.gruppen);

  // Rollen einer dazugenommenen Gruppe werden einmal geholt und behalten.
  const geholt = useRef<RollenJe>({ ...daten.namen.rollen });
  const gruppenIds = gruppen.map((g) => g.id).join(',');
  const rollenStand = useLaden(async () => {
    for (const id of gruppenIds.split(',').filter(Boolean).map(Number))
      geholt.current[id] ??= await ladeRollen(id);
    return { ...geholt.current };
  }, [gruppenIds]);
  const rollen = rollenStand.stand.art === 'fertig' ? rollenStand.stand.daten : daten.namen.rollen;

  const wahl: ZugangWahl = {
    status,
    typen: typen.filter((g) => g.rollen.length > 0),
    gruppen: gruppen.filter((g) => g.rollen.length > 0),
    weitere: heute.weitere,
  };
  const ziele = new Set(zieleAus(wahl).map(zielSchluessel));
  const name = (z: Parameters<typeof zielName>[1]) =>
    zielName({ ...daten.namen, rollen }, z, heute.gruppen);
  const abgewaehlt = zieleAus(heute).filter((z) => !ziele.has(zielSchluessel(z)));

  const schritt: AssistentSchritt = {
    titel: 'Wer darf das Organigramm öffnen?',
    text: 'Sie sehen es im Menü von ChurchTools. Welche Gruppen und Personen jemand darin sieht, regeln weiter die Rechte in ChurchTools.',
    bereit: rollenStand.stand.art === 'fertig' && ziele.size > 0,
    inhalt: (
      <>
        <StatusWahl
          alle={daten.namen.status}
          vorher={heute.status}
          wahl={status}
          onWahl={setStatus}
        />
        <RollenWahl
          was="Gruppentyp"
          alle={daten.typen}
          vorher={heute.typen}
          wahl={typen}
          rollen={daten.typRollen}
          onWahl={setTypen}
        />
        {typen.length > 0 && (
          <p className={fenster.leise}>
            Eine Rolle am Gruppentyp gilt in jeder Gruppe dieses Typs, auch in künftigen.
          </p>
        )}
        <RollenWahl
          was="Gruppe"
          alle={daten.namen.gruppen}
          vorher={heute.gruppen}
          wahl={gruppen}
          rollen={rollen}
          laedt={rollenStand.stand.art === 'laedt'}
          onWahl={setGruppen}
        >
          {rollenStand.stand.art === 'fehler' && (
            <CenterMessage
              icon="warnung"
              text={rollenStand.stand.fehler.text}
              onRetry={rollenStand.neu}
            />
          )}
        </RollenWahl>
        {heute.weitere.length > 0 && (
          <p className={fenster.leise}>
            Sehen das Organigramm schon heute und werden mit geprüft:{' '}
            {heute.weitere.map(name).join(', ')}.
          </p>
        )}
        {abgewaehlt.length > 0 && (
          <p className={fenster.leise} role="note">
            Abgewählt: {abgewaehlt.map(name).join(', ')}. Der Zugang bleibt in ChurchTools bestehen,
            wegnehmen kannst du ihn nur dort. Bis dahin steht das in der Prüfliste als offen, wenn
            Leserechte fehlen.
          </p>
        )}
      </>
    ),
  };

  return (
    <EinrichtungsFenster
      titel={titelVon(aendern)}
      fertigTitel="Das Organigramm ist eingerichtet"
      ohneAenderung="Es wurde nichts geändert."
      fertigZusatz={
        <p>
          Unter „Einstellungen“ legen Gruppen-Admins fest, was das Organigramm für alle zeigt.
          Weiteren Gruppen-Admins gibst du dafür in ChurchTools an „{SICHTBAR_KATEGORIE.name}“ von
          Hand das Recht, Daten zu erstellen, zu bearbeiten und zu löschen.
        </p>
      }
      fertigKnopf="Fertig"
      schritte={fragen ? [schritt] : []}
      punkte={zugangPunkte(daten, wahl, rollen)}
      ablagen={ZUGANG_ABLAGEN}
      pruefen={zugangPruefen}
      ausfuehren={(p, _abgewaehlt, fertig, _vollstaendig, lauf) =>
        zugangEinrichten(p, fertig, lauf)
      }
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={() => onSchliessen(true)}
    />
  );
}
