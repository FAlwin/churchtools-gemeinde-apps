import { useNeuAnlegen } from '@ui/bedienung/NeuAnlegen';
import { useLauf } from '@ui/einrichtung/useLauf';
import { Angehalten } from '@shared/ct/lauf';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { gemeindeZeitzone, heuteImKalender } from '@shared/ct/zeit';
import { ladeStart } from './start';
import { ladeUebersicht } from './veranstaltungen';
import { grenzenNachziehen } from './begrenzungNachziehen';
import { anlegenMoeglich, anmeldungsArt, istGruppenAdmin } from './einrichten';
import { gemerktVergessen } from './gemerkt';
import { datumText } from './anzeige';
import { Startseite } from './Startseite';
import { adresseFuer, reiterAusAdresse, sichtbareReiter, type ReiterId } from './reiter';
import { nachweiseAbzeichen } from './aufmerksamkeitArten';
import { useAdressWaechter } from './useAdressWaechter';
import { VeranstaltungSeite, type Reiter } from './VeranstaltungSeite';
import { NeueVeranstaltung } from './NeueVeranstaltung';
import { ArchivSeite } from './ArchivSeite';
import { NachweisSeite, type NachweisFilter } from './NachweisSeite';
import { nachweisEinstieg } from './nachweisArten';
import { nachweiseBeimOeffnen } from './nachweisEintragen';
import { Assistent, FRAGE_ZUGRIFF, type AssistentProps } from './Assistent';
import { ladeLage } from './einrichtungDaten';
import { GemeindeFenster } from './GemeindeFenster';
import { ErstEinrichten } from './ErstEinrichten';
import { gemeindeEinstellungen } from './gemeinde';
import { RueckgaengigLeiste, type Aenderung } from './Rueckgaengig';
import { fehlerZustand, type Zustand } from './zustand';
import {
  ErweiterungsRahmen,
  ErweiterungsSeite,
  type SeitenZustand,
} from '@ui/erweiterung/ErweiterungsSeite';

/**
 * Die Anmeldungen in ChurchTools: Wer angemeldet ist, seine Gruppen (#474, A1), deren Veranstaltungen
 * (#480, A2) und das Anlegen und Einrichten (#486, A3). Erst Person und Gruppen, dann Veranstaltungen und
 * Anlege-Rechte – scheitert eines vorübergehend, gibt es „Erneut versuchen“ statt einer halben Seite.
 *
 * Welche Seite offen ist, steht in der Adresse (`#/v/91` = Veranstaltung 91, `#/archiv` = Archiv, `#/nachweise/arten` = die
 * Nachweis-Arten, N1b), damit Neuladen und der Zurück-Knopf des Browsers funktionieren. Die Startseite hat seit Paket A3
 * Reiter (`#/veranstaltungen`, `#/nachweise`; Start ohne Adresse); „Zurück“ aus einer Seite führt in den Reiter, von dem
 * man kam.
 *
 * Über jeder Seite steht nach einer Änderung die Leiste „Rückgängig“ (A4-Nachtrag) – auch nach einem
 * Seitenwechsel, denn nach dem Archivieren geht es zur Übersicht.
 */
type Ansicht =
  | { art: 'start'; hash: string }
  | { art: 'veranstaltung'; id: number; reiter?: Reiter }
  | { art: 'archiv' }
  | { art: 'nachweise'; filter: NachweisFilter };

function ansichtAusAdresse(): Ansicht {
  // `#/v/91` = je nach Stand (U1: Entwurf → Vorbereiten, freigegeben → Anmeldungen), `#/v/91/vorbereiten`,
  // `#/v/91/formular` (A5), `#/v/91/anmeldungen` (A7), `#/v/91/einteilung` (H4). `…/gestaltung` war bis zum Umbau am 13.10.2026 ein eigener
  // Reiter – alte Lesezeichen landen im Baukasten, der die Gestaltung enthält.
  const m = /^#\/v\/(\d+)(?:\/(vorbereiten|formular|gestaltung|anmeldungen|einteilung))?$/.exec(
    window.location.hash,
  );
  if (m)
    return {
      art: 'veranstaltung',
      id: Number(m[1]),
      reiter: m[2] === 'gestaltung' ? 'formular' : (m[2] as Reiter | undefined),
    };
  if (window.location.hash === '#/archiv') return { art: 'archiv' };
  if (window.location.hash === '#/nachweise/arten') return { art: 'nachweise', filter: 'alle' };
  // Die Ansicht „Braucht Aufmerksamkeit“ (N2a): von der Startseite aus, per Lesezeichen erreichbar.
  if (window.location.hash === '#/nachweise/aufmerksam')
    return { art: 'nachweise', filter: 'aufmerksam' };
  // Alles andere gehört der Startseite; welcher Reiter es ist, klärt sich erst, wenn bekannt ist, was die Person sieht.
  return { art: 'start', hash: window.location.hash };
}

