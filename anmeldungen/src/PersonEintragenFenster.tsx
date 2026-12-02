import { useState } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { tagPunkt } from '@shared/ct/datum';
import { NACHWEIS_AUFGABE_ERSTE, NACHWEIS_OHNE_MAIL } from '@shared/anmeldung/nachweise';
import { ohneEmail } from '@shared/ct/personEmail';
import {
  einsichtFehler,
  einsichtFolgeTexte,
  einsichtPlan,
  standText,
  standTon,
  type EinsichtWerte,
} from '@shared/anmeldung/nachweisStand';
import { EinsichtFelder } from './EinsichtFenster';
import { PersonWahlFenster } from './PersonWahl';
import { usePersonWahl } from './usePersonWahl';
import {
  EingetragenOhneEinsicht,
  SchonInDerGruppe,
  mailSatz,
  personZumNachweis,
  type EintragWer,
} from './nachweisPersonEintragen';
import { GibtEsSchon, gleichNamige, type Gefunden, type NeuePerson } from './vonHand';
import type { NachweisArt } from './nachweisArten';
import type { PersonMitStand } from './nachweisPersonen';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';
import n from './Nachweise.module.scss';

/** Die gewählte Person: aus ChurchTools oder neu anzulegen. */
type Wahl = { art: 'da'; p: Gefunden } | { art: 'neu'; neu: NeuePerson; trotzdem: boolean };
type Schritt = 'person' | 'drin' | 'weg' | 'aufforderung' | 'einsicht';

const ganz = (p: { vor: string; nach: string }) => `${p.vor} ${p.nach}`.trim();

/**
 * **„Person eintragen“** (N4, Entwurf `n4-person-eintragen-v1`, abgenommen ohne die Leitungs-Ansicht und ohne „Rückgängig“):
 * erst die Person (`PersonWahlFenster` – dieselbe Suche und „neue Person anlegen“ wie „Anmeldung von Hand“), dann der Weg
 * „Aufforderung schicken“ oder „Einsicht gleich festhalten“. Steht die Person schon in der Gruppe, steht ihr Stand da – nichts
 * doppelt. Beide Wege sagen **vorher**, dass ChurchTools sofort mailt (M13: ohne Mail geht es nicht). Hat die Person keine
 * E-Mail, sind **beide Wege gesperrt** (E69): ohne Adresse scheitert der Ablauf an Mail und Einladung und legt keine
 * Folgeaufgaben an (M14/M15) – es steht nur der Hinweis da. Danach nur die Meldung
 * auf der Seite (`onFertig`); scheitert nach dem Eintragen das Festhalten, bleibt das Fenster mit der Meldung offen und die
 * Seite lädt beim Schließen neu – die Person steht dann dort.
 */
