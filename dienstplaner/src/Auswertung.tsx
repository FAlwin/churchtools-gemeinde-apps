import { useRef, useState, type ReactNode } from 'react';
import { tagMonat } from '@shared/ct/datum';
import { auswertung, type AuswertungPerson } from '@shared/dienstplan/auswertung';
import { gruppenDerDienste, gruppenLage } from '@shared/dienstplan/personenDaten';
import { rasterDienste } from '@shared/dienstplan/personenRaster';
import { gruppenName } from '@shared/dienstplan/plan';
import { statistik } from '@shared/dienstplan/statistik';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { ReiterLeiste, type Reiter } from '@ui/bedienung/ReiterLeiste';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { TitelWahl } from '@ui/bedienung/TitelWahl';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { Icon } from '@ui/icons/icons';
import { AuswertungFenster } from './AuswertungFenster';
import { Schilder, VerfuegbarBalken } from './AuswertungTeile';
import { verfuegbarText, woandersText } from './auswertungTexte';
import type { AntwortenLader } from './ladeAntworten';
import type { PersonenLader } from './ladePersonen';
import { AblaufDauer } from './AblaufDauer';
import { ALLE_GRUPPEN, type AuswertungAnsicht, type AuswertungArt } from './planenAnsicht';
import { schluessel, type Sicht } from './planSicht';
import { Statistik } from './Statistik';
import { usePersonenAntworten } from './usePersonenAntworten';
import { usePersonenDaten } from './usePersonenDaten';
import styles from './Auswertung.module.scss';

type Feld = 'name' | 'anzahl' | 'verfuegbar';

const komma = (n: number) => n.toFixed(1).replace('.', ',');
/** So breit ist der längste Balken neben der Zahl der Einsätze (px). */
const BALKEN = 70;

/** „08.11. · 14.02. (2×) · 21.02. (Entwurf)“ – je Tag einmal. */
function wannText(p: AuswertungPerson): string {
  const tage = [...new Set(p.einsaetze.map((e) => e.spalte.tag))];
  if (tage.length === 0) return '–';
  return tage
    .map((tag) => {
      const hier = p.einsaetze.filter((e) => e.spalte.tag === tag);
      return `${tagMonat(tag)}${hier.length > 1 ? ` (${hier.length}×)` : ''}${hier.every((e) => e.entwurf) ? ' (Entwurf)' : ''}`;
    })
    .join(' · ');
}

interface AuswertungProps {
  sicht: Sicht;
  heute: string;
  handy: boolean;
  ansicht: AuswertungAnsicht;
  onAnsicht: (a: AuswertungAnsicht) => void;
  /** Mitglieder und Abwesenheiten – ohne stehen nur die Eingeteilten da. */
  lader?: PersonenLader;
  antwortenLader?: AntwortenLader;
  /** Erster und letzter Tag des gewählten Zeitraums – für „Dezember ab 16.“ in der Statistik; ohne keine Randhinweise. */
  grenzen?: { von: string; bis: string } | null;
  /** Termin öffnen (aus „Dauer der Ablaufpunkte“). */
  onTermin?: (id: number) => void;
  /** Den Zeitraum auf die letzten 3 Monate stellen – „Dauer der Ablaufpunkte“ bietet es an, solange nichts gelaufen ist. */
  onLetzteMonate?: () => void;
}

/** Was die Überschrift der Auswertung wählt: jede gezeigte Dienstgruppe und „Alle Gruppen zusammen“. */
function optionenAus(gruppen: Sicht['gruppen']) {
  return [
    ...gruppen.map((g) => ({ wert: schluessel(g), text: gruppenName(g) })),
    ...(gruppen.length > 1 ? [{ wert: ALLE_GRUPPEN, text: 'Alle Gruppen zusammen' }] : []),
  ];
}

const ARTEN: Reiter<AuswertungArt>[] = [
  { id: 'dienste', label: 'Dienste', icon: 'people' },
  { id: 'ablauf', label: 'Dauer der Ablaufpunkte', icon: 'clock' },
];

