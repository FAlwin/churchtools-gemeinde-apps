import { useState, type ReactNode } from 'react';
import { KachelKnopf } from '@ui/bedienung/KachelKnopf';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { TitelWahl } from '@ui/bedienung/TitelWahl';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { WaehlZeile } from '@ui/bedienung/WaehlZeile';
import { Icon } from '@ui/icons/icons';
import { alterAm } from '@shared/ct/datum';
import { initialenAus } from '@shared/ct/mitglieder';
import { anredeFeld } from '@shared/anmeldung/anrede';
import { offene, ohneFehlende, type Arbeit } from '@shared/anmeldung/einteilung';
import {
  ablegen,
  auswahlUmschalten,
  bindeGruppen,
  binden,
  eingeteilt,
  eingrenzen,
  herausnehmen,
  istBlock,
  kurznamen,
  listen,
  loesen,
  mitBlock,
  mitRahmen,
  nichtBei,
  platzJeGruppe,
  sucheIn,
  zuordnen,
} from '@shared/anmeldung/einteilungSicht';
import { geburtsdatumAn, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { Mitgliederstand } from '@shared/anmeldung/mitgliederstand';
import { nichtDabei } from '@shared/anmeldung/nichtDabei';
import { EinteilungAuswahl } from './EinteilungAuswahl';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { gruppenFarbeAus } from './einteilungFarben';
import { EinteilungListe } from './EinteilungListe';
import type { EinteilungsPerson, GeladeneEinteilung } from './einteilungLaden';
import { EinteilungNichtDabei } from './EinteilungNichtDabei';
import { EinteilungSuche, type Suche } from './EinteilungSuche';
import type { EinteilungsFeld } from './einteilungsFeld';
import { Ablage, ZiehBereich, ZiehZeile } from './EinteilungZiehen';
import styles from './EinteilungReiter.module.scss';

/** `sexId` von ChurchTools. */
const ANREDEN = [
  { sexId: 2, name: 'Mädchen' },
  { sexId: 1, name: 'Jungen' },
];

/**
 * Kopf, Liste links, Gruppen daneben; unten kleben „n gewählt“ und darunter `children` (die Speichern-Leiste). Am Handy
 * immer nur eine von beiden (Alwin, 31.12.2026): Solange jemand gewählt ist, ruht die Speichern-Leiste.
 */
export function EinteilungFlaechen({
  daten,
  arbeit,
  e,
  stichtag,
  mitglieder,
  gesperrt,
  onStand,
  onGruppen,
  onBindeFrage,
  einteilungen,
  onWechsel,
  onDrucken,
  onWeitere,
  children,
}: {
  daten: GeladeneEinteilung;
  arbeit: Arbeit;
  e: OeffentlicheEinstellungen;
  stichtag: string;
  /** Der Stand der Veranstaltung (Warteliste, Absagen) – ohne ihn keine Zeile darüber. */
  mitglieder?: Mitgliederstand & { ohneVerlauf?: true };
  gesperrt: boolean;
  onStand: (stand: Arbeit['jetzt']) => void;
  onGruppen: (fenster: 'gruppen' | 'neu') => void;
  /** „Gehören zusammen“ über Gruppen hinweg: erst fragen, wohin. */
  onBindeFrage: (ids: number[]) => void;
  /** Alle Einteilungen der Veranstaltung – ab der zweiten ist der Titel der Umschalter. */
  einteilungen: EinteilungsFeld[];
  onWechsel: (feld: number) => void;
  onDrucken: () => void;
  /** Fehlt, wenn man keine anlegen darf. */
  onWeitere?: () => void;
  children: ReactNode;
}) {
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [gewaehlt, setGewaehlt] = useState<ReadonlySet<number>>(new Set());
  const [zuletzt, setZuletzt] = useState<number | null>(null);
  const [geoeffnet, setGeoeffnet] = useState<string | null>(null);
  const [suche, setSuche] = useState<Suche | null>(null);
  // Speichern aus der Rückfrage beim Weggehen: Fortschritt und Fehler stehen in der Leiste, sie muss zu sehen sein.
  if (handy && gesperrt && gewaehlt.size) setGewaehlt(new Set());
  const stand = arbeit.jetzt;
  const { personen, rechte } = daten;
  // Wer nicht mehr da ist, ist auch nicht mehr gewählt – und hält keinen Block zusammen.
  const auswahl = new Set(personen.filter((p) => gewaehlt.has(p.id)).map((p) => p.id));
  const sicht = ohneFehlende(stand, new Set(personen.map((p) => p.id)));
  const gruppe = stand.gruppen.find((g) => g.key === geoeffnet) ?? null;
  const { ohne, je } = listen(stand, personen);
  const liste = mitRahmen(sicht, gruppe ? je.get(gruppe.key)! : ohne);
  const platz = platzJeGruppe(stand, personen);
  const zahlen = eingeteilt(stand, personen);
  const kurz = kurznamen(personen);
  const ungespeichert = new Set(offene(arbeit).personen);
  const mitAlter = geburtsdatumAn(e.formular);
  const block = istBlock(sicht, auswahl);
  const knoepfe = anredeFeld(e.formular)
    ? ANREDEN.map((a) => ({
        ...a,
        anzahl: eingrenzen(sicht, personen, a.sexId).length,
      })).filter((k) => k.anzahl > 0)
    : [];
  // Ist die letzte eingeteilt, fällt der Knopf weg – dann gilt er auch nicht mehr.
  const knopf = knoepfe.some((k) => k.sexId === suche?.knopf) ? suche!.knopf : null;
  const treffer = !suche
    ? []
    : suche.begriff.trim()
      ? sucheIn(personen, suche.begriff)
      : knopf === null
        ? []
        : eingrenzen(sicht, personen, knopf);

  const leeren = () => setGewaehlt(new Set());
  const setzen = (key: string | null) => {
    onStand(zuordnen(stand, auswahl, key));
    leeren();
  };
  const suchen = (neu: Suche | null) => {
    setSuche(neu);
    leeren();
  };
  const gezogen = (id: number) => mitBlock(sicht, auswahl.has(id) ? auswahl : [id]);
  const nameVon = (p: EinteilungsPerson) => `${p.vor} ${p.nach}`.trim();

  const zeile = (p: EinteilungsPerson) => {
    const name = nameVon(p);
    const alter = mitAlter && p.geburtstag ? alterAm(p.geburtstag, stichtag) : null;
    const seine = stand.gruppen.find((g) => g.key === stand.zu[p.id]);
    const fehlen = nichtBei(sicht, p.id).map((id) => kurz.get(id));
    return (
      <ZiehZeile key={p.id} person={p.id}>
        <WaehlZeile
          gewaehlt={auswahl.has(p.id)}
          disabled={gesperrt}
          onClick={() => {
            setZuletzt(p.id);
            setGewaehlt((alt) => auswahlUmschalten(stand, alt, p.id));
          }}
          bild={
            <PersonBild name={name} bild={p.bild} initialen={initialenAus(name)} groesse={36} />
          }
          rechts={
            suche ? (
              seine ? (
                <span className={styles.inGruppe}>
                  <span
                    className={styles.punkt}
                    style={{ background: gruppenFarbeAus(seine.farbe).wert }}
                    aria-hidden="true"
                  />
                  {seine.name}
                </span>
              ) : (
                'ohne Gruppe'
              )
            ) : alter === null ? null : (
              `${alter} J.`
            )
          }
          markiert={ungespeichert.has(p.id) ? 'noch nicht gespeichert' : undefined}
        >
          {name}
          {fehlen.length > 0 && (
            <span className={styles.nichtBei}>nicht bei {fehlen.join(', ')}</span>
          )}
        </WaehlZeile>
      </ZiehZeile>
    );
  };

  return (
    <ZiehBereich
      gesperrt={handy || gesperrt}
      bild={(id) => {
        const n = gezogen(id).length;
        const p = personen.find((x) => x.id === id);
        return n > 1 || !p ? `${n} Personen` : nameVon(p);
      }}
      onAblegen={(id, ziel) => {
        const neu = ablegen(stand, gezogen(id), ziel);
        if (!neu) return;
        onStand(neu);
        leeren();
      }}
    >
      <header className={styles.kopf}>
        <TitelWahl
          titel="Einteilung"
          wert={String(daten.feld)}
          // Während gespeichert wird, bleibt man, wo man ist.
          optionen={[
            { wert: String(daten.feld), text: daten.name },
            ...(gesperrt ? [] : einteilungen)
              .filter((x) => x.feld !== daten.feld)
              .map((x) => ({ wert: String(x.feld), text: x.name })),
          ]}
          onWahl={(feld) => onWechsel(Number(feld))}
        />
        <span>
          {zahlen.drin} von {zahlen.von} eingeteilt
        </span>
        <MehrMenue
          handy={handy}
          optionen={[
            {
              label: 'Suchen und eingrenzen',
              symbol: <Icon name="search" size={18} />,
              onClick: () => {
                setGeoeffnet(null);
                suchen({ begriff: '', knopf: null });
              },
            },
            {
              label: 'Gruppen bearbeiten …',
              symbol: <Icon name="people" size={18} />,
              gesperrt,
              onClick: () => onGruppen('gruppen'),
            },
            {
              label: 'Drucken …',
              symbol: <Icon name="drucker" size={18} />,
              gesperrt: gesperrt || !stand.gruppen.length,
              onClick: onDrucken,
            },
            ...(onWeitere
              ? [
                  {
                    label: 'Weitere Einteilung …',
                    symbol: <Icon name="plus" size={18} />,
                    gesperrt,
                    onClick: onWeitere,
                  },
                ]
              : []),
          ]}
        />
      </header>
      {!stand.gruppen.length && (
        <p className={styles.hinweis}>
          {rechte.gruppen
            ? 'Jetzt fehlen noch die Gruppen. Tippt auf „+ Gruppe“ und gebt jeder einen Namen.'
            : KEINE_GRUPPEN}
        </p>
      )}
      <div className={styles.flaechen}>
        <Ablage id="liste" ziel={gruppe?.key ?? null} aus={!!suche} className={styles.liste}>
          {suche ? (
            <EinteilungSuche
              begriff={suche.begriff}
              knopf={knopf}
              knoepfe={knoepfe}
              treffer={treffer}
              zeile={zeile}
              onBegriff={(begriff) => suchen({ ...suche, begriff })}
              onKnopf={(k) => suchen({ ...suche, knopf: k })}
              onSchliessen={() => suchen(null)}
            />
          ) : (
            <>
              <EinteilungListe
                gruppe={gruppe}
                liste={liste}
                zeile={zeile}
                anzahlPersonen={personen.length}
                onZurueck={() => setGeoeffnet(null)}
              />
              {!gruppe && !auswahl.size && mitglieder && (
                <EinteilungNichtDabei wer={nichtDabei(mitglieder, daten.feld)} />
              )}
            </>
          )}
        </Ablage>
        {/* Am Handy stehen die Gruppen über der Suche – dort erst, wenn jemand gewählt ist. */}
        {!(handy && suche && !auswahl.size) && (
          <div className={styles.gruppen}>
            {stand.gruppen.map((g) => {
              const l = je.get(g.key)!;
              const n = l.teilnehmer.length;
              const soll = g.fuer === 'ma' ? null : platz;
              const farbe = gruppenFarbeAus(g.farbe).wert;
              const namen = (p: EinteilungsPerson[]) => p.map((x) => kurz.get(x.id)).join(', ');
              return (
                <Ablage key={g.key} id={`ziel:${g.key}`} ziel={g.key}>
                  <KachelKnopf
                    offen={g.key === gruppe?.key}
                    disabled={gesperrt}
                    onClick={() => {
                      if (auswahl.size) return setzen(g.key);
                      setGeoeffnet(g.key);
                      setSuche(null);
                    }}
                  >
                    <span className={styles.titel}>
                      <span className={styles.punkt} style={{ background: farbe }} />
                      <span className={styles.name}>{g.name}</span>
                      <span className={styles.stand}>
                        <b className={soll !== null && n > soll ? styles.zuViel : undefined}>{n}</b>
                        {soll !== null && ` von ${soll}`}
                      </span>
                    </span>
                    {soll !== null && (
                      <span className={styles.balken} aria-hidden="true">
                        <span
                          className={n > soll ? styles.viel : undefined}
                          style={{
                            width: `${soll ? Math.min(100, (n / soll) * 100) : 0}%`,
                            ...(n > soll ? {} : { background: farbe }),
                          }}
                        />
                      </span>
                    )}
                    {n > 0 && <span className={styles.namen}>{namen(l.teilnehmer)}</span>}
                    {l.leitung.length > 0 && (
                      <span className={styles.namen}>Leitung: {namen(l.leitung)}</span>
                    )}
                  </KachelKnopf>
                </Ablage>
              );
            })}
            {rechte.gruppen && (
              <LeisesPlus label="Gruppe" disabled={gesperrt} onClick={() => onGruppen('neu')} />
            )}
          </div>
        )}
      </div>
      <div className={styles.unten}>
        {auswahl.size > 0 && (
          <EinteilungAuswahl
            handy={handy}
            anzahl={auswahl.size}
            namen={[...auswahl].map((id) => kurz.get(id)!)}
            block={block}
            mitGruppen={stand.gruppen.length > 0}
            gesperrt={gesperrt}
            heraus={
              block && auswahl.size > 2 && zuletzt !== null && auswahl.has(zuletzt)
                ? kurz.get(zuletzt)!
                : null
            }
            onHeraus={() => {
              onStand(herausnehmen(stand, zuletzt!));
              setGewaehlt(new Set([zuletzt!]));
            }}
            onBinden={() => {
              const ids = [...auswahl];
              if (bindeGruppen(sicht, ids).length > 1) onBindeFrage(ids);
              else onStand(binden(stand, ids));
            }}
            onLoesen={() => {
              onStand(loesen(stand, [...auswahl][0]));
              leeren();
            }}
            onRaus={gruppe ? () => setzen(null) : undefined}
            onAufheben={leeren}
          />
        )}
        {(!handy || !auswahl.size) && children}
      </div>
    </ZiehBereich>
  );
}
