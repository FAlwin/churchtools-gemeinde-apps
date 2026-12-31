import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KachelKnopf } from '@ui/bedienung/KachelKnopf';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { SpeicherLeiste } from '@ui/bedienung/SpeicherLeiste';
import { aenderungenText } from '@ui/bedienung/aenderungenText';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { useVerlassenWarnung } from '@ui/bedienung/useVerlassenWarnung';
import { WaehlZeile } from '@ui/bedienung/WaehlZeile';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { alterAm } from '@shared/ct/datum';
import { initialenAus } from '@shared/ct/mitglieder';
import { offene, type Arbeit } from '@shared/anmeldung/einteilung';
import {
  auswahlUmschalten,
  eingeteilt,
  gruppenUebernehmen,
  kurznamen,
  listen,
  platzJeGruppe,
  zuordnen,
} from '@shared/anmeldung/einteilungSicht';
import { geburtsdatumAn, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { gruppenFarbeAus } from './einteilungFarben';
import type { EinteilungsPerson, GeladeneEinteilung } from './einteilungLaden';
import { fehlerText } from './einteilungTexte';
import { GruppenFenster } from './GruppenFenster';
import { useEinteilung, type Ergebnis } from './useEinteilung';
import { ZusammenstossFenster } from './ZusammenstossFenster';
import styles from './EinteilungReiter.module.scss';

/** Damit die Ansicht vor dem Weggehen nachfragen kann. */
export interface Verlassen {
  /** Jemand will weg: fragen. */
  frage: boolean;
  onGeaendert(offen: boolean): void;
  onWeiter(): void;
  onBleiben(): void;
}

interface Props {
  veranstaltung: number;
  feld: number;
  e: OeffentlicheEinstellungen;
  /** Tag, an dem das Alter gilt. */
  stichtag: string;
  onGespeichert: () => void;
  verlassen?: Verlassen;
}

/** **Die Ansicht „Einteilung“** (H4): antippen, Gruppe antippen, speichern. */
export function EinteilungReiter({
  veranstaltung,
  feld,
  e,
  stichtag,
  onGespeichert,
  verlassen,
}: Props) {
  const [fenster, setFenster] = useState<'gruppen' | 'neu' | null>(null);
  const [verwerfenFrage, setVerwerfenFrage] = useState(false);
  const frage = !!verlassen?.frage;
  const einteilung = useEinteilung(veranstaltung, feld, {
    ruht: fenster !== null || verwerfenFrage || frage,
    onGespeichert,
  });
  const { zustand, speichert } = einteilung;
  const anzahl = zustand.art === 'fertig' ? offene(zustand.arbeit).anzahl : 0;
  const offen = anzahl > 0 || speichert;
  useVerlassenWarnung(offen);

  const v = useRef(verlassen);
  const offenRef = useRef(offen);
  useEffect(() => {
    v.current = verlassen;
    offenRef.current = offen;
  });
  useEffect(() => {
    v.current?.onGeaendert(offen);
  }, [offen]);
  useEffect(
    () => () => {
      v.current?.onGeaendert(false);
    },
    [],
  );
  // Gefragt, obwohl nichts offen ist (oder noch geladen wird): gleich weiter, sonst hinge der Wechsel.
  useEffect(() => {
    if (frage && !offenRef.current) v.current?.onWeiter();
  }, [frage]);

  if (zustand.art === 'laedt') return <p role="status">Wird geladen …</p>;
  if (zustand.art === 'fehler')
    return <FehlerKasten fehler={zustand.fehler} onNochmal={einteilung.nochmal} />;

  const { daten, arbeit } = zustand;
  const meldung = !speichert && einteilung.ergebnis && <Meldung ergebnis={einteilung.ergebnis} />;
  return (
    <section className={styles.seite}>
      <Flaechen
        daten={daten}
        arbeit={arbeit}
        e={e}
        stichtag={stichtag}
        gesperrt={speichert}
        onStand={einteilung.aendern}
        onGruppen={setFenster}
      >
        {offen ? (
          <SpeicherLeiste
            anzahl={anzahl}
            speichert={speichert}
            meldung={meldung}
            onRueckgaengig={arbeit.verlauf.length ? einteilung.rueckgaengig : undefined}
            onVerwerfen={() => setVerwerfenFrage(true)}
            onSpeichern={() => void einteilung.speichern()}
            lauf={{ anzeige: einteilung.anzeige, onAnhalten: einteilung.anhalten }}
          />
        ) : (
          meldung
        )}
      </Flaechen>

      {fenster && (
        <GruppenFenster
          arbeit={arbeit}
          anzahl={anzahlJeGruppe(daten, arbeit)}
          darf={daten.rechte.gruppen}
          mitNeuer={fenster === 'neu'}
          onClose={() => setFenster(null)}
          onUebernehmen={(gruppen) => {
            setFenster(null);
            einteilung.aendern(gruppenUebernehmen(arbeit.jetzt, gruppen));
          }}
        />
      )}
      {verwerfenFrage && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message={`${aenderungenText(anzahl)}. Was du geändert hast, geht verloren.`}
          confirmLabel="Verwerfen"
          onCancel={() => setVerwerfenFrage(false)}
          onConfirm={() => {
            setVerwerfenFrage(false);
            einteilung.verwerfen();
          }}
        />
      )}
      {frage && offen && (
        <ConfirmDialog
          title="Änderungen speichern?"
          message={`${aenderungenText(anzahl)}.`}
          cancelLabel="Hier bleiben"
          confirmLabel={speichert ? 'Wird gespeichert …' : 'Speichern'}
          harmlos
          beschaeftigt={speichert}
          onCancel={() => v.current?.onBleiben()}
          zweit={{
            label: 'Verwerfen',
            onClick: () => {
              einteilung.verwerfen();
              v.current?.onWeiter();
            },
          }}
          onConfirm={() =>
            void einteilung
              .speichern()
              .then((alles) => (alles ? v.current?.onWeiter() : v.current?.onBleiben()))
          }
        />
      )}
      {!speichert && !!einteilung.ergebnis?.stoesse.length && (
        <ZusammenstossFenster
          stoesse={einteilung.ergebnis.stoesse}
          gruppen={arbeit.jetzt.gruppen}
          nameVon={einteilung.nameVon}
          onFertig={(meine) => void einteilung.entscheiden(meine)}
        />
      )}
    </section>
  );
}