/**
 * **„Auswertung“**: oben die Unterreiter „Dienste · Dauer der Ablaufpunkte“ (Alwin 21.12.2026, Entwurf `dauer-ort-varianten.html`,
 * Variante C – in der Überschrift zwischen den Gruppen war die Dauer schwer zu finden, und ein zweiter Kästchen-Umschalter sähe
 * aus wie der der Ansicht), darunter die Einsätze der Dienstgruppen (`AuswertungDienste`) oder die „Dauer der Ablaufpunkte“ aus
 * dem Live-Verlauf (`AblaufDauer`) – getrennte Bausteine, damit die eine nichts für die andere lädt. Der Zeitraum gilt für beide.
 */
export function Auswertung(props: AuswertungProps) {
  const { sicht, ansicht, onAnsicht } = props;
  return (
    <>
      <ReiterLeiste
        oben
        name="Auswerten"
        reiter={ARTEN}
        aktiv={ansicht.art}
        onWechsel={(art) => onAnsicht({ ...ansicht, art })}
      />
      {ansicht.art === 'ablauf' ? (
        <AblaufDauer
          spalten={sicht.plan.spalten}
          handy={props.handy}
          onTermin={props.onTermin}
          onLetzteMonate={props.onLetzteMonate}
        />
      ) : (
        <AuswertungDienste {...props} />
      )}
    </>
  );
}

/**
 * **„Auswertung“ der Dienstgruppen** (Z6-1, bis 16.12.2026 „Wer wie oft?“; Entwurf `z6-auswertung-v2.html`, Variante A): die Überschrift wählt eine
 * Dienstgruppe oder alle zusammen, darunter je Person Einsätze und Verfügbarkeit **nebeneinander** – ohne Umschalter für
 * Einsätze/Verfügbarkeit (darüber stehen seit 21.12.2026 nur die Unterreiter „Dienste · Dauer der Ablaufpunkte“). Antippen öffnet die Person Termin für Termin.
 *
 * Gerechnet wird in `shared/dienstplan/auswertung.ts`; gefiltert wie Matrix und „Personen“. Was nicht geladen oder nicht sichtbar
 * ist, steht als Hinweis da – nie als „keine Antwort“ oder „nie abwesend“.
 */
