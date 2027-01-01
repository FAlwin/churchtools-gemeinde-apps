import { useState, type ReactNode } from 'react';
import { AnsichtWahl } from '@ui/bedienung/AnsichtWahl';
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
  passtNicht,
  platzJeGruppe,
  sucheIn,
  zeigt,
  zuordnen,
  type Anzeige,
} from '@shared/anmeldung/einteilungSicht';
import type { MitarbeiterFrage } from '@shared/anmeldung/einteilungMitarbeiter';
import { geburtsdatumAn, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { Mitgliederstand } from '@shared/anmeldung/mitgliederstand';
import { nichtDabei } from '@shared/anmeldung/nichtDabei';
import { EinteilungAuswahl } from './EinteilungAuswahl';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { gruppenFarbeAus } from './einteilungFarben';
import { anzeigeLesen, anzeigeMerken } from './einteilungGemerkt';
import { EinteilungKachel } from './EinteilungKachel';
import type { EinteilungsPerson, GeladeneEinteilung } from './einteilungLaden';
import { EinteilungListe } from './EinteilungListe';
import { EinteilungNichtDabei } from './EinteilungNichtDabei';
import { EinteilungSuche, type Suche } from './EinteilungSuche';
import type { EinteilungsFeld } from './einteilungsFeld';
import { FRAGE_FEHLT } from './einteilungTexte';
import { Ablage, ZiehBereich, ZiehZeile } from './EinteilungZiehen';
import styles from './EinteilungReiter.module.scss';

/** `sexId` von ChurchTools. */
const ANREDEN = [
  { sexId: 2, name: 'Mädchen' },
  { sexId: 1, name: 'Jungen' },
];

const ANZEIGEN: { value: Anzeige; label: string }[] = [
  { value: 'alle', label: 'Alle' },
  { value: 'tn', label: 'Teilnehmer' },
  { value: 'ma', label: 'Mitarbeiter' },
];

/**
 * Kopf, Liste links, Gruppen daneben; unten kleben „n gewählt“ und darunter `children` (die Speichern-Leiste). Am Handy
 * immer nur eine von beiden (Alwin, 31.12.2026): Solange jemand gewählt ist, ruht die Speichern-Leiste.
 */
export function EinteilungFlaechen({
  daten,
  personen,
  fragen,
  arbeit,
  e,
  stichtag,
  mitglieder,
  gesperrt,
  onStand,
  onEinstellungen,
  onBindeFrage,
  einteilungen,
  onWechsel,
  onDrucken,
  onWeitere,
  children,
}: {
  daten: GeladeneEinteilung;
  /** Die Personen daraus, nach Teilnehmern und Mitarbeitern unterschieden. */
  personen: EinteilungsPerson[];
  fragen: MitarbeiterFrage[];
  arbeit: Arbeit;
  e: OeffentlicheEinstellungen;
  stichtag: string;
  /** Der Stand der Veranstaltung (Warteliste, Absagen) – ohne ihn keine Zeile darüber. */
  mitglieder?: Mitgliederstand & { ohneVerlauf?: true };
  gesperrt: boolean;
  onStand: (stand: Arbeit['jetzt']) => void;
  /** Das Fenster „Einstellungen“ – mit `neu` gleich mit einer leeren Gruppe. */
  onEinstellungen: (neu: boolean) => void;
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
  const [gemerkt, setGemerkt] = useState(anzeigeLesen);
  // Speichern aus der Rückfrage beim Weggehen: Fortschritt und Fehler stehen in der Leiste, sie muss zu sehen sein.
  if (handy && gesperrt && gewaehlt.size) setGewaehlt(new Set());
  const stand = arbeit.jetzt;
  const { rechte } = daten;
  // Ohne Mitarbeiter gibt es nichts umzuschalten – „nur Mitarbeiter“ vom letzten Mal zeigte sonst niemanden.
  const mitMa = personen.some((p) => p.mitarbeiter);
  const anzeige = mitMa ? gemerkt : 'alle';
  const nurMa = anzeige === 'ma';
  const gezeigt = personen.filter((p) => zeigt(anzeige, p));
  // Wer nicht mehr da ist, ist auch nicht mehr gewählt – und hält keinen Block zusammen.
  const auswahl = new Set(personen.filter((p) => gewaehlt.has(p.id)).map((p) => p.id));
  const sicht = ohneFehlende(stand, new Set(personen.map((p) => p.id)));
  const gruppe = stand.gruppen.find((g) => g.key === geoeffnet) ?? null;
  const { je } = listen(stand, personen);
  const links = listen(stand, gezeigt);
  const liste = mitRahmen(sicht, gruppe ? links.je.get(gruppe.key)! : links.ohne);
  const platz = platzJeGruppe(stand, personen, nurMa);
  const zahlen = eingeteilt(stand, personen, nurMa);
  const kurz = kurznamen(personen);
  const ungespeichert = new Set(offene(arbeit).personen);
  const mitAlter = geburtsdatumAn(e.formular);
  const block = istBlock(sicht, auswahl);
  const wahl = stand.personen.mitarbeiter;
  const frage = fragen.find((f) => f.feld === wahl?.feld);
  const knoepfe = [
    ...(anredeFeld(e.formular) ? ANREDEN : []).map(({ sexId, name }) => ({
      wert: `sex:${sexId}`,
      name,
      passt: (p: EinteilungsPerson) => !p.mitarbeiter && p.sexId === sexId,
    })),
    ...(frage?.antworten ?? [])
      .filter((a) => wahl!.antworten.includes(a.id))
      .map(({ id, name }) => ({
        wert: `antwort:${id}`,
        // Ein Kästchen hat nur „angekreuzt“, da sagt die Frage mehr.
        name: frage!.antworten.length === 1 ? frage!.frage : name,
        passt: (p: EinteilungsPerson) => !!p.antworten[frage!.feld]?.includes(id),
      })),
  ]
    .map((k) => ({ ...k, leute: eingrenzen(sicht, gezeigt, k.passt) }))
    .map((k) => ({ ...k, anzahl: k.leute.length }))
    // Ist die letzte eingeteilt, fällt der Knopf weg – dann gilt er auch nicht mehr.
    .filter((k) => k.anzahl > 0);
  const knopf = knoepfe.find((k) => k.wert === suche?.knopf);
  const treffer = !suche
    ? []
    : suche.begriff.trim()
      ? sucheIn(personen, suche.begriff)
      : (knopf?.leute ?? []);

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
    const alter =
      mitAlter && !p.mitarbeiter && p.geburtstag ? alterAm(p.geburtstag, stichtag) : null;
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
          {passtNicht(seine, p) && (
            <span className={styles.hinweisKlein}>nicht „nur Mitarbeiter“</span>
          )}
          {fehlen.length > 0 && (
            <span className={styles.hinweisKlein}>nicht bei {fehlen.join(', ')}</span>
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
        {mitMa && (
          <AnsichtWahl
            handy={handy}
            alsKnopf
            ariaLabel="Anzeigen"
            value={anzeige}
            options={ANZEIGEN}
            onChange={(a) => {
              anzeigeMerken(a);
              setGemerkt(a);
              // Wer gewählt ist, soll auch zu sehen sein.
              leeren();
            }}
          />
        )}
        <span>
          {zahlen.drin} von {zahlen.von} {nurMa ? 'Mitarbeitern' : 'Teilnehmern'} eingeteilt
        </span>
        <MehrMenue
          handy={handy}
          optionen={[
            {
              label: 'Einstellungen …',
              symbol: <Icon name="zahnrad" size={18} />,
              gesperrt,
              onClick: () => onEinstellungen(false),
            },
            {
              label: 'Suchen und eingrenzen',
              symbol: <Icon name="search" size={18} />,
              onClick: () => {
                setGeoeffnet(null);
                suchen({ begriff: '', knopf: null });
              },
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
      {wahl && !frage && <p className={styles.hinweis}>{FRAGE_FEHLT}</p>}
      <div className={styles.flaechen}>
        <Ablage id="liste" ziel={gruppe?.key ?? null} aus={!!suche} className={styles.liste}>
          {suche ? (
            <EinteilungSuche
              begriff={suche.begriff}
              knopf={knopf?.wert ?? null}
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
                anzahlPersonen={gezeigt.length}
                anzeige={anzeige}
                onZurueck={() => setGeoeffnet(null)}
              />
              {!gruppe && !nurMa && !auswahl.size && mitglieder && (
                <EinteilungNichtDabei wer={nichtDabei(mitglieder, daten.feld)} />
              )}
            </>
          )}
        </Ablage>
        {/* Am Handy stehen die Gruppen über der Suche – dort erst, wenn jemand gewählt ist. */}
        {!(handy && suche && !auswahl.size) && (
          <div className={styles.gruppen}>
            {stand.gruppen.map((g) => (
              <Ablage key={g.key} id={`ziel:${g.key}`} ziel={g.key}>
                <EinteilungKachel
                  gruppe={g}
                  liste={je.get(g.key)!}
                  platz={platz}
                  anzeige={anzeige}
                  kurz={kurz}
                  offen={g.key === gruppe?.key}
                  gesperrt={gesperrt}
                  onClick={() => {
                    if (auswahl.size) return setzen(g.key);
                    setGeoeffnet(g.key);
                    setSuche(null);
                  }}
                />
              </Ablage>
            ))}
            {rechte.gruppen && (
              <LeisesPlus
                label="Gruppe"
                disabled={gesperrt}
                onClick={() => onEinstellungen(true)}
              />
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