/** Alles für die Startseite, frisch gelesen – auch nach „Rückgängig“, Freigeben oder Einrichten (Fund 22). */
async function startseiteLesen() {
  gemerktVergessen();
  const start = await ladeStart();
  const teamIds = start.gruppen.map((g) => g.id);
  // Erst die Gruppenart: Die Übersicht erkennt daran Veranstaltungen, deren Einstellungen in
  // ChurchTools überschrieben wurden, und repariert sie (A5). Das Anlegen-Recht je Team läuft daneben
  // (Fund 22: vorher davor, 0,8 s) – es fragt die Gruppenart nicht noch einmal (`gemerkt`).
  const artId = await anmeldungsArt();
  const gemeindeLesen = gemeindeEinstellungen();
  const [anlegen, uebersicht, admin, gemeinde, nachweise, lage] = await Promise.all([
    anlegenMoeglich(teamIds),
    ladeUebersicht(start.gruppen, new Date(), artId),
    istGruppenAdmin(),
    gemeindeLesen,
    // Der Einstieg „Nachweise“ (N1b): wirft nie – ist er nicht lesbar, fehlt nur die Karte.
    nachweisEinstieg(new Set(start.gruppen.filter((g) => g.leitung).map((g) => g.id))),
    ladeLage(async () => !(await gemeindeLesen).formularAdresse),
  ]);
  // G3: „Höchstens … Anmeldungen“ – nebenher, die Startseite wartet nicht darauf.
  void grenzenNachziehen(uebersicht.einteilung.anstehend);
  return {
    start,
    uebersicht,
    anlegen,
    admin,
    lage,
    nachweise,
    formular: gemeinde.formularAdresse,
    zahlarten: gemeinde.zahlarten,
  };
}