function AuswertungDienste({
  sicht,
  heute,
  handy,
  ansicht,
  onAnsicht,
  lader,
  antwortenLader,
  grenzen,
}: AuswertungProps) {
  const { plan, spalten, gruppen } = sicht;
  const [sortiert, setSortiert] = useState<{ feld: Feld; umgekehrt: boolean }>({
    feld: 'name',
    umgekehrt: false,
  });
  const [offen, setOffen] = useState<string | null>(null);
  const statistikRef = useRef<HTMLDivElement>(null);

  // Geladen wird für ALLE gezeigten Gruppen – die Wahl in der Überschrift lädt also nichts neu.
  const dienste = rasterDienste(plan, spalten, gruppen).map((x) => x.zeile.dienst);
  const erste = plan.spalten[0];
  const letzte = plan.spalten[plan.spalten.length - 1];
  const gruppenIds = gruppenDerDienste(dienste);
  const pd = usePersonenDaten(
    lader,
    gruppenIds,
    erste && letzte ? { von: erste.tag, bis: letzte.tag } : null,
  );
  const antw = usePersonenAntworten(antwortenLader, [
    ...new Set(dienste.flatMap((d) => (d.dienstgruppeId === null ? [] : [d.dienstgruppeId]))),
  ]);

  // ── Was gezeigt wird: eine Gruppe – oder alle, die der Filter zeigt. ──
  const optionen = optionenAus(gruppen);
  // Ohne Wahl (oder wenn die gemerkte Gruppe gerade ausgeblendet ist – gemerkt bleibt sie): die erste, die man plant.
  const start = gruppen.find((g) => g.planbar) ?? gruppen[0];
  const wert =
    optionen.find((o) => o.wert === ansicht.gruppe)?.wert ?? (start ? schluessel(start) : '');
  const alle = wert === ALLE_GRUPPEN;
  const gezeigt = alle ? gruppen : gruppen.filter((g) => schluessel(g) === wert);
  const gezeigteIds = gruppenDerDienste(
    rasterDienste(plan, spalten, gezeigt).map((x) => x.zeile.dienst),
  );

  const a = auswertung({
    plan,
    spalten,
    gruppen: gezeigt,
    alle,
    heute,
    daten: pd.daten,
    antworten: antw.antworten,
    personenlisten: sicht.personenlisten,
    entwurf: ansicht.ohneEntwuerfe ? undefined : sicht.entwurf,
    alsTage: ansicht.alsTage,
  });
  const lage = gruppenLage(pd.daten, gezeigteIds);
  // Nach einem Filterwechsel stehen bis zur Antwort die alten Daten da – die neuen Gruppen fehlen darin noch.
  const personenLaden =
    !!lader &&
    gruppenIds.length > 0 &&
    !pd.fehler &&
    !pd.neuFehler &&
    (pd.laedt || gezeigteIds.some((id) => !pd.daten.has(id)));
  const antwortenLaden = !!antwortenLader && antw.laedt;
  const zusagen = a.art === 'zusagen';
  const mitVerfuegbar =
    !!lader &&
    a.kommende > 0 &&
    // Auch nicht, wenn nur EINE Gruppe oder das Neuladen scheiterte: Ihre Leute stünden sonst als „nie abwesend“ da.
    !pd.fehler &&
    !pd.neuFehler &&
    !lage.fehler &&
    !personenLaden &&
    !antwortenLaden &&
    (zusagen || lage.abwesenheit !== 'nichtSichtbar');

  // Die Statistik rechnet aus demselben Ergebnis `a` und denselben Plätzen – keine zweite Zählung (Z6-2b). Die Verteilung
  // braucht alle Mitglieder: Wer nie dran ist, kennt man nur mit ihnen.
  // „Könnte noch“ (Enge Termine) braucht mehr als die Liste: Mitglieder UND Abwesenheiten müssen vollständig und sichtbar sein.
  const koennen =
    mitVerfuegbar && !lage.mitgliederVerborgen && lage.abwesenheit === 'ok'
      ? { daten: pd.daten, antworten: antw.antworten, personenlisten: sicht.personenlisten }
      : null;
  const stat = statistik({
    plan,
    spalten,
    gruppen: gezeigt,
    alle,
    heute,
    auswertung: a,
    entwurf: ansicht.ohneEntwuerfe ? undefined : sicht.entwurf,
    grenzen,
    personenVollstaendig: !!lader && !pd.fehler && !pd.neuFehler && !lage.fehler && !personenLaden,
    rueckmeldungenOk: mitVerfuegbar,
    koennen,
  });

  const personen = a.personen.filter((p) => ansicht.pausierte || !p.ruht);
  const wertVon = (p: AuswertungPerson) =>
    sortiert.feld === 'anzahl'
      ? p.anzahl
      : !p.zahlen
        ? -1
        : zusagen
          ? p.zahlen.ja + p.zahlen.vielleicht
          : p.zahlen.nein;
  // `a.personen` ist alphabetisch, und `sort` ist stabil: Gleichstand bleibt nach Namen geordnet.
  const liste =
    sortiert.feld === 'name'
      ? sortiert.umgekehrt
        ? [...personen].reverse()
        : personen
      : [...personen].sort((x, y) => (wertVon(y) - wertVon(x)) * (sortiert.umgekehrt ? -1 : 1));
  const meiste = Math.max(1, ...personen.map((p) => p.anzahl));
  const aktive = a.personen.filter((p) => !p.ruht).length;
  const einheit = (n: number) =>
    ansicht.alsTage ? (n === 1 ? 'Diensttag' : 'Diensttage') : n === 1 ? 'Einsatz' : 'Einsätze';
  const person = offen === null ? undefined : a.personen.find((p) => p.schluessel === offen);

  const einsatz = (p: AuswertungPerson) => (
    <span className={p.anzahl > 0 ? styles.anzahl : `${styles.anzahl} ${styles.null}`}>
      {p.anzahl}
      <i style={{ width: Math.round((p.anzahl / meiste) * BALKEN) }} />
    </span>
  );
  const jeGruppe = (p: AuswertungPerson) =>
    p.jeGruppe.map((g) => (
      <Etikett key={g.gruppe}>
        {g.gruppe} {g.anzahl}
      </Etikett>
    ));
  const verfuegbar = (p: AuswertungPerson) =>
    !p.zahlen ? (
      <span className={styles.leise}>–</span>
    ) : (
      <>
        {!alle && <VerfuegbarBalken z={p.zahlen} />}
        <small className={styles.leise}>{verfuegbarText(p.zahlen, zusagen)}</small>
      </>
    );
  const spaltenKopf = (feld: Feld, text: string) => {
    const an = sortiert.feld === feld;
    const auf = (feld === 'name') !== sortiert.umgekehrt;
    return (
      <th scope="col" aria-sort={an ? (auf ? 'ascending' : 'descending') : 'none'}>
        <TextKnopf
          kompakt
          onClick={() => setSortiert({ feld, umgekehrt: an && !sortiert.umgekehrt })}
        >
          {text}
          {an && <Icon name={auf ? 'chev-up' : 'chev-down'} size={12} />}
        </TextKnopf>
      </th>
    );
  };

  // Gilt die Verfügbarkeit nur für einen Teil der Termine, steht das dabei – bei einer Gruppe ohne Antworten im selben Satz wie
  // „nicht eingerichtet“ (dort sind es die Abwesenheiten, die nur für kommende Termine zählen), nicht als zweiter darunter.
  const nurKommende = mitVerfuegbar && a.kommende < a.termine;
  const keineAntworten =
    a.kommende > 0 &&
    a.art === 'nichtSichtbar' &&
    !!antwortenLader &&
    !antwortenLaden &&
    !antw.fehler;
  const hinweise: ReactNode[] = [
    ...(personenLaden || antwortenLaden ? ['Mitglieder und Antworten werden geladen …'] : []),
    // Die Sätze zur Verfügbarkeit betreffen nur kommende Termine – im Rückblick gibt es sie nicht.
    ...(keineAntworten
      ? [
          // ChurchTools zeigt einen fehlenden und einen verbotenen Speicher gleich – die App kann beides nicht unterscheiden.
          `Antworten sind für diese Gruppe nicht eingerichtet, oder du darfst sie nicht sehen.${
            nurKommende
              ? ` Bei den Abwesenheiten ${a.kommende === 1 ? 'zählt nur der eine kommende Termin' : `zählen nur die ${a.kommende} kommenden Termine`}.`
              : ''
          }`,
        ]
      : nurKommende
        ? [
            `Verfügbarkeit: nur ${a.kommende === 1 ? 'der eine kommende Termin' : `die ${a.kommende} kommenden Termine`}.`,
          ]
        : []),
    ...(a.kommende > 0 && lage.abwesenheit === 'nichtSichtbar'
      ? ['Abwesenheiten darfst du hier nicht sehen.']
      : a.kommende > 0 && lage.abwesenheit === 'teilweise'
        ? ['Abwesenheiten siehst du nicht von allen.']
        : []),
    ...(lage.mitgliederVerborgen
      ? ['Nicht alle Mitglieder sind für dich sichtbar, es können Personen fehlen.']
      : []),
  ];

  return (
    <>
      {pd.fehler && <FehlerKasten fehler={pd.fehler} onNochmal={pd.neuLaden} />}
      {pd.neuFehler && <FehlerKasten fehler={pd.neuFehler} onNochmal={pd.neuLaden} />}
      {antw.fehler && <FehlerKasten fehler={antw.fehler} onNochmal={antw.neuLaden} />}
      {antw.neuFehler && <FehlerKasten fehler={antw.neuFehler} onNochmal={antw.neuLaden} />}
      <div className={styles.titel}>
        <TitelWahl
          optionen={optionen}
          wert={wert}
          onWahl={(gruppe) => onAnsicht({ ...ansicht, gruppe })}
        />
      </div>
      <section className={styles.karte} aria-label="Auswertung">
        <p className={styles.kurz}>
          <span>
            <b>{a.summe}</b> {einheit(a.summe)}
          </span>
          <span>
            <b>Ø {komma(a.schnitt)}</b> je Person
          </span>
          {mitVerfuegbar && a.beantwortet ? (
            <span>
              <b>
                {a.beantwortet.voll} von {a.beantwortet.von}
              </b>{' '}
              haben alles beantwortet
            </span>
          ) : (
            <span>
              <b>{aktive}</b> {aktive === 1 ? 'Person' : 'Personen'}
            </span>
          )}
          {stat.monate.length > 0 && (
            <span className={styles.sprung}>
              <TextKnopf
                kompakt
                onClick={() => {
                  statistikRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                }}
              >
                Zur Statistik
                <Icon name="chev-down" size={13} />
              </TextKnopf>
            </span>
          )}
        </p>
        {(hinweise.length > 0 || lage.fehler) && (
          <div className={styles.hinweise} role="status">
            {hinweise.map((h, i) => (
              <p key={i}>{h}</p>
            ))}
            {lage.fehler && (
              <p>
                {lage.fehler.text}{' '}
                {lage.fehler.nochmal && (
                  <TextKnopf
                    disabled={lage.fehler.gruppenIds.some((id) => pd.ladend.has(id))}
                    onClick={() => void pd.nochmal(lage.fehler?.gruppenIds ?? [])}
                  >
                    Nochmal versuchen
                  </TextKnopf>
                )}
              </p>
            )}
          </div>
        )}
        {liste.length === 0 ? (
          <p className={styles.leer}>In diesem Zeitraum ist noch niemand eingeteilt.</p>
        ) : handy ? (
          <ul className={styles.liste}>
            {liste.map((p) => (
              <li key={p.schluessel}>
                <KlickZeile className={styles.zeile} onClick={() => setOffen(p.schluessel)}>
                  <span className={styles.zeileInhalt}>
                    <span className={styles.oben}>
                      <span className={styles.name}>
                        <b>{p.name}</b>
                        <Schilder p={p} />
                        {p.woanders.length > 0 && (
                          <small className={styles.leise}>{woandersText(p)}</small>
                        )}
                      </span>
                      {einsatz(p)}
                    </span>
                    {alle && p.jeGruppe.length > 0 && (
                      <span className={styles.etiketten}>{jeGruppe(p)}</span>
                    )}
                    {mitVerfuegbar && p.zahlen && (!alle || p.zahlen.nein > 0) && verfuegbar(p)}
                  </span>
                </KlickZeile>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.rollen}>
            <table className={styles.tabelle} aria-label="Einsätze und Verfügbarkeit je Person">
              <thead>
                <tr>
                  {spaltenKopf('name', 'Person')}
                  {spaltenKopf('anzahl', ansicht.alsTage ? 'Diensttage' : 'Einsätze')}
                  <th scope="col">{alle ? 'In den Gruppen' : 'Wann'}</th>
                  {mitVerfuegbar &&
                    spaltenKopf('verfuegbar', zusagen ? 'Verfügbarkeit' : 'Abwesenheit')}
                </tr>
              </thead>
              <tbody>
                {liste.map((p) => (
                  // Die ganze Zeile öffnet das Fenster; der Name ist zusätzlich ein Knopf – für Tastatur und Vorleser.
                  <tr key={p.schluessel} onClick={() => setOffen(p.schluessel)}>
                    <th scope="row">
                      <span className={styles.name}>
                        <TextKnopf kompakt onClick={() => setOffen(p.schluessel)}>
                          {p.name}
                        </TextKnopf>
                        <Schilder p={p} />
                        {p.woanders.length > 0 && (
                          <small className={styles.leise}>{woandersText(p)}</small>
                        )}
                      </span>
                    </th>
                    <td>{einsatz(p)}</td>
                    <td>
                      {alle ? (
                        <span className={styles.etiketten}>
                          {p.jeGruppe.length > 0 ? jeGruppe(p) : '–'}
                        </span>
                      ) : (
                        <span className={styles.wann}>{wannText(p)}</span>
                      )}
                    </td>
                    {mitVerfuegbar && (
                      <td className={alle ? undefined : styles.breit}>{verfuegbar(p)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {mitVerfuegbar && !alle && liste.length > 0 && (
          <ul className={styles.legende} aria-label="Legende">
            {zusagen && (
              <>
                <li>
                  <i className={styles.ja} /> Ja
                </li>
                <li>
                  <i className={styles.vielleicht} /> Vielleicht
                </li>
              </>
            )}
            <li>
              <i className={styles.nein} /> {zusagen ? 'Nein oder abwesend' : 'Abwesend'}
            </li>
            <li>
              <i className={styles.offen} /> {zusagen ? 'Keine Antwort' : 'Nicht abwesend'}
            </li>
          </ul>
        )}
      </section>
      <div ref={statistikRef}>
        <Statistik
          s={stat}
          kommende={a.kommende}
          alsTage={ansicht.alsTage}
          personenLaden={personenLaden}
          mitgliederVerborgen={lage.mitgliederVerborgen}
        />
      </div>
      {person && (
        <AuswertungFenster
          p={person}
          zusagen={zusagen}
          mitVerfuegbar={mitVerfuegbar}
          summe={`${person.anzahl} ${einheit(person.anzahl)}`}
          onClose={() => setOffen(null)}
        />
      )}
    </>
  );
}
