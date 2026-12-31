import { useMemo, useState, type ReactNode } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  vorgabenText,
  vorgabenVollstaendig,
  type NeuePersonVorgaben,
  type Stammdaten,
} from '@shared/anmeldung/vorbereiten';
import { LoeschdatumVorbei, ablaeufeEinrichten, absenderAus } from './ablaeufe';
import {
  anmeldeBedingungen,
  anmeldenVorbereiten,
  darfAblaeufeEinrichten,
  freigeben,
  leitungsKandidaten,
  meineId,
  stammdaten,
  standardMailAn,
  type LeitungsKandidat,
} from './einrichten';
import { pflichtNachziehen } from './formularFelder';
import { SofortLoeschenFrage } from './SofortLoeschenFrage';
import { gemeindeVorgaben } from './gemeinde';
import { FREIGEBEN_OHNE_ROUTINEN } from './anfrageSchalter';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';

/**
 * **Freigeben** (A3, erweitert in A6-2 #548). Vorher richtet es ein, was ChurchTools zum Anmelden braucht
 * (gemessen 14.10.2026): eine **Leitung** – Alwin: „beim Freigeben auswählen“ – und die **Vorgaben für neue
 * Personen** (einmal je Gemeinde, `gemeinde.ts`). Danach fragt es ChurchTools wie ein Gast, ob Anmeldungen
 * angenommen werden, und sagt sonst, was fehlt.
 *
 * A9-1: Dabei richtet es die **Bestätigungsmails** ein (Routinen „Platz“ und „Warteliste“, Standard-Mail aus). Absender
 * ist, wer freigibt – wenn er zur Leitung gehört, sonst die erste gewählte Leitung. Fehlt das Recht „Routinen
 * verwalten“, wird trotzdem freigegeben; ChurchTools schickt dann seine Standard-Mail, und die Meldung sagt das.
 */
