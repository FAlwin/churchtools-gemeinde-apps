import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { GruppenKachel } from '@ui/bedienung/GruppenKachel';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { Icon } from '@ui/icons/icons';
import { gruppenFarbe, sichtFarbe } from '@shared/organigramm/farbe';
import { direkteGruppen, type Knoten } from '@shared/organigramm/gruppen';
import { knotenAmPfad, pfadKind, type SichtKnoten } from '@shared/organigramm/ansichten';
import type { SuchErgebnis } from '@shared/organigramm/suche';
import { AnsichtWahl } from '@ui/bedienung/AnsichtWahl';
import { FilterKnopf } from '@ui/bedienung/FilterKnopf';
import { eineWahl, type FilterAbschnitt } from '@ui/bedienung/filterAbschnitt';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { Werkzeugzeile } from '@ui/bedienung/Werkzeugzeile';
import { rollenRang } from '@shared/organigramm/mitglieder';
import {
  gruppenLeitung,
  leitungNachStufe,
  teilbaumPersonen,
  type Mitglied,
  type PersonenGrenze,
  type PersonenWahl,
} from '@shared/organigramm/personen';
import { offenVonGruppe, type Einsaetze } from '@shared/organigramm/einsaetze';
import type { Sichtbarkeit } from '@shared/organigramm/sichtbarkeit';
import type { MitgliederDaten, MitgliederStand } from './ladeMitglieder';
import { SpitzenAuswahl } from './SpitzenAuswahl';
import type { Start } from './start';
import { ANSICHT_NAMEN, BAUM_ANSICHTEN, PERSONEN_WAHL, type BaumAnsicht } from './auswahl';
import { nurLeitungAus, personenInhalt, type RollenFilter } from './kastenPersonen';
import { stufeBand } from './stufeTexte';
import { Liste } from './Liste';
import { Diagramm } from './Diagramm';
import { VerborgeneGruppe } from './VerborgeneGruppe';
import type { Ziel } from './useSprung';
import { mehrfachText } from './messung';
import styles from './Organigramm.module.scss';

const anzahl = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;
const ANSICHTEN = BAUM_ANSICHTEN.map((a) => ({ value: a, label: ANSICHT_NAMEN[a] }));

