import { useState } from 'react';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { Sheet } from '@ui/fenster/Sheet';
import { dienstgruppenKacheln } from '@shared/dienstplan/einrichtungKacheln';
import { mehrAus } from '@shared/dienstplan/einrichtungMehr';
import {
  ablagenFuer,
  FREI_WARNUNG,
  vorschlagFuer,
  type Auswahl,
  type DienstgruppenWahl,
  type GruppenWahl,
} from '@shared/dienstplan/einrichtungSoll';
import {
  allePunkte,
  einrichten,
  ladeStand,
  namenAus,
  pruefen,
  type EinrichtungsStand,
} from './einrichtungDaten';
import { MehrFrage } from './MehrFrage';
import { mehrAnfang, mehrBereit, planendeGruppen } from './mehrWahl';
import type { Start } from './start';
import styles from './Einrichtung.module.scss';

/** Die erste Frage des Assistenten – dort beginnt auch „Ändern …“ in der Prüfliste. */
export const FRAGE_DIENSTGRUPPEN = 0;
/** Nur die freiwillige Frage „Wer darf noch mehr?“ – die ersten drei bleiben unberührt. */
export const FRAGE_MEHR = 'mehr';
/** Bei welcher Frage es losgeht; `null` = keine Fragen, nur die Vorschau („Beheben …“). */
export type Einstieg = number | typeof FRAGE_MEHR | null;