export function App() {
  const [zustand, setZustand] = useState<Zustand>({ art: 'laedt' });
  const [ansicht, setAnsicht] = useState<Ansicht>(ansichtAusAdresse);
  const [neu, setNeu] = useState(false);
  const handy = useMedienAbfrage(HANDY_BREITE);
  /** Das Fenster „Einstellungen“ – mit den Feldern der Gemeinde oder gleich mit der Prüfliste der Einrichtung. */
  const [einstellungen, setEinstellungen] = useState<'formular' | 'pruefung' | null>(null);
  /** Der Einrichtungsassistent; `schritt: null` = nur die Vorschau („Beheben …“). */
  const [assistent, setAssistent] = useState<Pick<
    AssistentProps,
    'schritt' | 'aendern' | 'einladung'
  > | null>(null);
  const [aenderung, setAenderungRoh] = useState<(Aenderung & { nr: number }) | null>(null);
  // Jede Änderung bekommt eine neue Leiste – auch wenn der Text gleich lautet („Preise gespeichert.“).
  const setAenderung = useCallback(
    (a: Aenderung | null) =>
      setAenderungRoh((alt) => (a ? { ...a, nr: (alt?.nr ?? 0) + 1 } : null)),
    [],
  );
  /** Zählt hoch, wenn die offene Seite neu laden soll (nach „Rückgängig“). */
  const [stand, setStand] = useState(0);
  const zeitzone = gemeindeZeitzone();
  const heute = heuteImKalender();

  const laden = useCallback(() => {
    setZustand({ art: 'laedt' });
    startseiteLesen().then(
      (d) => setZustand({ art: 'fertig', ...d }),
      (e: unknown) => setZustand(fehlerZustand(e)),
    );
  }, []);
  const { starten } = useLauf();
  /** Nach dem Assistenten: mit Geduld, falls ChurchTools gerade bremst; so lange bleibt die Seite stehen. */
  const nachEinrichtung = () => {
    starten()
      .lesen(startseiteLesen)
      .then(
        (d) => setZustand({ art: 'fertig', ...d }),
        (e: unknown) => {
          if (!(e instanceof Angehalten)) setZustand(fehlerZustand(e));
        },
      );
  };

  useEffect(laden, [laden]);

  // N3c: Öffnet eine Vertrauensperson oder ein Admin die Erweiterung, trägt sie im Hintergrund ein, wer einen Nachweis braucht
  // – einmal je Seite (`nachweiseBeimOeffnen` merkt sich den Lauf), sichtbar nur als stille Meldung.
  const geladen = zustand.art === 'fertig';
  useEffect(() => {
    if (!geladen) return;
    void nachweiseBeimOeffnen().then((text) => {
      if (text) setAenderung({ text, rueckgaengig: null });
    });
  }, [geladen, setAenderung]);

  const verlassen = useAdressWaechter(() => setAnsicht(ansichtAusAdresse()));

  const oeffnen = (id: number) => {
    window.location.hash = `#/v/${id}`;
  };
  const nachweiseOeffnen = (filter: NachweisFilter) => {
    window.location.hash = filter === 'aufmerksam' ? '#/nachweise/aufmerksam' : '#/nachweise/arten';
  };

  const fertig = zustand.art === 'fertig' ? zustand : null;
  const reiterListe = sichtbareReiter(
    !!fertig?.nachweise,
    nachweiseAbzeichen(fertig?.nachweise ?? undefined, fertig?.uebersicht.hinweise ?? [], heute),
  );
  // „Zurück“ führt in den Reiter, von dem man kam – gemerkt, solange die Startseite offen ist (Muster des Dienstplaners).
  // Ohne Vorgeschichte (Lesezeichen auf eine Veranstaltung) ist es der Reiter, zu dem die Seite gehört.
  const herkunft = useRef<ReiterId>('veranstaltungen');
  if (ansicht.art === 'start') herkunft.current = reiterAusAdresse(ansicht.hash, reiterListe);
  const zurUebersicht = () => {
    window.location.hash = adresseFuer(herkunft.current);
    laden();
  };

  const anlegeTeams = fertig
    ? fertig.start.gruppen.filter((g) => fertig.anlegen.teamIds.includes(g.id))
    : [];

  // „Neue Veranstaltung“ (R3): am Rechner/iPad grün im Kopf, am Handy das schwebende Plus (`useNeuAnlegen`).
  const neuKnopf = useNeuAnlegen({
    label: 'Neue Veranstaltung',
    onClick: () => setNeu(true),
    sichtbar: anlegeTeams.length > 0 && !!fertig?.formular,
  });

  const leiste = aenderung && (
    <RueckgaengigLeiste
      key={aenderung.nr}
      aenderung={aenderung}
      oben={ansicht.art === 'veranstaltung' && ansicht.reiter === 'einteilung'}
      onSchliessen={() => setAenderung(null)}
      onRueckgaengig={() => {
        // Die App merkt sich, dass zurückgenommen ist: Die Übersicht lädt gleich neu und baut die Leiste
        // dabei neu auf – sonst böte sie danach wieder „Rückgängig“ an (Durchklicken 13.10.2026).
        setAenderung({ text: 'Rückgängig gemacht.', rueckgaengig: null });
        if (ansicht.art === 'start') laden();
        else setStand((x) => x + 1);
      }}
    />
  );

  if (ansicht.art === 'veranstaltung') {
    return (
      <ErweiterungsRahmen>
        {leiste}
        <VeranstaltungSeite
          key={`${ansicht.id}-${stand}`}
          id={ansicht.id}
          reiter={ansicht.reiter}
          onReiter={(r) => {
            window.location.hash = `#/v/${ansicht.id}/${r}`;
          }}
          gemeinde={fertig?.start.gemeinde ?? null}
          formularAdresse={fertig?.formular ?? null}
          zahlarten={fertig?.zahlarten}
          zeitzone={zeitzone}
          teams={fertig?.start.gruppen ?? []}
          verlassen={verlassen}
          onZurueck={zurUebersicht}
          onGeaendert={(a, weg) => {
            setAenderung(a);
            if (weg) zurUebersicht();
          }}
        />
      </ErweiterungsRahmen>
    );
  }

  if (ansicht.art === 'nachweise') {
    return (
      <ErweiterungsRahmen>
        {leiste}
        <NachweisSeite
          key={stand}
          gemeinde={fertig?.start.gemeinde ?? null}
          filter={ansicht.filter}
          onFilter={nachweiseOeffnen}
          onZurueck={zurUebersicht}
          onEinrichtung={() => {
            setEinstellungen('pruefung');
            zurUebersicht();
          }}
          onGeaendert={setAenderung}
        />
      </ErweiterungsRahmen>
    );
  }

  if (ansicht.art === 'archiv') {
    return (
      <ErweiterungsRahmen>
        {leiste}
        {fertig?.anlegen.artId ? (
          <ArchivSeite
            key={stand}
            artId={fertig.anlegen.artId}
            onZurueck={zurUebersicht}
            onGeaendert={setAenderung}
          />
        ) : (
          <p>Wird geladen …</p>
        )}
      </ErweiterungsRahmen>
    );
  }

  // Der Rahmen (Kopf, Laden, Fehlerkasten, Fuß) ist für alle Erweiterungen derselbe (`ui/erweiterung`).
  const aktiv = reiterAusAdresse(ansicht.hash, reiterListe);
  const seite: SeitenZustand =
    zustand.art === 'fertig'
      ? { art: 'fertig', vorname: zustand.start.vorname, gemeinde: zustand.start.gemeinde }
      : zustand.art === 'fehler'
        ? { art: 'fehler', fehler: { text: zustand.text, nochmal: zustand.nochmal } }
        : { art: 'laedt' };

  return (
    <ErweiterungsSeite
      app="Anmeldungen"
      handy={handy}
      zustand={seite}
      nebenGruss={datumText(heute)}
      onNochmal={laden}
      // „Einstellungen“ ist der letzte Reiter (E24, B8b) – vorher ein Knopf im Kopf neben „Neue Veranstaltung“.
      einstellungen={
        fertig && (fertig.admin || fertig.lage.verwalten)
          ? { onOeffnen: () => setEinstellungen('formular'), offen: einstellungen !== null }
          : undefined
      }
      kopfAktion={neuKnopf.kopf ?? undefined}
      // Die Reiter erst zeigen, wenn klar ist, wer was darf – sonst taucht „Nachweise“ nachträglich auf.
      bereiche={
        fertig?.formular
          ? {
              reiter: reiterListe,
              aktiv,
              onWechsel: (id) => {
                window.location.hash = adresseFuer(id);
              },
            }
          : undefined
      }
      hinweis={
        // Solange „Erst einrichten“ dasteht, sagt schon die Karte, was zu tun ist.
        !!fertig?.formular &&
        fertig.anlegen.artId === null &&
        'In dieser Gemeinde fehlt der Gruppentyp „Anmeldung“ – ohne ihn lassen sich keine Veranstaltungen anlegen. Wer Berechtigungen verwalten darf, legt ihn unter „Einstellungen“, „Einrichtung“ an.'
      }
    >
      {neuKnopf.schwebend}
      {leiste}
      {fertig && !fertig.formular && (
        <ErstEinrichten
          admin={fertig.admin}
          lage={fertig.lage}
          onEinrichten={() => setAssistent({ schritt: FRAGE_ZUGRIFF, aendern: false })}
          onEinstellungen={() => setEinstellungen('formular')}
        />
      )}
      {fertig?.formular && (
        <Startseite
          start={fertig.start}
          uebersicht={fertig.uebersicht}
          heute={heute}
          zeitzone={zeitzone}
          reiter={aktiv}
          onReiter={(id) => {
            window.location.hash = adresseFuer(id);
          }}
          neu={neuKnopf.kopf}
          onOeffnen={oeffnen}
          admin={fertig.admin}
          onGeaendert={(a) => {
            setAenderung(a);
            laden();
          }}
          nachweise={fertig.nachweise ?? undefined}
          onNachweise={fertig.nachweise ? nachweiseOeffnen : undefined}
          onArchiv={
            fertig.anlegen.artId !== null
              ? () => {
                  window.location.hash = '#/archiv';
                }
              : undefined
          }
        />
      )}

      {assistent && (
        <Assistent
          schritt={assistent.schritt}
          aendern={assistent.aendern}
          einladung={assistent.einladung}
          fertigKnopf={assistent.aendern ? 'Zur Prüfliste' : 'Weiter zur Adresse'}
          onSchliessen={(gelaufen) => {
            setAssistent(null);
            if (gelaufen) nachEinrichtung();
          }}
          onFertig={() => {
            setEinstellungen(assistent.aendern ? 'pruefung' : 'formular');
            setAssistent(null);
            laden();
          }}
        />
      )}
      {einstellungen && fertig && (
        <GemeindeFenster
          lage={fertig.lage}
          anfang={einstellungen}
          onAssistent={(schritt, einladung) => {
            setEinstellungen(null);
            setAssistent({ schritt, aendern: true, einladung });
          }}
          onClose={() => setEinstellungen(null)}
          onGespeichert={(text) => {
            setEinstellungen(null);
            setAenderung({ text, rueckgaengig: null });
            // Die Adresse der Formular-Seite schaltet die Erweiterung frei – also neu laden.
            laden();
          }}
        />
      )}
      {neu && fertig && fertig.anlegen.artId !== null && (
        <NeueVeranstaltung
          teams={anlegeTeams}
          artId={fertig.anlegen.artId}
          onClose={() => setNeu(false)}
          onFertig={(id) => {
            setNeu(false);
            oeffnen(id);
          }}
        />
      )}
    </ErweiterungsSeite>
  );
}
