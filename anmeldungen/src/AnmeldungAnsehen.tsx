import { useState } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  absagePlan,
  type NachlassWahl,
  bescheidMail,
  familiePlan,
  nachrueckPlan,
  wartendeVon,
  type AbsagePlan,
  type Mail,
  type NachrueckPlan,
} from '@shared/anmeldung/bewegung';
import { Icon } from '@ui/icons/icons';
import { personLink } from '@ui/ct/links';
import { Sheet } from '@ui/fenster/Sheet';
import { UnterschriftBild } from '@ui/anmeldeformular/Bausteine';
import type { GrenzLage } from '@shared/anmeldung/begrenzung';
import { hatAnfrage } from '@shared/anmeldung/anfragen';
import { angefragteVon, darfDazu, type BestaetigtLage } from '@shared/anmeldung/bestaetigen';
import { statusText } from '@shared/anmeldung/zellTexte';
import { aufzaehlung } from '@shared/anmeldung/fuerWen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { euroText } from '@shared/anmeldung/preis';
import { zahlungTitel } from '@shared/anmeldung/zahlung';
import { fragen } from '@shared/anmeldung/druckliste';
import { eigeneZeilen } from '@shared/anmeldung/eigeneFelder';
import { adresseText } from '@shared/anmeldung/adresse';
import { anredeVonPerson } from '@shared/anmeldung/anrede';
import { unterschriftLesen } from '@shared/anmeldung/unterschrift';
import {
  mitEinheit,
  summenSpalte,
  summeText,
  type ListeGelesen,
  type ListenSpalte,
} from '@shared/anmeldung/zeilenListe';
import {
  antwortZeilen,
  type Absage,
  type AntwortZeile,
  type ListenAnmeldung,
  type ListenPerson,
} from '@shared/anmeldung/liste';
import { tagPunkt as lang } from '@shared/ct/datum';
import { einladenZiel } from '@shared/anmeldung/zugang';
import {
  ZUGANG_ERKLAERUNG,
  ZUGANG_TEXT,
  ZUGANG_TON,
  zugangRelevant,
} from '@shared/anmeldung/zugangStatus';
import { mailAnbieten } from './anzeige';
import { nachgeruecktCent, nachgeruecktText } from './nachgerueckt';
import { AnmeldungZahlung } from './AnmeldungZahlung';
import {
  AbsagenFrage,
  FrageKnoepfe,
  MailAnsicht,
  EinladenFrage,
  MailKnoepfe,
  NachrueckenFrage,
  type Kopiert,
} from './AnmeldungAktion';
import { absagenLassen, nachrueckenLassen, type Nachgerueckt } from './bewegung';
import { zugangEinladen, type Eingeladen } from './zugangEinladen';
import { useAnfrage, type AnfrageModus } from './useAnfrage';
import { useSpeichern } from './useSpeichern';
import { RueckgaengigImFenster, type Aenderung } from './Rueckgaengig';
import s from './Startseite.module.scss';
import v from './VeranstaltungSeite.module.scss';
import a from './AnmeldungenReiter.module.scss';
import { DAZU_ERST, NACHRUECKEN_ERST, absageText, ganzerName } from './anmeldungText';