function anzahlJeGruppe(daten: GeladeneEinteilung, arbeit: Arbeit): Map<string, number> {
  const { je } = listen(arbeit.jetzt, daten.personen);
  return new Map([...je].map(([key, l]) => [key, l.teilnehmer.length + l.leitung.length]));
}

function Meldung({ ergebnis }: { ergebnis: Ergebnis }) {
  const { alles, fehler, weg, nichtGeloescht } = ergebnis;
  if (!alles && fehler === null && !weg.length && !nichtGeloescht.length) return null;
  return (
    <div className={styles.meldung} role={fehler === null ? 'status' : 'alert'}>
      {fehler === null ? alles && <p>Gespeichert.</p> : <p>{fehlerText(fehler)}</p>}
      {weg.map((name, i) => (
        <p key={i}>{name} ist nicht mehr dabei.</p>
      ))}
      {nichtGeloescht.map((name) => (
        <p key={name}>Die Gruppe „{name}“ bleibt stehen, weil inzwischen jemand darin ist.</p>
      ))}
    </div>
  );
}

/**
 * Kopf, Liste links, Gruppen daneben; unten kleben „n gewählt“ und darunter `children` (die Speichern-Leiste). Am Handy
 * immer nur eine von beiden (Alwin, 31.12.2026): Solange jemand gewählt ist, ruht die Speichern-Leiste.
 */
