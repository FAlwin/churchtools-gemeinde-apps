import { useState } from 'react';
import { ABLAGEN, rollenZurWahl } from '@shared/musik/einrichtungSoll';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import { Sheet } from '@ui/fenster/Sheet';
import {
  einrichten,
  gruppenName,
  ladeAssistent,
  ladeRollen,
  pruefen,
  punkteFuer,
  type AssistentStand,
  type RollenJe,
  type TeamWahl,
} from '../../services/ctEinrichtung';
import { WeitereRechte } from './WeitereRechte';
import styles from './Einrichtung.module.scss';

interface Props {
  /** Bei welcher Frage es losgeht; `null` = nur die Vorschau („Beheben“). */
  schritt: number | null;
  /** Läuft schon: „Einrichtung ergänzen“. */
  ergaenzen: boolean;
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

const titelVon = (ergaenzen: boolean) =>
  ergaenzen ? 'Einrichtung ergänzen' : 'Musik App einrichten';

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

/** Zwei Fragen, dann die Vorschau (gemeinsames Fenster aller Erweiterungen). */
export function Assistent(props: Props) {
  const { daten, statt } = useLadenMitWarten((lauf) => lauf.lesen(ladeAssistent), [], {
    text: 'Wird geladen …',
  });
  if (daten) return <Fragen {...props} daten={daten} />;
  return (
    <Sheet
      title={titelVon(props.ergaenzen)}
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
  ergaenzen,
  onSchliessen,
  onFertig,
  daten,
}: Props & { daten: AssistentStand }) {
  const [status, setStatus] = useState(daten.auswahl.status);
  const [team, setTeam] = useState<readonly TeamWahl[]>(daten.team);
  const [rollen, setRollen] = useState<RollenJe>(daten.rollen);
  /** Gruppen, deren Rollen sich gerade nicht laden ließen. */
  const [gescheitert, setGescheitert] = useState<ReadonlySet<number>>(new Set());
  const auswahl = { ...daten.auswahl, status };
  const punkte = punkteFuer(daten, status, team, rollen);

  const rollenHolen = (gruppe: number) => {
    setGescheitert((alt) => new Set([...alt].filter((x) => x !== gruppe)));
    ladeRollen(gruppe).then(
      (r) => setRollen((alt) => new Map(alt).set(gruppe, r)),
      () => setGescheitert((alt) => new Set(alt).add(gruppe)),
    );
  };
  const gruppeDazu = (gruppe: number) => {
    setTeam((alt) => [...alt, { gruppe, rollen: [] }]);
    if (!rollen.has(gruppe)) rollenHolen(gruppe);
  };

  // Ein gelöschter Status bleibt sichtbar – sonst ließe er sich nie abwählen.
  const statusListe = [
    ...daten.status,
    ...daten.auswahl.status
      .filter((id) => !daten.status.some((s) => s.id === id))
      .map((id) => ({ id, name: `Status ${id} (nicht mehr zu finden)` })),
  ];
  const freieGruppen = daten.gruppen.filter((g) => !team.some((t) => t.gruppe === g.id));
  const bleibt = ergaenzen && (
    <p className={styles.leise}>
      Wenn du hier etwas abwählst, bleiben die Rechte in ChurchTools bestehen. Wegnehmen kannst du
      sie nur dort.
    </p>
  );

  const fragen: AssistentSchritt[] = [
    {
      titel: 'Wer nutzt die Musik App?',
      text: 'Alle mit diesem Status können die App öffnen.',
      bereit: true,
      inhalt: (
        <>
          {statusListe.map((s) => (
            <WahlZeile
              key={s.id}
              an={status.includes(s.id)}
              onWechsel={(an) => setStatus((alt) => wechsel(alt, s.id, an))}
            >
              {s.name}
            </WahlZeile>
          ))}
          <p className={styles.leise}>
            Musiker wählst du im nächsten Schritt. Sie brauchen hier keinen Haken.
          </p>
          {bleibt}
        </>
      ),
    },
    {
      titel: 'Wer nutzt Team-Notizen?',
      text: 'Diese Personen können ihre Anmerkungen im Liedblatt teilen und die der anderen ansehen. Freiwillig: Ohne Gruppe bleiben Team-Notizen aus.',
      bereit: team.every((t) => rollen.has(t.gruppe)),
      inhalt: (
        <>
          {team.map((t) => (
            <GruppenWahl
              key={t.gruppe}
              name={gruppenName(daten, t.gruppe)}
              wahl={t}
              rollen={rollen.get(t.gruppe)}
              gescheitert={gescheitert.has(t.gruppe)}
              onNochmal={() => rollenHolen(t.gruppe)}
              onRolle={(rolle, an) =>
                setTeam((alt) =>
                  alt.map((x) =>
                    x.gruppe === t.gruppe ? { ...x, rollen: wechsel(x.rollen, rolle, an) } : x,
                  ),
                )
              }
              onWeg={() => setTeam((alt) => alt.filter((x) => x.gruppe !== t.gruppe))}
            />
          ))}
          <label className={styles.auswahl}>
            {team.length > 0 ? 'Weitere Gruppe' : 'Gruppe'}
            <select
              className={styles.feld}
              value=""
              onChange={(e) => e.target.value && gruppeDazu(Number(e.target.value))}
            >
              <option value="">– bitte wählen –</option>
              {freieGruppen.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          {bleibt}
        </>
      ),
    },
  ];

  return (
    <EinrichtungsFenster
      titel={titelVon(ergaenzen)}
      fertigTitel="Die Musik App ist startklar"
      fertigWeg="Einstellungen, Verwaltung"
      fertigZusatz={<WeitereRechte />}
      fertigKnopf="Fertig"
      schritte={schritt === null ? [] : fragen}
      startSchritt={schritt ?? 0}
      punkte={punkte}
      ablagen={ABLAGEN}
      pruefen={(p, lauf) => pruefen(p, daten.auswahl.weggelassen, lauf)}
      ausfuehren={(p, abgewaehlt, fertig, vollstaendig, lauf) =>
        einrichten(auswahl, punkte, p, abgewaehlt, fertig, vollstaendig, lauf)
      }
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={onFertig}
    />
  );
}

/** Eine gewählte Gruppe mit ihren Rollen. */
function GruppenWahl({
  name,
  wahl,
  rollen,
  gescheitert,
  onNochmal,
  onRolle,
  onWeg,
}: {
  name: string;
  wahl: TeamWahl;
  /** `undefined`: lädt noch, `null`: für einen selbst nicht sichtbar. */
  rollen: ReturnType<RollenJe['get']>;
  gescheitert: boolean;
  onNochmal: () => void;
  onRolle: (rolle: number, an: boolean) => void;
  onWeg: () => void;
}) {
  const liste = rollenZurWahl(rollen ?? []);
  // Gespeicherte Rollen, die es nicht mehr gibt, bleiben sichtbar – sonst ließen sie sich nie abwählen.
  const weg = rollen
    ? wahl.rollen
        .filter((id) => !liste.some((r) => r.typRolle === id))
        .map((id) => ({ typRolle: id, name: `Rolle ${id} (nicht mehr zu finden)` }))
    : [];
  return (
    <section className={styles.gruppe} aria-label={name}>
      <div className={styles.gruppenKopf}>
        <b>{name}</b>
        <TextKnopf onClick={onWeg} ariaLabel={`${name} entfernen`}>
          Entfernen
        </TextKnopf>
      </div>
      {rollen === undefined && !gescheitert && (
        <p className={styles.leise}>Rollen werden geladen …</p>
      )}
      {rollen === null && (
        <p className={styles.leise}>
          Die Rollen dieser Gruppe sind für dich nicht sichtbar. Was gespeichert ist, bleibt.
        </p>
      )}
      {gescheitert && (
        <p role="alert" className={styles.fehler}>
          Die Rollen ließen sich gerade nicht laden.{' '}
          <TextKnopf onClick={onNochmal}>Erneut versuchen</TextKnopf>
        </p>
      )}
      {[...liste, ...weg].map((r) => (
        <WahlZeile
          key={r.typRolle}
          an={wahl.rollen.includes(r.typRolle)}
          onWechsel={(an) => onRolle(r.typRolle, an)}
        >
          {r.name}
        </WahlZeile>
      ))}
      {rollen && wahl.rollen.length === 0 && (
        <p className={styles.leise}>Ohne Rolle nutzt aus dieser Gruppe niemand Team-Notizen.</p>
      )}
    </section>
  );
}