export function Antworten({ zeilen }: { zeilen: AntwortZeile[] }) {
  if (zeilen.length === 0) return null;
  return (
    <dl className={a.antworten}>
      {zeilen.map((z) => {
        const striche = z.striche ? unterschriftLesen(z.striche) : null;
        return (
          <div key={z.frage} className={a.antwort}>
            <dt>{z.frage}</dt>
            <dd>
              {striche && (
                <span className={a.unterschrift}>
                  <UnterschriftBild striche={striche} />
                </span>
              )}
              {z.liste && <ListeTabelle g={z.liste} />}
              {z.text && <span className={a.mehrzeilig}>{z.text}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * **Eine Liste mit Zeilen als kleine Tabelle** (F6c, Entwurf `f6-liste-v1`): Spaltennamen, je Eintrag eine Zeile, Zahlen
 * rechtsbündig mit Einheit, mit „Summe zeigen“ darunter die Summe. Gelesen aus „(Daten)“ (`listeGelesen`).
 */
export function ListeTabelle({ g }: { g: ListeGelesen }) {
  const zahl = (sp: ListenSpalte) => sp.art === 'zahl';
  const si = g.summe === null ? -1 : g.spalten.findIndex((sp) => sp === summenSpalte(g));
  return (
    <div className={a.listeTabelle}>
      <table>
        <thead>
          <tr>
            {g.spalten.map((sp) => (
              <th key={sp.id} className={zahl(sp) ? a.zahl : undefined}>
                {sp.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.zeilen.map((z, i) => (
            <tr key={i}>
              {g.spalten.map((sp, j) => (
                <td key={sp.id} className={zahl(sp) ? a.zahl : undefined}>
                  {mitEinheit(sp, z[j])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {si >= 0 && (
          <tfoot>
            <tr>
              {g.spalten.map((sp, j) => (
                <td key={sp.id} className={j === si ? a.zahl : undefined}>
                  {j === si ? summeText(g, g.summe ?? 0) : j === 0 ? 'Summe' : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function PersonPille({ p }: { p: ListenPerson }) {
  return p.status !== 'aktiv' ? (
    <Etikett ton="blau">{statusText(p)}</Etikett>
  ) : (
    <Etikett ton="gruen">hat einen Platz</Etikett>
  );
}

/**
 * **Zugang zu ChurchTools** (L5) als Etikett an der Person: „hat Zugang“ grün, „eingeladen“ und „möchte Zugang“ blau, „kein
 * Zugang“ grau – und das graue nur, wo es für die Gemeinde etwas zu sagen gibt (Einladungsgruppe oder man darf einladen).
 */
function ZugangEtikett({ p, sichtbarKein }: { p: ListenPerson; sichtbarKein: boolean }) {
  if (!p.zugang || (p.zugang === 'kein' && !sichtbarKein)) return null;
  return (
    <Etikett ton={ZUGANG_TON[p.zugang]} title={ZUGANG_ERKLAERUNG[p.zugang]}>
      {ZUGANG_TEXT[p.zugang]}
    </Etikett>
  );
}

/** Was das Fenster gerade zeigt: die Anmeldung, eine Rückfrage oder die fertige Mail (A7-3). */
export type FensterModus =
  | { art: 'nach'; personId: number }
  /** „Alle nachrücken lassen“ – alle Wartenden dieser Anmeldung (Alwin, 30.12.2026). */
  | { art: 'familie' }
  /** `nachlass`: ob ein Betrag von Hand bleibt – ohne Angabe bleibt er (Alwin, 30.12.2026). */
  | { art: 'ab'; personId: number; nachlass?: NachlassWahl }
  | { art: 'einladen'; personId: number }
  | { art: 'mail'; mail: Mail }
  | AnfrageModus
  | null;

/** Was zuletzt im Fenster geschah – mit „Rückgängig“ (falls möglich) und der Mail an die Familie. */
export interface FensterMeldung {
  aenderung: Aenderung;
  mail: Mail | null;
  /** Ein Satz unter der Zeile (A7-4: „Die neu angelegte Person bleibt in ChurchTools“). */
  hinweis?: string;
  /** Der Satz gilt nur, solange „Rückgängig“ noch aussteht (A9-1: „… schickt dabei die Bestätigung noch einmal“). */
  hinweisBisRueckgaengig?: boolean;
}

/** Plätze und Warteliste – für Nachrücken und Absagen. */
export interface PlatzLage {
  belegt: number;
  max: number | null;
  wartende: { personId: number; name: string }[];
  /** G3: die Lage nach der Grenze des Teams. */
  grenze?: GrenzLage;
  /** `false`: Mitarbeiter ohne das Recht, die Grenze zu ändern. Ohne Angabe: darf. */
  darfAnheben?: boolean;
  /** H3: nur Bestätigte gezählt – danach richtet sich beim Bestätigen, ob die Grenze reicht. */
  bestaetigt?: BestaetigtLage;
  /** H3: Eine Anfrage hält ihren Platz frei. */
  haelt?: boolean;
}

/**
 * **Das Fenster einer Anmeldung** – alle Antworten (A7-1), Zahlungen (A7-2), Nachrücken und Absagen mit Rückfrage und
 * fertiger Mail (A7-3). Was geändert wurde, steht oben mit „Rückgängig“ (Alwin, 19.10.2026: im Fenster).
 */
export function AnmeldungAnsehen({
  x,
  e,
  kostet,
  onClose,
  id,
  veranstaltung,
  zahlarten,
  heute,
  darf,
  lage,
  start,
  meldung,
  onGemeldet,
  onRueckgaengig,
  onPersonDazu,
  onZurueckholen,
  mitBestaetigung = false,
  anfrageMail = false,
  darfEinladen = false,
}: {
  x: ListenAnmeldung;
  e: OeffentlicheEinstellungen;
  kostet: boolean;
  onClose: () => void;
  id: number;
  veranstaltung: string;
  zahlarten: string[];
  heute: string;
  /** Darf die Anmeldungen bearbeiten (`darfBearbeiten`) – auch Mitarbeiter. */
  darf: boolean;
  lage: PlatzLage;
  /** Gleich mit einer Rückfrage öffnen (Knopf im Hinweis oben). */
  start: FensterModus;
  meldung: FensterMeldung | null;
  onGemeldet: (m: FensterMeldung) => void;
  onRueckgaengig: () => void;
  /** „＋ Person dazu“ (A7-4b) – nur mit Anmelde-Nr., sonst gäbe es nichts, das die Person zur Anmeldung zählt. */
  onPersonDazu?: () => void;
  /** „Zurückholen“ an einer Abgesagten (A7-4c). */
  onZurueckholen?: (b: Absage) => void;
  /** Schickt ChurchTools beim Eintragen die Bestätigung (A9-1)? Dann sagt „Rückgängig“ nach dem Absagen das vorher. */
  mitBestaetigung?: boolean;
  /** H3: ChurchTools schickt die Mail „Anfrage eingegangen“. */
  anfrageMail?: boolean;
  /** Darf die Person hier zu ChurchTools einladen (L5, E117)? Dann gibt es „Zu ChurchTools einladen“ im ⋯ der Person. */
  darfEinladen?: boolean;
}) {
  const anfrageOffen = hatAnfrage(x);
  const nurAngefragt = anfrageOffen && !x.personen.some((p) => p.status === 'aktiv');
  const [modus, setModus] = useState<FensterModus>(start);
  const handy = useMedienAbfrage(HANDY_BREITE);
  /** F4b: Fragt das Formular nach der Adresse? Dieselbe Regel wie Tabelle und Druckliste (`fragen`). */
  const adresse = fragen(e).find((f) => f.typ === 'adresse');
  /** E77: dasselbe für die Anrede – aus dem Profil, nur die zwei Worte des Felds. */
  const anrede = fragen(e).find((f) => f.typ === 'anrede');
  const [kopiert, setKopiert] = useState<Kopiert>(null);
  const speicher = useSpeichern(() => {});
  const { fehler, speichern } = speicher;
  const einmal = antwortZeilen(e.formular.anmeldung, x.einmal, e.ctFelder);
  const kontakt = e.ctFelder.kontakt === undefined ? undefined : x.einmal[e.ctFelder.kontakt];
  const fuerAlle =
    x.personen.length === 1
      ? 'Für die Anmeldung'
      : `Für die ganze Anmeldung · gilt für ${x.personen.map((p) => p.vor).join(', ')}`;
  const person = (pid: number) => x.personen.find((p) => p.personId === pid);
  const mailFuer = (
    art: 'nachgerueckt' | 'abgesagt',
    p: ListenPerson,
    betragCent: number,
    rueckzahlungCent: number,
    weitere: ListenPerson[] = [],
  ) =>
    bescheidMail(e, {
      art,
      veranstaltung,
      x,
      person: p,
      weitere,
      betragCent,
      rueckzahlungCent,
      heute,
    });

  const zurAnmeldung = () => {
    setKopiert(null);
    setModus(null);
  };
  const anfrage = useAnfrage({
    id,
    e,
    x,
    lage,
    heute,
    kostet,
    darf,
    veranstaltung,
    mitBestaetigung,
    anfrageMail,
    modus:
      modus?.art === 'bestaetigen' || modus?.art === 'ablehnen' || modus?.art === 'richtig'
        ? modus
        : null,
    setModus,
    zurAnmeldung,
    onGemeldet,
  });
  const arbeitet = speicher.arbeitet || anfrage.arbeitet;
  // H3: Gilt der Betrag noch für Offene mit, ist er zuerst dran – sonst rechnete die Absage von der falschen Zahl aus.
  const absagen = darf && !anfrage.richtig;
  // Nachrücken und Bestätigen rechnen verschieden – in einer Anmeldung nacheinander.
  const nachruecken = darf && !anfrageOffen;
  const dazu = darfDazu(e, x);

  const nachPlan =
    modus?.art === 'nach' && person(modus.personId)?.status === 'wartet'
      ? nachrueckPlan(e, x, modus.personId, lage, heute)
      : modus?.art === 'familie' && wartendeVon(x).length > 0
        ? familiePlan(e, x, lage, heute)
        : null;
  const nurLeitung = !!nachPlan?.anheben && lage.darfAnheben === false;
  const nachNamen = nachPlan
    ? aufzaehlung([nachPlan, ...nachPlan.weitere].map((n) => person(n.personId)!.vor))
    : '';
  const abPlan =
    modus?.art === 'ab' && person(modus.personId)
      ? absagePlan(e, x, modus.personId, heute, modus.nachlass)
      : null;

  // L5: wen die Einladung trifft (E118) – nie ein Kind selbst. `hatZugang` gibt es als Rückfrage nicht.
  const einladenPerson = modus?.art === 'einladen' ? person(modus.personId) : undefined;
  const einladen = einladenPerson ? einladenZiel(e, x, einladenPerson.personId, heute) : null;
  const einladenFrage = einladen && einladen.art !== 'hatZugang' ? einladen : null;

  const titel = anfrage.frage
    ? anfrage.frage.titel
    : nachPlan
      ? nachPlan.weitere.length > 0
        ? `Alle ${nachPlan.weitere.length + 1} nachrücken lassen?`
        : `${nachPlan.name} nachrücken lassen?`
      : einladenFrage
        ? einladenFrage.art === 'kontaktFehlt'
          ? 'Zu ChurchTools einladen'
          : `${ganzerName(einladenFrage.ziel)} einladen?`
        : abPlan
          ? `${abPlan.name} absagen?`
          : modus?.art === 'mail'
            ? 'Mail schreiben'
            : x.wer;

  const nachJa = (plan: NachrueckPlan) => {
    let r: Nachgerueckt = { fertig: [], abbruch: null };
    void speichern(
      async () => {
        r = await nachrueckenLassen(id, e, plan);
      },
      () => {
        setModus(null);
        const wer = r.fertig.map((n) => person(n.personId)!);
        const { text, hinweis } = nachgeruecktText(plan, r, mitBestaetigung);
        onGemeldet({
          aenderung: { text, rueckgaengig: null },
          ...(hinweis ? { hinweis } : {}),
          // Stimmt der Betrag womöglich nicht, gibt es keine fertige Mail damit.
          mail: r.abbruch?.betragPruefen
            ? null
            : mailAnbieten(
                'nachruecken',
                mitBestaetigung,
                mailFuer('nachgerueckt', wer[0], nachgeruecktCent(plan, r), 0, wer.slice(1)),
              ),
        });
      },
    );
  };
  const abJa = (plan: AbsagePlan) => {
    const p = person(plan.personId)!;
    let zurueck: () => Promise<void> = async () => {};
    void speichern(
      async () => {
        zurueck = await absagenLassen(id, e, plan);
      },
      () => {
        setModus(null);
        onGemeldet({
          aenderung: { text: `${plan.name} ist abgesagt.`, rueckgaengig: () => zurueck() },
          // A9-1 (Alwin, 24.10.2026): Rückgängig trägt neu ein – die Routine schickt die Bestätigung noch einmal.
          ...(mitBestaetigung
            ? {
                hinweis: `„Rückgängig“ trägt ${p.vor} wieder ein – ChurchTools schickt dabei die Bestätigung noch einmal.`,
                hinweisBisRueckgaengig: true,
              }
            : {}),
          mail: mailAnbieten(
            'absage',
            mitBestaetigung,
            mailFuer(
              'abgesagt',
              p,
              0,
              plan.haupt?.rueckzahlungCent ?? plan.rueckzahlungOhneRestCent,
            ),
          ),
        });
      },
    );
  };
  const einladenJa = (ziel: { personId: number; vor: string; nach: string }) => {
    let ergebnis: Eingeladen | null = null;
    void speichern(
      async () => {
        ergebnis = await zugangEinladen(ziel.personId, ganzerName(ziel));
      },
      () => {
        setModus(null);
        onGemeldet({
          aenderung: {
            text: `Einladung an ${ganzerName(ziel)} ${ergebnis?.nochmal ? 'noch einmal ' : ''}geschickt.`,
            rueckgaengig: null,
          },
          mail: null,
        });
      },
    );
  };
  /** Der Eintrag im ⋯ der Person – nur mit dem Recht, und nur, wo es etwas anzubieten gibt (kein Zugang → nichts). */
  const einladenOptionen = (p: ListenPerson): Option[] => {
    if (!darfEinladen) return [];
    const z = einladenZiel(e, x, p.personId, heute);
    if (z.art === 'hatZugang') return [];
    const nochmal = (z.art === 'selbst' || z.art === 'kontakt') && z.nochmal;
    const label =
      z.art === 'kontakt'
        ? `${ganzerName(z.ziel)} (Kontakt) ${nochmal ? 'noch einmal ' : ''}einladen`
        : nochmal
          ? 'Noch einmal zu ChurchTools einladen'
          : 'Zu ChurchTools einladen';
    return [
      {
        label,
        symbol: <Icon name="brief" size={16} />,
        onClick: () => setModus({ art: 'einladen', personId: p.personId }),
      },
    ];
  };
  // Eine Rückfrage oder die Mail ersetzt den Inhalt – mit ihren Knöpfen unten (E6-O F4) und „‹“ oben zurück zur
  // Anmeldung (02.11.2026); sonst nur das X.
  const inhalt = anfrage.frage ? (
    anfrage.frage.inhalt
  ) : nachPlan ? (
    <NachrueckenFrage
      plan={nachPlan}
      vor={nachNamen}
      mitBestaetigung={mitBestaetigung}
      darfAnheben={!nurLeitung}
      fehler={fehler}
    />
  ) : abPlan ? (
    <AbsagenFrage
      plan={abPlan}
      vor={person(abPlan.personId)!.vor}
      uebergabeAn={abPlan.uebergabeAn === null ? null : (person(abPlan.uebergabeAn)?.vor ?? null)}
      belegt={lage.belegt}
      max={lage.grenze?.nach === 'anmeldungen' ? null : lage.max}
      fehler={fehler}
      onNachlass={(nachlass) => setModus({ art: 'ab', personId: abPlan.personId, nachlass })}
    />
  ) : einladenFrage ? (
    <EinladenFrage ziel={einladenFrage} vor={einladenPerson?.vor ?? ''} fehler={fehler} />
  ) : modus?.art === 'mail' ? (
    <MailAnsicht mail={modus.mail} kopiert={kopiert} />
  ) : null;
  const knoepfe = anfrage.frage ? (
    anfrage.frage.knoepfe
  ) : nurLeitung ? null : nachPlan ? (
    <FrageKnoepfe
      arbeitet={arbeitet}
      ja={nachPlan.anheben ? 'Ja, anheben und nachrücken' : 'Nachrücken lassen'}
      onJa={() => nachJa(nachPlan)}
      onAbbrechen={zurAnmeldung}
    />
  ) : abPlan ? (
    <FrageKnoepfe
      arbeitet={arbeitet}
      ja="Ja, absagen"
      gefahr
      onJa={() => abJa(abPlan)}
      onAbbrechen={zurAnmeldung}
    />
  ) : einladenFrage ? (
    // Nur der Hinweis: unten kein Knopf – zurück geht es mit „‹“ oben (Wächter `ui/fenster/fensterAufbau.test.ts`).
    einladenFrage.art === 'kontaktFehlt' ? null : (
      <FrageKnoepfe
        arbeitet={arbeitet}
        ja="Einladung schicken"
        onJa={() => einladenJa(einladenFrage.ziel)}
        onAbbrechen={zurAnmeldung}
      />
    )
  ) : modus?.art === 'mail' ? (
    <MailKnoepfe mail={modus.mail} onKopiert={setKopiert} />
  ) : null;

  return (
    <Sheet
      title={titel}
      onClose={onClose}
      zurueck={inhalt ? zurAnmeldung : undefined}
      beschaeftigt={arbeitet}
      cancelLabel={null}
      knoepfe={inhalt ? knoepfe : (anfrage.grund?.knoepfe ?? null)}
      links={inhalt ? undefined : anfrage.grund?.links}
    >
      {inhalt ?? (
        <>
          <p className={a.unterTitel}>
            {x.nr && (
              <>
                Anmelde-Nr. <span className={v.nr}>{x.nr}</span> ·{' '}
              </>
            )}
            {x.angemeldetAm && (
              <>
                {nurAngefragt ? 'angefragt' : 'angemeldet'} am {lang(x.angemeldetAm)}
              </>
            )}
            {x.vonHand && <> · von Hand</>}
            {x.email && <> · {x.email}</>}
          </p>

          {meldung && (
            <>
              <RueckgaengigImFenster
                key={meldung.aenderung.text}
                aenderung={meldung.aenderung}
                onRueckgaengig={onRueckgaengig}
                zusatz={
                  meldung.mail && (
                    <FensterKnopf
                      art="zweit"
                      onClick={() => setModus({ art: 'mail', mail: meldung.mail! })}
                    >
                      Mail schreiben
                    </FensterKnopf>
                  )
                }
              />
              {meldung.hinweis && <p className={a.leise}>{meldung.hinweis}</p>}
            </>
          )}

          {(einmal.length > 0 || kontakt) && (
            <section className={a.teil}>
              <h3>{fuerAlle}</h3>
              {x.einmalAusVerlauf && (
                <p className={a.leise}>
                  Aus dem Verlauf von ChurchTools – die Person, bei der es stand, hat abgesagt.
                </p>
              )}
              <Antworten
                zeilen={[
                  ...(kontakt ? [{ frage: 'Angemeldet von', text: kontakt }] : []),
                  ...einmal,
                ]}
              />
            </section>
          )}

          <section className={a.teil}>
            <h3>{x.personen.length === 1 ? 'Person' : 'Personen'}</h3>
            {anfrage.richtig && (
              <div className={a.hinweisBlau}>
                <p className={a.platzFrage}>
                  Der Betrag gilt noch für eine offene Anfrage mit. Für{' '}
                  {aufzaehlung(anfrage.richtig.hauptFuer.map((p) => p.vor))} allein sind es{' '}
                  <b>{euroText(anfrage.richtig.haupt.betragCent)}</b>. Absagen und ablehnen geht,
                  sobald er stimmt.
                </p>
                <FensterKnopf art="hell" onClick={() => setModus({ art: 'richtig' })}>
                  Richtigstellen
                </FensterKnopf>
              </div>
            )}
            {darf && anfrageOffen && wartendeVon(x).length > 0 && (
              <p className={a.hinweisBlau}>{NACHRUECKEN_ERST}</p>
            )}
            {nachruecken && wartendeVon(x).length > 1 && (
              <p className={`${a.warteHinweis} ${a.warteImFenster}`}>
                <span>{wartendeVon(x).length} Personen aus dieser Anmeldung warten.</span>
                <FensterKnopf art="hell" onClick={() => setModus({ art: 'familie' })}>
                  Alle {wartendeVon(x).length} nachrücken lassen
                </FensterKnopf>
              </p>
            )}
            {x.personen.map((p) => (
              <div key={p.personId} className={a.person}>
                <div className={a.personOben}>
                  <b>
                    {ganzerName(p)}
                    {p.alter !== null && `, ${p.alter}`}
                  </b>
                  <PersonPille p={p} />
                  <ZugangEtikett p={p} sichtbarKein={zugangRelevant(e) || darfEinladen} />
                </div>
                <Antworten
                  zeilen={[
                    ...(anrede
                      ? [anredeVonPerson(p, anrede)].flatMap((t) =>
                          t ? [{ frage: anrede.frage, text: t }] : [],
                        )
                      : []),
                    ...(p.geburtstag ? [{ frage: 'Geburtsdatum', text: lang(p.geburtstag) }] : []),
                    // F4b: aus dem Profil, nur wenn das Formular nach der Adresse fragt.
                    ...(adresse && p.adresse
                      ? [{ frage: adresse.frage, text: adresseText(p.adresse) }]
                      : []),
                    ...antwortZeilen(e.formular.person, p.werte, e.ctFelder),
                    // H2: was die Gemeinde in ChurchTools selbst einträgt (z. B. „Stamm“) – nur, wenn ausgefüllt.
                    ...eigeneZeilen(e, p.werte),
                  ]}
                />
                <div className={a.personAktionen}>
                  {nachruecken && p.status === 'wartet' && (
                    <FensterKnopf
                      art="hell"
                      onClick={() => setModus({ art: 'nach', personId: p.personId })}
                    >
                      Nachrücken lassen
                    </FensterKnopf>
                  )}
                  <a className={s.link} href={personLink(p.personId)}>
                    In ChurchTools
                    <Icon name="external" size={13} />
                  </a>
                  {/* Bei der einzigen offenen Anfrage steht „Ablehnen“ unten im Fenster. */}
                  {absagen && (p.status !== 'angefragt' || angefragteVon(x).length > 1) && (
                    <button
                      type="button"
                      className={a.absagenLink}
                      onClick={() =>
                        setModus(
                          p.status === 'angefragt'
                            ? { art: 'ablehnen', ids: [p.personId] }
                            : { art: 'ab', personId: p.personId },
                        )
                      }
                    >
                      {p.status === 'angefragt' ? 'Ablehnen' : 'Absagen'}
                    </button>
                  )}
                  <MehrMenue
                    optionen={einladenOptionen(p)}
                    handy={handy}
                    titel={`Mehr – ${ganzerName(p)}`}
                  />
                </div>
              </div>
            ))}
            {onPersonDazu &&
              (dazu ? (
                <button type="button" className={a.linkKnopf} onClick={onPersonDazu}>
                  ＋ Person dazu
                </button>
              ) : (
                <p className={a.leise}>{DAZU_ERST}</p>
              ))}
          </section>

          {kostet &&
            (x.zahlungen.length > 1 ? (
              <section className={a.teil}>
                <h3>Zahlungen</h3>
                {x.zahlungen.map((z) => (
                  <AnmeldungZahlung
                    key={`${z.personId}-${z.betragCent}-${z.bezahlt}`}
                    id={id}
                    zahlung={z}
                    wer={x.wer}
                    titel={zahlungTitel(z)}
                    nurAngefragt={person(z.personId ?? 0)?.status === 'angefragt'}
                    zahlarten={zahlarten}
                    heute={heute}
                    darf={darf}
                    onGeaendert={(aenderung) => onGemeldet({ aenderung, mail: null })}
                  />
                ))}
                <p className={a.summe}>
                  <span>Zusammen</span>
                  <b>{euroText(x.betragCent ?? 0)}</b>
                </p>
              </section>
            ) : (
              x.zahlungen[0] && (
                <AnmeldungZahlung
                  key={`${x.zahlungen[0].personId}-${x.zahlungen[0].betragCent}-${x.zahlungen[0].bezahlt}`}
                  id={id}
                  zahlung={x.zahlungen[0]}
                  nurAngefragt={person(x.zahlungen[0].personId ?? 0)?.status === 'angefragt'}
                  wer={x.wer}
                  zahlarten={zahlarten}
                  heute={heute}
                  darf={darf}
                  onGeaendert={(aenderung) => onGemeldet({ aenderung, mail: null })}
                />
              )
            ))}

          {x.abgesagt.length > 0 && (
            <section className={a.teil}>
              <h3>Abgesagt</h3>
              {x.abgesagt.map((b) => (
                <p key={b.personId} className={a.leise}>
                  {b.name} – {absageText(b)}
                  {onZurueckholen && dazu && (
                    <>
                      {' '}
                      <button
                        type="button"
                        className={a.linkKnopf}
                        onClick={() => onZurueckholen(b)}
                      >
                        Zurückholen
                      </button>
                    </>
                  )}
                </p>
              ))}
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}