interface Props {
  start: Start;
  /** `null`, solange die Mitglieder laden. */
  mitglieder: MitgliederDaten | null;
  /** Einsätze und offene Plätze (O3) – `null`, solange sie laden oder wenn sie gerade nicht ladbar sind. */
  einsaetze: Einsaetze | null;
  /** Lesbare Mitglieder je Gruppe – dieselbe Grundlage wie Personen, Hinweise und Präsentation. */
  lesbar: ReadonlyMap<number, readonly Mitglied[]>;
  /** Was Gruppen-Admins für alle ausgeblendet haben (O7b-7). */
  fuerAlle: Sichtbarkeit;
  /** Ließ sich gerade nicht lesen – dann sind alle Gruppen zu sehen, Personen ohne Leitung ohne Namen; mit Hinweis. */
  fuerAlleFehler: false | 'gerade' | 'unlesbar';
  /** Wie viel man von den Personen je Gruppe sehen darf (#915 C) – für Kästchen, Liste und die Leitung auf den Karten. */
  grenze: PersonenGrenze;
  onFuerAlleNochmal: () => void;
  /** Der Baum ohne für alle Ausgeblendetes, große Bereiche zuerst – EINE Rechnung in `App` für Karten, Liste und Fenster. */
  baum: readonly Knoten[];
  /**
   * Die Suche (O10-1): der gefilterte Baum samt Treffern, `null` ohne Suche. Die Karten zeichnen ihn, Liste und Diagramm
   * bekommen ihn über `sicht`; `baum` bleibt der volle (für „Bereich“ und die leere Seite). `sucheBegriff` ist der
   * Begriff ohne Rand – für die Meldung.
   */
  suche: SuchErgebnis | null;
  sucheBegriff: string;
  /** Ansicht, Spitze und was aufgeklappt ist (O7b-2) – liegt in `App`, weil das Gruppenfenster „Hier anfangen“ kann. */
  ansicht: BaumAnsicht;
  onAnsicht: (a: BaumAnsicht) => void;
  /** Personen in Diagramm und Liste (O7b-6) – je Gerät gemerkt, liegt in `App`. */
  personen: PersonenWahl;
  onPersonen: (w: PersonenWahl) => void;
  /** „Welche Rollen“ (#915) – je Gerät gemerkt, liegt in `App`; gilt auch für die Präsentation. */
  rollenFilter: RollenFilter;
  /** Pfad der Spitze – `null` = ganze Gemeinde. Eine verschwundene Spitze setzt `App` zurück. */
  spitze: string | null;
  onSpitze: (pfad: string | null) => void;
  /** Was die Liste zeigt (ab der Spitze, auf- und zugeklappt). */
  sicht: SichtKnoten;
  onUmklappen: (schluessel: string) => void;
  onAlleAuf: () => void;
  onAlleZu: () => void;
  onNachladen: () => void;
  /** `schluessel` ist der Pfad der Stelle, aus der die Gruppe geöffnet wird – das Fenster nennt danach „Auch unter“ (O10-2). */
  onGruppe: (id: number, schluessel: string) => void;
  /** Gruppe → Zahl der Obergruppen (nur ab 2, O10-2): in Liste und Diagramm ein leises „2×“ hinter dem Namen. */
  mehrfach: ReadonlyMap<number, number>;
  /** Ein Sprung „Dorthin“ (O10-2): die Stelle in den Blick bringen und kurz aufblinken lassen; `null` = keiner. */
  ziel: Ziel | null;
  /** Handy-Breite? Dann ist die Werkzeugzeile zweizeilig, Menü und Ansichtswahl kommen als Blatt von unten. */
  handy: boolean;
  /** „Präsentieren“ (Seitenkopf-Knopf von früher, E13: bleibt sichtbar) – bis die Mitglieder geladen sind gesperrt. */
  onPraesentieren: () => void;
  praesentierenGesperrt: boolean;
  /** „PDF / Drucken“ im „⋯“-Menü. */
  onPdf: () => void;
  /** „Neue Gliederung“ im „⋯“-Menü – nur für Gruppen-Admins (R13): öffnet den Plan als eigene Seite. */
  onGliederung?: () => void;
}

/**
 * **Das Organigramm** (Bauplan O2): je Bereich (oberste Gruppe) eine Karte, darin die Gruppen als Zeilen mit
 * Baumlinien – in der Farbe der Gruppe, mit Leitung, Zahl der Personen und den Diensten der Gruppe. Klick auf eine
 * Gruppe → Gruppenfenster.
 */