export function FreigebenFenster({
  id,
  formularAdresse,
  hinweis,
  ohneWarteplatz = false,
  anfragen,
  onClose,
  onFreigegeben,
}: {
  id: number;
  /** Formular-Seite der Gemeinde – ohne sie kann sich niemand anmelden, also kein Freigeben (A6-2). */
  formularAdresse: string | null;
  /** Was vor dem Freigeben zu wissen ist (Zeitraum, Termin, Bankverbindung). */
  hinweis: ReactNode;
  /** G3: Bei „höchstens … Anmeldungen“ nennt die Mail keinen Platz auf der Warteliste. */
  ohneWarteplatz?: boolean;
  /** Bestätigt die Leitung jede Anmeldung (H3)? Dann geht es nicht ohne unsere Mails. */
  anfragen: boolean;
  onClose: () => void;
  onFreigegeben: (text: string) => void;
}) {
  const geladen = useLaden(
    () =>
      Promise.all([
        leitungsKandidaten(id),
        meineId(),
        // Die Stammdaten nur einmal laden – die Vorgaben brauchen sie auch.
        stammdaten().then(async (st) => [st, await gemeindeVorgaben(st)] as const),
      ]),
    [id],
  ).stand;
  const [kandidaten, ich, daten, vorgaben]: [
    LeitungsKandidat[] | null,
    number | null,
    Stammdaten | null,
    Partial<NeuePersonVorgaben> | null,
  ] =
    geladen.art === 'fertig'
      ? [geladen.daten[0], geladen.daten[1], geladen.daten[2][0], geladen.daten[2][1]]
      : [null, null, null, null];
  // Wer schon Leitung ist, bleibt gewählt; sonst die Person, die gerade freigibt. Geändert gilt das Eigene.
  const [eigeneWahl, setGewaehlt] = useState<Set<number> | null>(null);
  const gewaehlt = useMemo(() => {
    if (eigeneWahl) return eigeneWahl;
    if (geladen.art !== 'fertig') return new Set<number>();
    const [k, meine] = geladen.daten;
    const schon = k.filter((x) => x.leitung).map((x) => x.personId);
    return new Set(schon.length ? schon : [meine]);
  }, [eigeneWahl, geladen]);
  const [arbeitet, setArbeitet] = useState(false);
  const [eigenerFehler, setFehler] = useState<string | null>(null);
  const fehler = eigenerFehler ?? (geladen.art === 'fehler' ? geladen.fehler.text : null);
  /** A9-4 (D5): Beim Freigeben entfernte ChurchTools sofort Anmeldungen – erst fragen. */
  const [sofort, setSofort] = useState<LoeschdatumVorbei | null>(null);
  const [fehlt, setFehlt] = useState<string[] | null>(null);

  const umschalten = (p: number) => {
    const neu = new Set(gewaehlt);
    if (neu.has(p)) neu.delete(p);
    else neu.add(p);
    setGewaehlt(neu);
  };

  async function los(loeschenBestaetigt = false) {
    if (!vorgabenVollstaendig(vorgaben)) return;
    setArbeitet(true);
    setFehler(null);
    setSofort(null);
    try {
      await anmeldenVorbereiten(id, [...gewaehlt], vorgaben);
      const mails = await darfAblaeufeEinrichten(id);
      const absender = absenderAus(gewaehlt, ich);
      if (mails)
        await ablaeufeEinrichten(id, absender, undefined, undefined, { loeschenBestaetigt });
      else if (anfragen) throw new ApiError(403, FREIGEBEN_OHNE_ROUTINEN);
      // Ohne das Recht auf Abläufe: die Standard-Mail von ChurchTools an (seit 15.12.2026 beim Anlegen aus) – sonst bekäme
      // niemand eine Bestätigung. Vor dem Freigeben: Scheitert es, bleibt die Veranstaltung ein Entwurf.
      else await standardMailAn(id);
      await pflichtNachziehen(id);
      await freigeben(id);
      // Schon Angemeldete (Freigabe zurückgenommen, ältere Veranstaltung) erst jetzt nachholen: Im Entwurf liefen ihre Läufe
      // nicht los – und beim Freigeben dann über die wieder eingeschaltete Bestätigung (echte Prüfung #866, 05.11.2026).
      if (mails)
        await ablaeufeEinrichten(id, absender, undefined, undefined, { loeschenBestaetigt });
      const offen = await anmeldeBedingungen(id);
      if (offen.length === 0) {
        onFreigegeben(
          mails
            ? 'Freigegeben – Gäste können sich anmelden, sobald der Zeitraum läuft.'
            : 'Freigegeben. Die Bestätigungsmails konnte die Erweiterung nicht einrichten (dir fehlt in ChurchTools das Recht „Routinen verwalten“) – ChurchTools schickt seine Standard-Mail ohne Betrag.',
        );
        return;
      }
      setFehlt(offen);
    } catch (e) {
      // A9-4 (D5): z. B. aus dem Archiv zurückgeholt, das Löschdatum ist vorbei, und es sind noch Anmeldungen da.
      if (e instanceof LoeschdatumVorbei) setSofort(e);
      else setFehler(fehlerMeldung(e).text);
    }
    setArbeitet(false);
  }

  if (sofort)
    return (
      <SofortLoeschenFrage
        frage={sofort}
        wann="Beim Freigeben"
        knopf="Trotzdem freigeben"
        arbeitet={arbeitet}
        onWeiter={() => void los(true)}
        onZurueck={() => setSofort(null)}
        onClose={onClose}
      />
    );

  if (fehlt)
    return (
      <Sheet
        title="Freigegeben – aber noch nicht offen"
        onClose={() => onFreigegeben('Freigegeben.')}
        cancelLabel={null}
        knoepfe={
          <FensterKnopf onClick={() => onFreigegeben('Freigegeben.')}>Verstanden</FensterKnopf>
        }
      >
        <p className={f.hinweis}>ChurchTools nimmt noch keine Anmeldungen an:</p>
        <ul className={f.liste}>
          {fehlt.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Sheet>
    );

  const vorgabenOk = vorgabenVollstaendig(vorgaben);
  return (
    <Sheet
      title="Freigeben?"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={arbeitet || !vorgabenOk || gewaehlt.size === 0 || !formularAdresse}
          onClick={() => void los()}
        >
          {arbeitet ? 'Wird freigegeben …' : 'Jetzt freigeben'}
        </FensterKnopf>
      }
    >
      {hinweis}
      <div className={f.feld}>
        <span>Leitung (Ansprechpartner, sieht die Anmeldungen in ChurchTools)</span>
        {kandidaten === null && !fehler ? (
          <p className={f.hinweis}>Wird geladen …</p>
        ) : (
          <div className={f.optionen}>
            {(kandidaten ?? []).map((k) => (
              <button
                key={k.personId}
                type="button"
                className={f.option}
                aria-pressed={gewaehlt.has(k.personId)}
                onClick={() => umschalten(k.personId)}
              >
                {k.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {daten && vorgaben && (
        <p className={f.hinweis}>
          {vorgabenOk
            ? `Neue Personen bekommen in ChurchTools: ${vorgabenText(vorgaben, daten)}.`
            : 'Für neue Personen ist noch nicht festgelegt, welchen Status, Standort und Bereich sie bekommen. Das legt ein Gruppen-Admin einmal für die Gemeinde fest (Startseite → Einstellungen).'}
        </p>
      )}
      <p className={f.hinweis}>
        {anfragen
          ? 'Nach dem Anmelden schickt ChurchTools jeder Person „Anfrage eingegangen“. Bestätigt ihr sie, kommt die Bestätigung'
          : 'Nach dem Anmelden schickt ChurchTools jeder Person eine Bestätigung'}{' '}
        – mit Betrag, Bankdaten und dem Link zu „Deine Anmeldung“
        {ohneWarteplatz ? '' : ', auf der Warteliste mit ihrem Platz'}. Absender ist die Leitung.
      </p>
      {!formularAdresse && (
        <p className={f.fehler}>
          Es gibt noch keine Adresse für das Anmeldeformular – ohne sie kann sich niemand anmelden.
          Das legt ein Gruppen-Admin einmal fest (Startseite → Einstellungen).
        </p>
      )}
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}