export function PersonEintragenFenster({
  art,
  typId,
  personen,
  heute,
  onClose,
  onFertig,
}: {
  art: Pick<NachweisArt, 'id' | 'name' | 'einstellungen'>;
  typId: number;
  /** Wer schon (aktiv) in der Gruppe steht – mit Stand, für den Hinweis „schon drin“. */
  personen: readonly PersonMitStand[];
  heute: string;
  /** `geaendert`: es wurde schon etwas in ChurchTools geschrieben – die Seite soll neu lesen. */
  onClose: (geaendert: boolean) => void;
  onFertig: (text: string) => void;
}) {
  const einst = art.einstellungen;
  const pw = usePersonWahl('selbst');
  const [schritt, setSchritt] = useState<Schritt>('person');
  const [wahl, setWahl] = useState<Wahl | null>(null);
  /** Schon drin: die Person aus der Liste der Seite – `null`, wenn sie dort nicht steht (z. B. als Vertrauensperson). */
  const [drin, setDrin] = useState<{ name: string; p: PersonMitStand | null } | null>(null);
  const [w, setW] = useState<EinsichtWerte>({
    eingesehenAm: heute,
    ausgestelltAm: '',
    ergebnis: '',
  });
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** Eingetragen, aber die Einsicht fehlt noch – das Fenster zeigt nur noch die Meldung. */
  const [halb, setHalb] = useState<string | null>(null);
  if (!einst) return null;

  const imGruppe = (id: number) => personen.find((p) => p.personId === id) ?? null;
  const name = wahl ? ganz(wahl.art === 'da' ? wahl.p : wahl.neu) : '';
  const vor = wahl ? (wahl.art === 'da' ? wahl.p.vor : wahl.neu.vor).trim() : '';
  const email = wahl ? (wahl.art === 'da' ? wahl.p.email : wahl.neu.email) : null;
  const schliessen = () => onClose(halb !== null);

  const nehmen = (p: Gefunden) => {
    const da = imGruppe(p.personId);
    setFehler(null);
    if (da) {
      setDrin({ name: ganz(p), p: da });
      setSchritt('drin');
    } else {
      setWahl({ art: 'da', p });
      setSchritt('weg');
    }
  };

  const speichern = (mitEinsicht: boolean) => {
    if (!wahl) return;
    if (mitEinsicht && (einsichtFehler(w, einst.ab, heute) || !w.ergebnis)) return;
    const wer: EintragWer =
      wahl.art === 'da' ? { art: 'da', personId: wahl.p.personId, name } : wahl;
    setArbeitet(true);
    setFehler(null);
    void (async () => {
      try {
        const r = await personZumNachweis({
          art,
          typId,
          wer,
          heute,
          einsicht:
            mitEinsicht && w.ergebnis
              ? {
                  eingesehenAm: w.eingesehenAm,
                  ausgestelltAm: w.ausgestelltAm || null,
                  ergebnis: w.ergebnis,
                }
              : null,
        });
        onFertig(r.text);
      } catch (x) {
        if (x instanceof EingetragenOhneEinsicht) setHalb(x.message);
        else if (x instanceof SchonInDerGruppe) {
          setDrin({ name, p: imGruppe(x.personId) });
          setSchritt('drin');
        } else if (x instanceof GibtEsSchon && wahl.art === 'neu') {
          // Jemand gleichen Namens ist inzwischen da – oder für mich nicht sichtbar.
          pw.setGleiche(await gleichNamige(wahl.neu.vor, wahl.neu.nach).catch(() => []));
          pw.setSchritt('doppelt');
          setSchritt('person');
        } else setFehler(fehlerMeldung(x).text);
      } finally {
        setArbeitet(false);
      }
    })();
  };

  const fehlerZeile = fehler && (
    <p className={f.fehler} role="alert">
      {fehler}
    </p>
  );
  const personZeile = wahl && (
    <div className={n.wahlPerson}>
      <b>{name}</b>
      <small>
        {wahl.art === 'da'
          ? [wahl.p.geburtstag && `geb. ${tagPunkt(wahl.p.geburtstag)}`, email]
              .filter(Boolean)
              .join(' · ') || 'ohne Geburtsdatum und E-Mail'
          : `wird in ChurchTools neu angelegt${email ? ` · ${email}` : ''}`}
      </small>
    </div>
  );
  const ohneMail = !!wahl && ohneEmail({ email });

  // ── Eingetragen, Einsicht fehlt ──
  if (halb)
    return (
      <Sheet
        title="Einsicht festhalten"
        onClose={schliessen}
        mittel
        cancelLabel={null}
        knoepfe={<FensterKnopf onClick={schliessen}>Schließen</FensterKnopf>}
      >
        <p className={f.fehler} role="alert">
          {halb}
        </p>
      </Sheet>
    );

  // ── 1 Wen? ──
  if (schritt === 'person')
    return (
      <PersonWahlFenster
        w={pw}
        titel="Person eintragen"
        unterTitel={`${art.name} · Wen trägst du ein? Erst in ChurchTools suchen.`}
        neuUnterTitel={`Person eintragen · ${art.name} · wird in ChurchTools angelegt`}
        mailPflicht
        mailHinweis="Dorthin geht die Aufforderung."
        marke={(p) =>
          imGruppe(p.personId) ? <Etikett ton="gruen">schon in der Gruppe</Etikett> : null
        }
        onNehmen={nehmen}
        onNeu={(neu, trotzdem) => {
          setWahl({ art: 'neu', neu, trotzdem });
          setFehler(null);
          setSchritt('weg');
        }}
        onClose={schliessen}
      />
    );

  // ── Schon drin ──
  if (schritt === 'drin' && drin)
    return (
      <Sheet
        title="Person eintragen"
        onClose={schliessen}
        zurueck={() => setSchritt('person')}
        mittel
        cancelLabel="Schließen"
        knoepfe={
          <FensterKnopf art="hell" onClick={() => setSchritt('person')}>
            Andere Person suchen
          </FensterKnopf>
        }
      >
        <p className={a.unterTitel}>
          {art.name} · {drin.name}
        </p>
        <div className={n.kasten}>
          <span>
            <b>{drin.name} ist schon in der Gruppe.</b>{' '}
            {drin.p ? (
              <>
                Stand: <Etikett ton={standTon(drin.p.stand)}>{standText(drin.p.stand)}</Etikett>
                {drin.p.eingesehenAm ? ` (eingesehen am ${tagPunkt(drin.p.eingesehenAm)})` : ''}.
              </>
            ) : null}{' '}
            Es wird nichts doppelt eingetragen.
          </span>
        </div>
        <small className={f.hinweis}>
          Neue Einsicht für eine Person aus der Liste: dort auf den Namen klicken („Einsicht
          festhalten“).
        </small>
      </Sheet>
    );

  // ── 2 Was soll geschehen? ──
  if (schritt === 'weg')
    return (
      <Sheet
        title="Person eintragen"
        onClose={schliessen}
        zurueck={() => setSchritt('person')}
        mittel
        knoepfe={null}
      >
        <p className={a.unterTitel}>{art.name} · Was soll geschehen?</p>
        {personZeile}
        {ohneMail ? (
          <div className={`${n.kasten} ${n.kastenRot}`} role="note">
            <span>
              <b>{name} hat in ChurchTools keine E-Mail-Adresse.</b> {NACHWEIS_OHNE_MAIL}
            </span>
          </div>
        ) : (
          <ul className={n.wege}>
            <li>
              <KlickZeile onClick={() => setSchritt('aufforderung')}>
                <span className={n.weg}>
                  <b>Aufforderung schicken</b>
                  <small>
                    {vor || 'Die Person'} bekommt die Mail mit dem Antrag und legt den Nachweis vor.
                  </small>
                </span>
              </KlickZeile>
            </li>
            <li>
              <KlickZeile onClick={() => setSchritt('einsicht')}>
                <span className={n.weg}>
                  <b>Einsicht gleich festhalten</b>
                  <small>
                    Der Nachweis liegt schon vor; du trägst Datum und Ergebnis ein. Die Mail geht
                    trotzdem raus.
                  </small>
                </span>
              </KlickZeile>
            </li>
          </ul>
        )}
      </Sheet>
    );

  // ── 3a Aufforderung schicken ──
  if (schritt === 'aufforderung')
    return (
      <Sheet
        title="Aufforderung schicken"
        onClose={schliessen}
        zurueck={() => setSchritt('weg')}
        beschaeftigt={arbeitet}
        mittel
        knoepfe={
          <FensterKnopf disabled={arbeitet} onClick={() => speichern(false)}>
            {arbeitet ? 'Wird eingetragen …' : 'Aufforderung schicken'}
          </FensterKnopf>
        }
      >
        <p className={a.unterTitel}>{art.name}</p>
        {personZeile}
        <div className={`${n.kasten} ${n.kastenBlau}`} aria-label="Was passiert">
          <span>
            {name} kommt in die Gruppe „Nachweis: {art.name}“.
          </span>
          <span>{mailSatz(vor)}</span>
          <span>
            Sobald der Nachweis da ist, nimmt eine Vertrauensperson Einsicht und hält sie hier fest.
          </span>
        </div>
        {fehlerZeile}
      </Sheet>
    );

  // ── 3b Einsicht gleich festhalten ──
  const pruef = einsichtFehler(w, einst.ab, heute);
  const plan =
    !pruef && w.ergebnis
      ? einsichtPlan({
          einstellungen: einst,
          eingesehenAm: w.eingesehenAm,
          ausgestelltAm: w.ausgestelltAm || null,
          // Die Aufgabe, die der Ablauf beim Eintragen anlegt (gemessen M13: steht schon beim Antworten).
          aufgabe: { titel: NACHWEIS_AUFGABE_ERSTE, angelegt: heute },
          heute,
        })
      : null;
  const folge = plan && w.ergebnis ? einsichtFolgeTexte(plan, einst, w.ergebnis, null) : [];
  return (
    <Sheet
      title="Einsicht festhalten"
      onClose={schliessen}
      zurueck={() => setSchritt('weg')}
      beschaeftigt={arbeitet}
      mittel
      knoepfe={
        <FensterKnopf disabled={arbeitet || !!pruef || !w.ergebnis} onClick={() => speichern(true)}>
          {arbeitet ? 'Wird festgehalten …' : 'Eintragen und festhalten'}
        </FensterKnopf>
      }
    >
      <div className={n.einsichtKopf}>
        <b>{name}</b>
        <span>· {art.name} · noch nicht in der Gruppe</span>
      </div>
      <EinsichtFelder
        w={w}
        setW={setW}
        ab={einst.ab}
        heute={heute}
        pruef={pruef}
        fehler={fehler}
        folge={folge}
        vorweg={`${name} kommt in die Gruppe „Nachweis: ${art.name}“. ${mailSatz(vor)}`}
      />
    </Sheet>
  );
}