export function Organigramm({
  start,
  mitglieder,
  einsaetze,
  lesbar,
  fuerAlle,
  fuerAlleFehler,
  grenze,
  onFuerAlleNochmal,
  baum,
  suche,
  sucheBegriff,
  ansicht,
  onAnsicht,
  personen,
  onPersonen,
  rollenFilter,
  spitze,
  onSpitze,
  sicht,
  onUmklappen,
  onAlleAuf,
  onAlleZu,
  onNachladen,
  onGruppe,
  mehrfach,
  ziel,
  handy,
  onPraesentieren,
  praesentierenGesperrt,
  onPdf,
  onGliederung,
}: Props) {
  const rang = useMemo(() => rollenRang(start.rollen), [start.rollen]);
  const farbe = useMemo(() => sichtFarbe(start.typFarben), [start.typFarben]);
  // Was unter dem Namen steht – EINE Regel für Diagramm und Liste. Neu nur, wenn sich Wahl oder Mitglieder ändern: Das
  // Diagramm misst dann alle Kästchen neu.
  const inhalt = useMemo(
    () => personenInhalt(mitglieder, start.rollen, personen, rollenFilter.aus, grenze),
    [mitglieder, personen, start.rollen, rollenFilter.aus, grenze],
  );
  const name = (id: number) => mitglieder?.personen.get(id)?.name ?? '';
  // Karten ab der Spitze: ein Bereich (oder eine Gruppe) allein – sonst alle Bereiche wie bisher. Bei einer Suche nur,
  // was gefunden wurde.
  const zeigt = suche ? suche.baum : baum;
  const spitzenKnoten = spitze === null ? null : knotenAmPfad(zeigt, spitze);
  const karten = spitzenKnoten ? [spitzenKnoten] : zeigt;
  // Treffer hervorgehoben, ihr Weg (die Obergruppen) blass – nur bei einer Suche.
  const markierung = (pfad: string): string | undefined =>
    !suche ? undefined : suche.treffer.has(pfad) ? styles.treffer : styles.weg;
  const gefundenText = (pfad: string) => {
    const namen = suche?.personen.get(pfad);
    return namen?.length ? `Gefunden: ${namen.join(', ')}` : null;
  };
  // „Dorthin“ (O10-2) in Liste und Karten: die Stelle in die Mitte scrollen. Im Diagramm rückt `Diagramm` den Blick.
  const seite = useRef<HTMLDivElement>(null);
  const zielNr = ziel?.nr;
  const zielPfad = ziel?.schluessel;
  useEffect(() => {
    if (zielNr === undefined || zielPfad === undefined) return;
    if (ansicht !== 'liste' && ansicht !== 'karten') return;
    const stelle = seite.current?.querySelector(`[data-stelle="${zielPfad}"]`);
    // jsdom kennt `scrollIntoView` nicht; im Browser liefert es ein Promise – darum ein Rumpf mit `{ }`.
    stelle?.scrollIntoView?.({ block: 'center' });
  }, [zielNr, zielPfad, ansicht]);
  const blinkt = (pfad: string) => (ziel?.schluessel === pfad ? styles.blinkt : undefined);
  const bereichName = spitze === null ? null : (knotenAmPfad(baum, spitze)?.gruppe.name ?? null);

  const fuerAlleText = [
    fuerAlle.typen.length
      ? `${anzahl(fuerAlle.typen.length, 'Gruppentyp', 'Gruppentypen')} (${fuerAlle.typen
          .map((t) => start.typNamen.get(t) ?? `Typ ${t}`)
          .join(', ')})`
      : '',
    fuerAlle.gruppen.length ? anzahl(fuerAlle.gruppen.length, 'Gruppe', 'Gruppen') : '',
    stufeBand(fuerAlle.personen) ?? '',
  ]
    .filter(Boolean)
    .join(' und ');

  const stand = (id: number): MitgliederStand | undefined => mitglieder?.je.get(id);
  const sichtbare = (id: number): readonly Mitglied[] => lesbar.get(id) ?? [];
  // Die Leitung, wie die Grenze der Gruppe sie zeigt (#915 C): mit Namen oder nur gezählt.
  const leitung = (id: number) =>
    leitungNachStufe(
      gruppenLeitung(sichtbare(id), start.rollen, name, rang),
      grenze(id),
      start.rollen,
      name,
    );
  const leitungText = (l: ReturnType<typeof leitung>) =>
    l.namen.length || l.ohneNamen
      ? 'Leitung: ' +
        [...l.namen.map((m) => name(m.personId)), l.ohneNamen].filter(Boolean).join(', ')
      : null;
  const dienste = (id: number) =>
    start.dienste ? [...start.dienste.values()].filter((d) => d.gruppenIds.includes(id)) : [];
  const offen = (id: number) =>
    einsaetze ? offenVonGruppe(start.dienste, einsaetze.offenJeDienst, id) : 0;
  const fehlerZahl = mitglieder
    ? [...mitglieder.je.values()].filter((s) => s.art === 'fehler').length
    : 0;

  const meta = (k: Knoten) => {
    const s = stand(k.gruppe.id);
    if (!mitglieder) return 'Mitglieder werden geladen …';
    if (s?.art === 'verborgen') return 'Mitglieder nicht sichtbar';
    if (s?.art === 'fehler') return 'Mitglieder gerade nicht ladbar';
    const n = sichtbare(k.gruppe.id).length;
    const l = leitung(k.gruppe.id);
    const teile = [n ? anzahl(n, 'Person', 'Personen') : 'keine Mitglieder sichtbar'];
    const lt = leitungText(l);
    if (lt) teile.push(lt);
    return teile.join(' · ');
  };

  const zeile = (k: Knoten, ebene: number, pfad: string): ReactNode => (
    <li key={`${k.gruppe.id}-${ebene}`}>
      {k.verborgen ? (
        // Eine Obergruppe, die man nicht sehen darf (O10-4): grauer Kasten, KEIN Knopf – ihre ID öffnet kein Fenster.
        <div
          data-stelle={pfad}
          className={[styles.verborgenZeile, markierung(pfad), blinkt(pfad)]
            .filter(Boolean)
            .join(' ')}
        >
          <VerborgeneGruppe />
        </div>
      ) : (
        <button
          type="button"
          data-stelle={pfad}
          className={[styles.zeile, markierung(pfad), blinkt(pfad)].filter(Boolean).join(' ')}
          onClick={() => onGruppe(k.gruppe.id, pfad)}
        >
          <GruppenKachel name={k.gruppe.name} farbe={gruppenFarbe(k.gruppe, start.typFarben)} />
          <span className={styles.text}>
            <b>
              {k.gruppe.name}
              {/* Wie in Liste und Diagramm (O10-2): Die Gruppe steht unter mehreren Obergruppen. */}
              {mehrfach.has(k.gruppe.id) && (
                <span
                  className={styles.mehrfach}
                  role="img"
                  aria-label={`steht unter ${mehrfach.get(k.gruppe.id)} Obergruppen`}
                  title={`steht unter ${mehrfach.get(k.gruppe.id)} Obergruppen`}
                >
                  {mehrfachText(mehrfach.get(k.gruppe.id) ?? 0)}
                </span>
              )}
            </b>
            <span className={styles.meta}>{meta(k)}</span>
            {gefundenText(pfad) && <span className={styles.gefunden}>{gefundenText(pfad)}</span>}
          </span>
          <span className={styles.dienste}>
            {dienste(k.gruppe.id).map((d) => (
              <span key={d.id} className={styles.dienst}>
                {d.name}
              </span>
            ))}
            {offen(k.gruppe.id) > 0 && (
              <span className={styles.offen} title="Freie Plätze in den nächsten 3 Monaten">
                {offen(k.gruppe.id)} offen
              </span>
            )}
          </span>
        </button>
      )}
      {k.kinder.length > 0 && (
        <ul className={styles.zeilen}>
          {k.kinder.map((c) => zeile(c, ebene + 1, pfadKind(pfad, c.gruppe.id)))}
        </ul>
      )}
    </li>
  );

  // Personen und Rollen gibt es nur in Diagramm und Liste (O7b-6) – in den Karten stehen sie ohnehin nicht.
  const filter: FilterAbschnitt[] =
    ansicht === 'karten'
      ? []
      : [
          // Vorher „Personen: Aus | Rollen | Alle“ als Umschalter in einer eigenen Zeile (B5/E13) – jetzt Anzeige im Filter.
          eineWahl(
            'Personen',
            PERSONEN_WAHL.map((w) => ({
              wert: w.value,
              text: w.value === 'rollen' ? 'Nur Rollen' : w.label,
            })),
            personen,
            (w) => onPersonen(w as PersonenWahl),
          ),
          // „Welche Rollen“ (#915): Häkchen je Rolle statt eigenem Aufklapp-Feld, nur bei gezeigten Personen.
          ...(personen !== 'aus' && rollenFilter.rollen.length > 0
            ? [
                {
                  titel: 'Welche Rollen',
                  optionen: rollenFilter.rollen.map((r) => ({ wert: r.name, text: r.name })),
                  aus: [...rollenFilter.aus],
                  onAus: (aus: string[]) => rollenFilter.onAus(new Set(aus)),
                  kurz: [
                    { text: 'Alle', onClick: () => rollenFilter.onAus(new Set()) },
                    ...(rollenFilter.rollen.some((r) => r.leitung)
                      ? [
                          {
                            text: 'Nur Leitung',
                            onClick: () => rollenFilter.onAus(nurLeitungAus(rollenFilter.rollen)),
                          },
                        ]
                      : []),
                  ],
                },
              ]
            : []),
        ];

  // Das „⋯“-Menü (R6): was selten ist – Auf- und Zuklappen nur dort, wo es etwas aufzuklappen gibt (nicht in den Karten).
  const mehr: Option[] = [
    ...(ansicht !== 'karten'
      ? [
          {
            label: 'Alle aufklappen',
            symbol: <Icon name="chev-down" size={16} />,
            onClick: onAlleAuf,
          },
          {
            label: 'Alle zuklappen',
            symbol: <Icon name="chev-right" size={16} />,
            onClick: onAlleZu,
          },
        ]
      : []),
    {
      label: 'PDF / Drucken',
      symbol: <Icon name="dokument" size={16} />,
      trenner: ansicht !== 'karten',
      onClick: onPdf,
    },
    ...(onGliederung
      ? [
          {
            label: 'Neue Gliederung',
            symbol: <Icon name="pencil" size={16} />,
            trenner: true,
            onClick: onGliederung,
          },
        ]
      : []),
  ];

  return (
    <div ref={seite} className={styles.seite}>
      <Werkzeugzeile
        handy={handy}
        links={
          <AnsichtWahl
            value={ansicht}
            options={ANSICHTEN}
            onChange={onAnsicht}
            handy={handy}
            alsKnopf
          />
        }
        // Vorher „Anfangen bei“ – jetzt „Bereich: …“ (E13: Alwin verstand nicht, was sich dahinter verbirgt).
        mitte={
          <SpitzenAuswahl
            label="Bereich"
            vorsatz="Bereich"
            baum={baum}
            wert={spitze}
            onWahl={onSpitze}
            feldKlasse={styles.bereichFeld}
          />
        }
        rechts={
          <>
            <FilterKnopf still abschnitte={filter} />
            <KopfKnopf
              label="Präsentieren"
              symbol={<Icon name="play" size={16} />}
              disabled={praesentierenGesperrt}
              onClick={onPraesentieren}
            />
            <MehrMenue optionen={mehr} handy={handy} />
          </>
        }
      />

      {fuerAlleText && (
        <div className={styles.band} role="note">
          Für alle ausgeblendet: {fuerAlleText} – eingestellt von Gruppen-Admins
          {start.rechte.gruppenVerwalten ? ' über „Einstellungen“' : ''}.
        </div>
      )}
      {fuerAlleFehler && (
        <div className={styles.hinweis} role="status">
          {fuerAlleFehler === 'unlesbar'
            ? 'Was das Organigramm für alle zeigt, ist gespeichert, aber diese Fassung der Erweiterung kann es nicht lesen'
            : 'Was das Organigramm für alle zeigt, ließ sich gerade nicht laden'}{' '}
          –{' '}
          {start.rechte.gruppenVerwalten
            ? fuerAlleFehler === 'unlesbar'
              ? 'zu sehen ist alles. Bitte die neueste Fassung installieren oder es unter „Einstellungen“ neu festlegen.'
              : 'zu sehen ist alles.'
            : 'zu sehen sind alle Gruppen, Personen vorsichtshalber ohne Namen (außer in Gruppen, die du leitest).'}
          <button type="button" className={styles.nochmal} onClick={onFuerAlleNochmal}>
            Erneut versuchen
          </button>
        </div>
      )}

      {fehlerZahl > 0 && (
        <div className={styles.hinweis} role="status">
          Bei {anzahl(fehlerZahl, 'Gruppe', 'Gruppen')} ließen sich die Mitglieder gerade nicht
          laden.
          <button type="button" className={styles.nochmal} onClick={onNachladen}>
            Erneut versuchen
          </button>
        </div>
      )}

      {baum.length === 0 && <p className={styles.leer}>Hier ist keine Gruppe zu sehen.</p>}

      {/* Die Personen durchsucht die Suche erst, wenn sie geladen sind – das darf man nicht für „nichts gefunden“ halten. */}
      {suche && !mitglieder && (
        <div className={styles.hinweis} role="status">
          Die Personen werden noch geladen – bisher sind nur die Gruppen durchsucht.
        </div>
      )}
      {suche?.leer && baum.length > 0 && (
        <p className={styles.leer} role="status">
          Nichts gefunden für „{sucheBegriff}“{bereichName ? ` im Bereich „${bereichName}“` : ''}.
        </p>
      )}

      {ansicht === 'liste' && zeigt.length > 0 && (
        <Liste
          suche={suche ?? undefined}
          sicht={sicht}
          onUmklappen={onUmklappen}
          onGruppe={onGruppe}
          farbe={farbe}
          inhalt={inhalt}
          mehrfach={mehrfach}
          blinkt={ziel?.schluessel ?? null}
        />
      )}

      {(ansicht === 'oben' || ansicht === 'links' || ansicht === 'mindmap') && zeigt.length > 0 && (
        <Diagramm
          suche={suche ?? undefined}
          art={ansicht}
          sicht={sicht}
          onUmklappen={onUmklappen}
          onGruppe={onGruppe}
          farbe={farbe}
          personen={{ wahl: personen, inhalt }}
          mehrfach={mehrfach}
          ziel={ziel}
        />
      )}

      {ansicht === 'karten' && (
        <div className={styles.bereiche}>
          {karten.map((b) => {
            const bPfad = spitze !== null && spitzenKnoten ? spitze : String(b.gruppe.id);
            // Die Zahlen im Kopf gelten der ganzen Gruppe, nicht nur dem, was die Suche übrig lässt.
            const voll = suche ? (knotenAmPfad(baum, bPfad) ?? b) : b;
            const l = leitung(b.gruppe.id);
            const verborgenKopf = b.verborgen && (
              <div
                data-stelle={bPfad}
                className={[styles.verborgenKopf, markierung(bPfad), blinkt(bPfad)]
                  .filter(Boolean)
                  .join(' ')}
              >
                <VerborgeneGruppe />
                <span className={styles.meta}>
                  {anzahl(direkteGruppen(voll).length, 'Gruppe', 'Gruppen')}
                </span>
              </div>
            );
            const personen = mitglieder ? teilbaumPersonen(voll, lesbar, name, rang).length : null;
            return (
              <section key={b.gruppe.id} className={styles.karte} aria-label={b.gruppe.name}>
                {verborgenKopf || (
                  <button
                    type="button"
                    data-stelle={bPfad}
                    className={[styles.kopf, markierung(bPfad), blinkt(bPfad)]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => onGruppe(b.gruppe.id, bPfad)}
                  >
                    <GruppenKachel
                      name={b.gruppe.name}
                      farbe={gruppenFarbe(b.gruppe, start.typFarben)}
                      groesse={40}
                    />
                    <span className={styles.text}>
                      <b className={styles.bereichName}>{b.gruppe.name}</b>
                      <span className={styles.meta}>
                        {[
                          direkteGruppen(voll).length
                            ? anzahl(direkteGruppen(voll).length, 'Gruppe', 'Gruppen')
                            : null,
                          personen === null
                            ? null
                            : personen
                              ? anzahl(personen, 'Person', 'Personen')
                              : null,
                          leitungText(l),
                          // Der Bereich selbst nicht lesbar oder gerade nicht ladbar → hier sagen, nicht nur oben.
                          stand(b.gruppe.id)?.art === 'verborgen' ||
                          stand(b.gruppe.id)?.art === 'fehler'
                            ? meta(b)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || meta(b)}
                      </span>
                      {gefundenText(bPfad) && (
                        <span className={styles.gefunden}>{gefundenText(bPfad)}</span>
                      )}
                    </span>
                    <span className={styles.bilder}>
                      {l.namen.map((m) => {
                        const p = mitglieder?.personen.get(m.personId);
                        return p ? (
                          <PersonBild
                            key={p.id}
                            name={p.name}
                            bild={p.bild}
                            initialen={p.initialen}
                          />
                        ) : null;
                      })}
                    </span>
                  </button>
                )}
                {b.kinder.length > 0 ? (
                  <ul className={styles.zeilen}>
                    {b.kinder.map((k) => zeile(k, 1, pfadKind(bPfad, k.gruppe.id)))}
                  </ul>
                ) : suche ? null : (
                  <p className={styles.keine}>Keine Untergruppen.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
