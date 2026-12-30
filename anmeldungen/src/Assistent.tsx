import { useRef, useState } from 'react';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { useLaden } from '@ui/ct/useLaden';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { ladeRollen } from '@ui/einrichtung/traeger';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { RollenWahl, StatusWahl } from '@ui/einrichtung/ZugriffWahl';
import { Sheet } from '@ui/fenster/Sheet';
import { zieleAus, type Auswahl } from '@shared/anmeldung/einrichtungSoll';
import { zielName, type GruppenWahl, type RollenJe } from '@shared/ct/einrichtungAuswahl';
import { zielSchluessel } from '@shared/ct/gruppenart';
import { anmeldenVorschlag } from '@shared/anmeldung/anmeldenSoll';
import { mitVorschlag, teamGewaehlt, type TeamZeile } from '@shared/anmeldung/teamSoll';
import { vorgabenVollstaendig, type NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';
import {
  alleAblagen,
  allePunkte,
  einrichten,
  ladeStand,
  pruefen,
  type EinrichtungsStand,
} from './einrichtungDaten';
import { AnmeldenFrage } from './AnmeldenFrage';
import { TeamsFrage } from './TeamsFrage';
import { VorgabenFelder } from './VorgabenFelder';
import f from './Formular.module.scss';

/** Die Fragen des Assistenten – die Prüfliste springt mit „Ändern …“ dorthin. */
export const FRAGE_ZUGRIFF = 0;
export const FRAGE_TEAMS = 1;
export const FRAGE_NEUE_PERSONEN = 2;
export const FRAGE_ANMELDEN = 3;

export interface AssistentProps {
  /** Bei welcher Frage es losgeht; `null` = keine Fragen, nur die Vorschau („Beheben …“). */
  schritt: number | null;
  /** Schon eingerichtet: „Ändern …“ / „Beheben …“. */
  aendern: boolean;
  /** Die Einladung zu ChurchTools ist vorgewählt – wer sie unter „Einstellungen“ einrichten wollte, kommt hierher. */
  einladung?: boolean;
  /** Was der letzte Knopf tut, z. B. „Weiter zur Adresse“. */
  fertigKnopf: string;
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

const titelVon = (aendern: boolean) =>
  aendern ? 'Einrichtung ergänzen' : 'Anmeldungen einrichten';

/** Der Assistent der Anmeldungen (ER-6a): lädt Stammdaten, Gruppen und Gespeichertes, dann das gemeinsame Fenster. */
export function Assistent(props: AssistentProps) {
  const { daten, statt } = useLadenMitWarten((lauf) => lauf.lesen(ladeStand), [], {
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
  schritt,
  aendern,
  einladung: einladungGewollt = false,
  fertigKnopf,
  onSchliessen,
  onFertig,
  daten,
}: AssistentProps & { daten: EinrichtungsStand }) {
  const [status, setStatus] = useState(daten.auswahl.status);
  /** Alle gezeigten Gruppen – auch solche, bei denen (noch) keine Rolle gewählt ist. */
  const [gruppen, setGruppen] = useState<GruppenWahl[]>(daten.auswahl.gruppen);
  const [teamZeilen, setTeamZeilen] = useState<TeamZeile[]>(daten.auswahl.teams);
  const [vorgaben, setVorgaben] = useState<Partial<NeuePersonVorgaben>>(daten.vorgaben);
  const [anmeldenVorher] = useState(
    () => daten.auswahl.anmelden ?? anmeldenVorschlag(daten.anmelden, daten.stammdaten.status),
  );
  const [anmelden, setAnmelden] = useState(anmeldenVorher);
  const [einladung, setEinladung] = useState(daten.auswahl.einladung || einladungGewollt);

  // Rollen einer dazugenommenen Gruppe werden einmal geholt und behalten.
  const geholt = useRef<RollenJe>({ ...daten.namen.rollen });
  const gruppenIds = [...gruppen, ...teamZeilen].map((g) => g.id).join(',');
  const rollenStand = useLaden(async () => {
    for (const id of gruppenIds.split(',').filter(Boolean).map(Number))
      geholt.current[id] ??= await ladeRollen(id);
    return { ...geholt.current };
  }, [gruppenIds]);
  const rollen = rollenStand.stand.art === 'fertig' ? rollenStand.stand.daten : daten.namen.rollen;

  const teams = mitVorschlag(teamZeilen, rollen);
  const auswahl: Auswahl = {
    ...daten.auswahl,
    status,
    gruppen: gruppen.filter((g) => g.rollen.length > 0),
    teams: teams.filter(teamGewaehlt),
    // Der Vorschlag gilt nur, wenn die Frage auch gestellt wird: nicht bei „Beheben …“ und nicht ohne die Erweiterung.
    ...(schritt !== null && daten.anmelden.art !== 'fehlt' && { anmelden }),
    einladung,
  };
  const punkte = allePunkte(daten, auswahl, vorgaben, rollen);

  // Wer die Anmeldungen heute schon sieht, ohne oben gewählt zu sein – bekommt die Rechte an den Ablagen ebenso.
  const gewaehlt = new Set(zieleAus(auswahl).map(zielSchluessel));
  const ausserdem = (daten.traeger ?? []).filter((z) => !gewaehlt.has(zielSchluessel(z)));

  const rollenFehler = rollenStand.stand.art === 'fehler' && (
    <CenterMessage icon="warnung" text={rollenStand.stand.fehler.text} onRetry={rollenStand.neu} />
  );
  const nichtsWeg = aendern && (
    <p className={f.hinweis}>
      Wenn du hier etwas abwählst, bleiben die Rechte in ChurchTools bestehen. Wegnehmen kannst du
      sie nur dort.
    </p>
  );

  const fragen: AssistentSchritt[] = [
    {
      titel: 'Wer arbeitet mit den Anmeldungen?',
      text: 'Sie sehen die Erweiterung im Menü und können Vorlagen und Ansichten speichern. Welche Veranstaltungen jemand bearbeiten darf, kommt als Nächstes.',
      bereit: rollenStand.stand.art === 'fertig' && (gewaehlt.size > 0 || ausserdem.length > 0),
      inhalt: (
        <>
          <StatusWahl
            alle={daten.namen.status}
            vorher={daten.auswahl.status}
            wahl={status}
            onWahl={setStatus}
          />
          <RollenWahl
            was="Gruppe"
            alle={daten.namen.gruppen}
            vorher={daten.auswahl.gruppen}
            wahl={gruppen}
            rollen={rollen}
            laedt={rollenStand.stand.art === 'laedt'}
            onWahl={setGruppen}
          >
            {rollenFehler}
          </RollenWahl>
          {ausserdem.length > 0 && (
            <p className={f.hinweis}>
              Sehen die Anmeldungen schon heute und werden mit geprüft:{' '}
              {ausserdem
                .map((z) => zielName({ ...daten.namen, rollen }, z, auswahl.gruppen))
                .join(', ')}
              .
            </p>
          )}
          {nichtsWeg}
        </>
      ),
    },
    {
      titel: 'Welche Teams bieten Veranstaltungen an?',
      text: 'Jede Veranstaltung gehört zu einem Team, also zu einer Gruppe in ChurchTools. Hier legst du fest, welche Rollen dort was dürfen. Du kannst das auch später machen.',
      bereit: rollenStand.stand.art === 'fertig',
      inhalt: (
        <>
          <TeamsFrage
            gruppen={daten.namen.gruppen}
            kalender={daten.kalender}
            rollen={rollen}
            laedt={rollenStand.stand.art === 'laedt'}
            wahl={teams}
            onWahl={setTeamZeilen}
          >
            {rollenFehler}
          </TeamsFrage>
          {teams.length > 0 && (
            <p className={f.hinweis}>
              Die Erweiterung sehen diese Rollen nur, wenn sie auch bei „Wer arbeitet mit den
              Anmeldungen?“ dabei sind.
            </p>
          )}
          {nichtsWeg}
        </>
      ),
    },
    {
      titel: 'Was bekommen neue Personen?',
      text: 'Wer sich anmeldet und in ChurchTools noch nicht bekannt ist, wird mit diesen Angaben angelegt. Ohne sie nimmt ChurchTools keine Anmeldung an.',
      bereit: vorgabenVollstaendig(vorgaben),
      inhalt: <VorgabenFelder daten={daten.stammdaten} wahl={vorgaben} onWahl={setVorgaben} />,
    },
    {
      titel: 'Wer darf sich mit eigenem Zugang anmelden?',
      text: 'Auf der Seite „Anmelden“ sehen alle mit Zugang zu ChurchTools die offenen Veranstaltungen und melden sich und ihre Familie an. Hier legst du fest, wer die Seite sieht.',
      bereit: true,
      inhalt: (
        <>
          <AnmeldenFrage
            lage={daten.anmelden}
            alleStatus={daten.namen.status}
            vorher={anmeldenVorher}
            status={anmelden}
            onStatus={setAnmelden}
            einladung={einladung}
            eingerichtet={daten.einladungGruppe !== null}
            onEinladung={setEinladung}
          />
          {nichtsWeg}
        </>
      ),
    },
  ];

  return (
    <EinrichtungsFenster
      titel={titelVon(aendern)}
      fertigTitel="Die Grundeinrichtung ist fertig"
      fertigZusatz={
        einladung &&
        daten.einladungGruppe === null &&
        daten.offene?.length !== 0 && (
          <p>
            Den Haken für die Einladung zeigt eine Veranstaltung erst, wenn sie einmal gespeichert
            wurde. Ändere dafür an jeder offenen Veranstaltung eine Kleinigkeit. Welche noch fehlen,
            steht in der Prüfliste.
          </p>
        )
      }
      fertigKnopf={fertigKnopf}
      schritte={schritt === null ? [] : fragen}
      startSchritt={schritt ?? 0}
      punkte={punkte}
      ablagen={alleAblagen(daten)}
      pruefen={(p, lauf) => pruefen(p, daten.auswahl.weggelassen, lauf)}
      ausfuehren={(p, abgewaehlt, fertig, vollstaendig, lauf) =>
        einrichten({
          auswahl,
          punkte: p,
          abgewaehlt,
          bekannt:
            daten.traeger === null || daten.nachweise.art === 'unklar'
              ? null
              : punkte.map((x) => x.id),
          merken: schritt !== null || daten.gespeichert,
          vollstaendig,
          onFertig: fertig,
          lauf,
        })
      }
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={onFertig}
    />
  );
}
