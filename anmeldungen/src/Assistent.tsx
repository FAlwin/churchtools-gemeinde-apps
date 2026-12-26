import { useRef, useState } from 'react';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { useLaden } from '@ui/ct/useLaden';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import { Sheet } from '@ui/fenster/Sheet';
import {
  EINRICHTUNG_KATEGORIEN,
  zieleAus,
  type Auswahl,
  type GruppenWahl,
} from '@shared/anmeldung/einrichtungSoll';
import { zielSchluessel } from '@shared/ct/gruppenart';
import { vorgabenVollstaendig, type NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';
import {
  allePunkte,
  einrichten,
  ladeRollen,
  ladeStand,
  pruefen,
  zielName,
  type Eintrag,
  type EinrichtungsStand,
  type RollenJe,
} from './einrichtungDaten';
import { VorgabenFelder } from './VorgabenFelder';
import f from './Formular.module.scss';

/** Die Fragen des Assistenten – die Prüfliste springt mit „Ändern …“ dorthin. */
export const FRAGE_ZUGRIFF = 0;
export const FRAGE_NEUE_PERSONEN = 1;

export interface AssistentProps {
  /** Bei welcher Frage es losgeht; `null` = keine Fragen, nur die Vorschau („Beheben …“). */
  schritt: number | null;
  /** Schon eingerichtet: „Ändern …“ / „Beheben …“. */
  aendern: boolean;
  /** Was der letzte Knopf tut, z. B. „Weiter zur Adresse“. */
  fertigKnopf: string;
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

const titelVon = (aendern: boolean) =>
  aendern ? 'Einrichtung ergänzen' : 'Anmeldungen einrichten';

/** Der Assistent der Anmeldungen (ER-6a): lädt Stammdaten, Gruppen und Gespeichertes, dann das gemeinsame Fenster. */
export function Assistent(props: AssistentProps) {
  const { stand, neu } = useLaden(() => ladeStand(), []);
  if (stand.art === 'fertig') return <Fragen {...props} daten={stand.daten} />;
  return (
    <Sheet
      title={titelVon(props.aendern)}
      mittel
      knoepfe={null}
      onClose={() => props.onSchliessen(false)}
    >
      {stand.art === 'fehler' ? (
        <CenterMessage icon="warnung" text={stand.fehler.text} onRetry={neu} />
      ) : (
        <CenterMessage loading text="Wird geladen …" />
      )}
    </Sheet>
  );
}

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

/** Nummern, zu denen ChurchTools keinen Namen mehr liefert – sichtbar, sonst ließen sie sich nie abwählen. */
const mitVerschwundenen = (da: readonly Eintrag[], ids: readonly number[], was: string) => [
  ...da,
  ...ids
    .filter((id) => !da.some((x) => x.id === id))
    .map((id) => ({ id, name: `${was} ${id} (nicht mehr zu finden)` })),
];

function Fragen({
  schritt,
  aendern,
  fertigKnopf,
  onSchliessen,
  onFertig,
  daten,
}: AssistentProps & { daten: EinrichtungsStand }) {
  const [status, setStatus] = useState(daten.auswahl.status);
  /** Alle gezeigten Gruppen – auch solche, bei denen (noch) keine Rolle gewählt ist. */
  const [gruppen, setGruppen] = useState<GruppenWahl[]>(daten.auswahl.gruppen);
  const [vorgaben, setVorgaben] = useState<Partial<NeuePersonVorgaben>>(daten.vorgaben);

  // Rollen einer dazugenommenen Gruppe werden einmal geholt und behalten.
  const geholt = useRef<RollenJe>({ ...daten.namen.rollen });
  const gruppenIds = gruppen.map((g) => g.id).join(',');
  const rollenStand = useLaden(async () => {
    for (const id of gruppenIds.split(',').filter(Boolean).map(Number))
      geholt.current[id] ??= await ladeRollen(id);
    return { ...geholt.current };
  }, [gruppenIds]);
  const rollen = rollenStand.stand.art === 'fertig' ? rollenStand.stand.daten : daten.namen.rollen;

  const auswahl: Auswahl = {
    ...daten.auswahl,
    status,
    gruppen: gruppen.filter((g) => g.rollen.length > 0),
  };
  const punkte = allePunkte(daten, auswahl, vorgaben, rollen);

  // Wer die Anmeldungen heute schon sieht, ohne oben gewählt zu sein – bekommt die Rechte an den Ablagen ebenso.
  const gewaehlt = new Set(zieleAus(auswahl).map(zielSchluessel));
  const ausserdem = (daten.traeger ?? []).filter((z) => !gewaehlt.has(zielSchluessel(z)));

  const fragen: AssistentSchritt[] = [
    {
      titel: 'Wer arbeitet mit den Anmeldungen?',
      text: 'Sie sehen die Erweiterung im Menü und können Vorlagen und Ansichten speichern. Welche Veranstaltungen jemand bearbeiten darf, regeln weiter die Rechte im Team.',
      bereit: rollenStand.stand.art === 'fertig' && (gewaehlt.size > 0 || ausserdem.length > 0),
      inhalt: (
        <>
          <fieldset className={f.wahlGruppe}>
            <legend>Nach Status</legend>
            {mitVerschwundenen(daten.namen.status, daten.auswahl.status, 'Status').map((s) => (
              <WahlZeile
                key={s.id}
                an={status.includes(s.id)}
                onWechsel={(an) => setStatus((alt) => wechsel(alt, s.id, an))}
              >
                {s.name}
              </WahlZeile>
            ))}
          </fieldset>
          {gruppen.map((g) => (
            <fieldset key={g.id} className={f.wahlGruppe}>
              <legend>
                {daten.namen.gruppen.find((x) => x.id === g.id)?.name ?? `Gruppe ${g.id}`}
              </legend>
              {rollenStand.stand.art === 'laedt' && !rollen[g.id] && (
                <p className={f.hinweis}>Wird geladen …</p>
              )}
              {rollen[g.id] &&
                mitVerschwundenen(
                  rollen[g.id],
                  daten.auswahl.gruppen.find((x) => x.id === g.id)?.rollen ?? [],
                  'Rolle',
                ).map((r) => (
                  <WahlZeile
                    key={r.id}
                    an={g.rollen.includes(r.id)}
                    onWechsel={(an) =>
                      setGruppen((alt) =>
                        alt.map((x) =>
                          x.id === g.id ? { ...x, rollen: wechsel(x.rollen, r.id, an) } : x,
                        ),
                      )
                    }
                  >
                    {r.name}
                  </WahlZeile>
                ))}
              <TextKnopf
                ariaLabel={`${daten.namen.gruppen.find((x) => x.id === g.id)?.name ?? 'Gruppe'} aus der Auswahl nehmen`}
                onClick={() => setGruppen((alt) => alt.filter((x) => x.id !== g.id))}
              >
                Gruppe aus der Auswahl nehmen
              </TextKnopf>
            </fieldset>
          ))}
          {rollenStand.stand.art === 'fehler' && (
            <CenterMessage
              icon="warnung"
              text={rollenStand.stand.fehler.text}
              onRetry={rollenStand.neu}
            />
          )}
          <label className={f.feld}>
            <span>Nach Gruppe</span>
            <select
              className={f.eingabe}
              value=""
              onChange={(e) => {
                const id = Number(e.target.value);
                if (id) setGruppen((alt) => [...alt, { id, rollen: [] }]);
              }}
            >
              <option value="">Gruppe dazunehmen …</option>
              {daten.namen.gruppen
                .filter((x) => !gruppen.some((g) => g.id === x.id))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
          {ausserdem.length > 0 && (
            <p className={f.hinweis}>
              Sehen die Anmeldungen schon heute und werden mit geprüft:{' '}
              {ausserdem
                .map((z) => zielName({ ...daten.namen, rollen }, z, auswahl.gruppen))
                .join(', ')}
              .
            </p>
          )}
          {aendern && (
            <p className={f.hinweis}>
              Wenn du hier etwas abwählst, bleiben die Rechte in ChurchTools bestehen. Wegnehmen
              kannst du sie nur dort.
            </p>
          )}
        </>
      ),
    },
    {
      titel: 'Was bekommen neue Personen?',
      text: 'Wer sich anmeldet und in ChurchTools noch nicht bekannt ist, wird mit diesen Angaben angelegt. Ohne sie nimmt ChurchTools keine Anmeldung an.',
      bereit: vorgabenVollstaendig(vorgaben),
      inhalt: <VorgabenFelder daten={daten.stammdaten} wahl={vorgaben} onWahl={setVorgaben} />,
    },
  ];

  return (
    <EinrichtungsFenster
      titel={titelVon(aendern)}
      fertigTitel="Die Grundeinrichtung ist fertig"
      fertigKnopf={fertigKnopf}
      schritte={schritt === null ? [] : fragen}
      startSchritt={schritt ?? 0}
      punkte={punkte}
      ablagen={EINRICHTUNG_KATEGORIEN}
      pruefen={(p) => pruefen(p, daten.auswahl.weggelassen)}
      ausfuehren={(p, abgewaehlt, fertig, vollstaendig) =>
        einrichten({
          auswahl,
          punkte: p,
          abgewaehlt,
          bekannt: daten.traeger === null ? null : punkte.map((x) => x.id),
          merken: schritt !== null || daten.gespeichert,
          vollstaendig,
          onFertig: fertig,
        })
      }
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={onFertig}
    />
  );
}