interface Props {
  start: Start;
  schritt: Einstieg;
  /** Schon eingerichtet: „Ändern …“ / „Beheben …“. */
  aendern: boolean;
  /** Was der letzte Knopf tut, z. B. „Planen öffnen“. */
  fertigKnopf: string;
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

const titelVon = (aendern: boolean) =>
  aendern ? 'Einrichtung ergänzen' : 'Dienstplaner einrichten';

/**
 * **Der Assistent des Dienstplaners** (ER-3, Entwurf Variante A): drei Fragen (oder die eine freiwillige), dann eine Vorschau mit jeder Änderung.
 * Geschrieben wird erst nach dem Klick dort.
 */
export function EinrichtungsAssistent(props: Props) {
  const { start, schritt } = props;
  const { daten, statt } = useLadenMitWarten(
    (lauf) => lauf.lesen(() => ladeStand(start, schritt === FRAGE_MEHR)),
    [start, schritt],
    { text: 'Wird geladen …' },
  );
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

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

function Fragen({
  start,
  schritt,
  aendern,
  fertigKnopf,
  onSchliessen,
  onFertig,
  daten,
}: Props & { daten: EinrichtungsStand }) {
  const [wahl, setWahl] = useState<DienstgruppenWahl[]>(daten.auswahl.dienstgruppen);
  const namen = namenAus(daten);
  const rollen = (gruppe: number) => daten.gruppen.get(gruppe)?.rollen ?? [];

  const nurMehr = schritt === FRAGE_MEHR;
  const planende = planendeGruppen(daten);
  const [mehr, setMehr] = useState(() => mehrAnfang(daten.auswahl.mehr, planende, daten.kalender));

  // Nur wer nach „mehr“ gefragt wurde, hat geantwortet – die drei anderen Fragen lassen das Feld, wie es ist (auch fehlend).
  const auswahl: Auswahl = {
    ...daten.auswahl,
    dienstgruppen: wahl,
    ...(nurMehr && { mehr: mehrAus(mehr) }),
  };
  // Immer alle Punkte: Sonst gälte die Einrichtung als fertig, obwohl bei den drei Fragen noch etwas offen ist.
  const punkte = allePunkte(daten, auswahl);

  const dienstgruppeAn = (id: number, gruppen: readonly number[], an: boolean) =>
    setWahl((alt) => {
      const neu = an
        ? [
            ...alt,
            daten.auswahl.dienstgruppen.find((d) => d.id === id) ??
              vorschlagFuer(id, gruppen, rollen),
          ]
        : alt.filter((d) => d.id !== id);
      // Immer in der Reihenfolge der Gemeinde – sonst gälte ein Aus und wieder An als Änderung.
      return daten.dienstgruppen.flatMap((d) => neu.find((x) => x.id === d.id) ?? []);
    });
  const aendereGruppe = (
    dienstgruppe: number,
    gruppe: number,
    f: (g: GruppenWahl) => GruppenWahl,
  ) =>
    setWahl((alt) =>
      alt.map((d) =>
        d.id === dienstgruppe
          ? { ...d, gruppen: d.gruppen.map((g) => (g.id === gruppe ? f(g) : g)) }
          : d,
      ),
    );

  /** Je Dienstgruppe und Gruppe ein Kasten mit den Rollen. */
  const kaesten = (feld: 'mitarbeit' | 'planer') =>
    wahl.map((d) =>
      d.gruppen.length === 0 ? (
        <p key={d.id} className={styles.hinweis}>
          „{namen.dienstgruppe(d.id)}“: Keinem Dienst ist in ChurchTools eine Gruppe zugeordnet.
          Trag sie dort beim Dienst ein, dann kannst du hier Rollen wählen.
        </p>
      ) : (
        d.gruppen.map((g) => (
          <fieldset key={`${d.id}-${g.id}`} className={styles.gruppe}>
            <legend>
              {namen.dienstgruppe(d.id)}: Gruppe „{namen.gruppe(g.id)}“
            </legend>
            {rollen(g.id).length === 0 && (
              <p className={styles.hinweis}>
                Die Rollen dieser Gruppe zeigt dir ChurchTools nicht.
              </p>
            )}
            {rollen(g.id).map((r) => (
              <WahlZeile
                key={r.id}
                an={g[feld].includes(r.id)}
                onWechsel={(an) =>
                  aendereGruppe(d.id, g.id, (x) => ({ ...x, [feld]: wechsel(x[feld], r.id, an) }))
                }
              >
                {r.name}
                {feld === 'planer' && r.leitung && <small>plant in ChurchTools schon</small>}
              </WahlZeile>
            ))}
            {feld === 'mitarbeit' && rollen(g.id).length > 0 && (
              <div className={styles.trenner}>
                <WahlZeile
                  an={g.frei}
                  onWechsel={(frei) => aendereGruppe(d.id, g.id, (x) => ({ ...x, frei }))}
                >
                  Sich selbst in freie Dienste eintragen
                  <small>Nötig, damit jemand eine Vertretung übernehmen kann. {FREI_WARNUNG}</small>
                </WahlZeile>
              </div>
            )}
          </fieldset>
        ))
      ),
    );

  const nurDazu = aendern && (
    <p className={styles.hinweis}>
      Wenn du hier etwas abwählst, bleiben Ablagen und Rechte in ChurchTools bestehen. Wegnehmen
      kannst du sie nur dort.
    </p>
  );

  const fragen: AssistentSchritt[] = [
    {
      titel: 'Wofür plant ihr?',
      text: 'Je Dienstgruppe entsteht eine Ablage für Entwürfe und eine für Antworten.',
      bereit: wahl.length > 0,
      inhalt: (
        <>
          <fieldset className={styles.gruppe}>
            <legend>Dienstgruppen</legend>
            {daten.dienstgruppen.map((d) => (
              <WahlZeile
                key={d.id}
                an={wahl.some((x) => x.id === d.id)}
                onWechsel={(an) => dienstgruppeAn(d.id, d.gruppen, an)}
              >
                {d.name}
              </WahlZeile>
            ))}
          </fieldset>
          {nurDazu}
        </>
      ),
    },
    {
      titel: 'Wer macht mit?',
      text: 'Diese Rollen sehen ihre Dienste und antworten unter „Verfügbarkeit“.',
      bereit: true,
      inhalt: (
        <>
          {kaesten('mitarbeit')}
          {nurDazu}
        </>
      ),
    },
    {
      titel: 'Wer plant?',
      text: 'Diese Rollen sehen auch die Entwürfe und die Personenliste. Wählst du eine Rolle ohne Leitung, bekommt sie zusätzlich das Recht, die Dienste zu besetzen.',
      bereit: true,
      inhalt: (
        <>
          {kaesten('planer')}
          {nurDazu}
        </>
      ),
    },
  ];

  const mehrFrage: AssistentSchritt = {
    titel: 'Wer darf noch mehr?',
    text: 'Alles hier ist freiwillig. Wähle nur, was ihr wirklich braucht.',
    bereit: mehrBereit(mehr, daten.kalender),
    inhalt: (
      <>
        <MehrFrage gruppen={planende} kalender={daten.kalender} wahl={mehr} onWahl={setMehr} />
        {nurDazu}
      </>
    ),
  };

  return (
    <EinrichtungsFenster
      titel={titelVon(aendern)}
      fertigTitel="Dienstplaner ist startklar"
      fertigKnopf={fertigKnopf}
      schritte={nurMehr ? [mehrFrage] : schritt === null ? [] : fragen}
      startSchritt={typeof schritt === 'number' ? schritt : 0}
      punkte={punkte}
      ablagen={ablagenFuer(wahl.map((d) => ({ id: d.id, name: namen.dienstgruppe(d.id) })))}
      kacheln={dienstgruppenKacheln(auswahl, namen)}
      pruefen={(p, lauf) => pruefen(p, daten.auswahl.weggelassen, lauf)}
      ausfuehren={(p, abgewaehlt, fertig, vollstaendig, lauf) =>
        einrichten({
          start,
          auswahl,
          punkte: p,
          abgewaehlt,
          bekannt: punkte.map((x) => x.id),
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