function Flaechen({
  daten,
  arbeit,
  e,
  stichtag,
  gesperrt,
  onStand,
  onGruppen,
  children,
}: {
  daten: GeladeneEinteilung;
  arbeit: Arbeit;
  e: OeffentlicheEinstellungen;
  stichtag: string;
  gesperrt: boolean;
  onStand: (stand: Arbeit['jetzt']) => void;
  onGruppen: (fenster: 'gruppen' | 'neu') => void;
  children: ReactNode;
}) {
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [gewaehlt, setGewaehlt] = useState<ReadonlySet<number>>(new Set());
  const [geoeffnet, setGeoeffnet] = useState<string | null>(null);
  // Speichern aus der Rückfrage beim Weggehen: Fortschritt und Fehler stehen in der Leiste, sie muss zu sehen sein.
  if (handy && gesperrt && gewaehlt.size) setGewaehlt(new Set());
  const stand = arbeit.jetzt;
  const { personen, rechte } = daten;
  // Wer nicht mehr da ist, ist auch nicht mehr gewählt.
  const auswahl = new Set(personen.filter((p) => gewaehlt.has(p.id)).map((p) => p.id));
  const gruppe = stand.gruppen.find((g) => g.key === geoeffnet) ?? null;
  const { ohne, je } = listen(stand, personen);
  const liste = gruppe ? je.get(gruppe.key)! : ohne;
  const platz = platzJeGruppe(stand, personen);
  const zahlen = eingeteilt(stand, personen);
  const kurz = kurznamen(personen);
  const ungespeichert = new Set(offene(arbeit).personen);
  const mitAlter = geburtsdatumAn(e.formular);

  const setzen = (key: string | null) => {
    onStand(zuordnen(stand, auswahl, key));
    setGewaehlt(new Set());
  };

  const zeile = (p: EinteilungsPerson) => {
    const name = `${p.vor} ${p.nach}`.trim();
    const alter = mitAlter && p.geburtstag ? alterAm(p.geburtstag, stichtag) : null;
    return (
      <WaehlZeile
        key={p.id}
        gewaehlt={auswahl.has(p.id)}
        disabled={gesperrt}
        onClick={() => setGewaehlt((alt) => auswahlUmschalten(stand, alt, p.id))}
        bild={<PersonBild name={name} bild={p.bild} initialen={initialenAus(name)} groesse={36} />}
        rechts={alter === null ? null : `${alter} J.`}
        markiert={ungespeichert.has(p.id) ? 'noch nicht gespeichert' : undefined}
      >
        {name}
      </WaehlZeile>
    );
  };

  return (
    <>
      <header className={styles.kopf}>
        <h2>{daten.name}</h2>
        <span>
          {zahlen.drin} von {zahlen.von} eingeteilt
        </span>
        <MehrMenue
          handy={handy}
          optionen={[
            {
              label: 'Gruppen bearbeiten …',
              symbol: <Icon name="people" size={18} />,
              gesperrt,
              onClick: () => onGruppen('gruppen'),
            },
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
        <div className={styles.liste}>
          <div className={styles.listenkopf}>
            {gruppe && (
              <ZeilenKnopf label="Zurück zu „Ohne Gruppe“" onClick={() => setGeoeffnet(null)}>
                <Icon name="chev-left" size={18} />
              </ZeilenKnopf>
            )}
            <h3>{gruppe ? gruppe.name : 'Ohne Gruppe'}</h3>
            <span>{liste.teilnehmer.length}</span>
          </div>
          {liste.teilnehmer.map(zeile)}
          {liste.leitung.length > 0 && <h4 className={styles.leitung}>Leitung</h4>}
          {liste.leitung.map(zeile)}
          {!liste.teilnehmer.length && !liste.leitung.length && (
            <p className={styles.leer}>
              {gruppe
                ? 'Noch niemand in dieser Gruppe.'
                : personen.length
                  ? 'Alle haben eine Gruppe.'
                  : 'Noch ist niemand angemeldet.'}
            </p>
          )}
        </div>
        <div className={styles.gruppen}>
          {stand.gruppen.map((g) => {
            const l = je.get(g.key)!;
            const n = l.teilnehmer.length;
            const soll = g.fuer === 'ma' ? null : platz;
            const farbe = gruppenFarbeAus(g.farbe).wert;
            const namen = (p: EinteilungsPerson[]) => p.map((x) => kurz.get(x.id)).join(', ');
            return (
              <KachelKnopf
                key={g.key}
                offen={g.key === gruppe?.key}
                disabled={gesperrt}
                onClick={() => (auswahl.size ? setzen(g.key) : setGeoeffnet(g.key))}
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
            );
          })}
          {rechte.gruppen && (
            <LeisesPlus label="Gruppe" disabled={gesperrt} onClick={() => onGruppen('neu')} />
          )}
        </div>
      </div>
      <div className={styles.unten}>
        {auswahl.size > 0 && (
          <div className={styles.auswahl}>
            <span role="status">
              {auswahl.size} gewählt{stand.gruppen.length > 0 && ' – jetzt eine Gruppe antippen'}
            </span>
            {gruppe && (
              <FensterKnopf art="zweit" disabled={gesperrt} onClick={() => setzen(null)}>
                Aus der Gruppe nehmen
              </FensterKnopf>
            )}
            <ZeilenKnopf label="Auswahl aufheben" onClick={() => setGewaehlt(new Set())}>
              <Icon name="x" size={16} />
            </ZeilenKnopf>
          </div>
        )}
        {(!handy || !auswahl.size) && children}
      </div>
    </>
  );
}
