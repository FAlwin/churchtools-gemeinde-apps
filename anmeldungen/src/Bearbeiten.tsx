import { useEffect, useMemo, useRef, useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { useKopieren } from '@ui/bedienung/useKopieren';
import { Segment } from '@ui/bedienung/Segment';
import { ctBasis } from '@ui/ct/basis';
import { heuteImKalender } from '@shared/ct/zeit';
import { mailGueltig, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { Begrenzung } from '@shared/anmeldung/begrenzung';
import { mehrerePersonen } from '@shared/anmeldung/teilnehmende';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import type { Bezahlung } from '@shared/anmeldung/bezahlung';
import { fristAmProblem } from '@shared/anmeldung/zahlungsziel';
import {
  anmeldeLink,
  mitGewaehltemTermin,
  ortszeitAus,
  terminAusCt,
  terminWann,
  utcAus,
} from '@shared/anmeldung/termin';
import {
  aendereEinstellungen,
  kalenderListe,
  legeTerminAn,
  termineIn,
  type AnmeldeEinstellungen,
} from './einrichten';
import { speichereAnmeldungMitGrenze } from './begrenzungNachziehen';
import { schlussPruefen } from './bezahlungSpeichern';
import { VERLAUF_BLEIBT, datumText, schlussVorLoeschenText } from './anzeige';
import { ablaeufeEinrichten, type AblaufStand } from './ablaeufe';
import { anmeldeschlussAm, letzterAnmeldetag } from '@shared/anmeldung/ablaeufe';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { loeschDatum } from '@shared/anmeldung/termin';
import { AnfrageWahl } from './AnfrageWahl';
import { gleicheRegel } from './anfrageRegel';
import { anfrageRegelSpeichern } from './anfrageSchalter';
import { useSpeichern } from './useSpeichern';
import f from './Formular.module.scss';
import { plusTage } from '@shared/ct/datum';

/**
 * **Die Fenster zum Einrichten einer Veranstaltung** (A3, #486). Jedes speichert über `einrichten.ts`
 * – dort wird nachgelesen –, meldet Fehler im Fenster und schließt erst, wenn ChurchTools übernommen hat.
 */

export function Fehler({ text }: { text: string | null }) {
  return text ? (
    <p className={f.fehler} role="alert">
      {text}
    </p>
  ) : null;
}

/**
 * Der Link zur Anmeldung – **als Text zu sehen und mit einem Knopf zu kopieren** (Abnahme A3, Alwin
 * 13.10.2026: „ein Link als Text“). Lässt der Browser das Kopieren nicht zu, ist der Link markiert und
 * kann von Hand kopiert werden.
 */
function LinkKopieren({ link }: { link: string }) {
  const feld = useRef<HTMLTextAreaElement>(null);
  const { stand, kopieren } = useKopieren(link, feld);
  return (
    <div className={f.feld}>
      <span>Link zur Anmeldung</span>
      <div className={f.linkZeile}>
        <textarea
          ref={feld}
          className={f.linkText}
          readOnly
          rows={2}
          value={link}
          aria-label="Link zur Anmeldung"
          onFocus={(e) => e.target.select()}
        />
        <FensterKnopf art={stand === 'kopiert' ? 'hell' : 'zweit'} onClick={() => void kopieren()}>
          {stand === 'kopiert' ? 'Link kopiert' : 'Link kopieren'}
        </FensterKnopf>
      </div>
      {stand === 'vonHand' && (
        <small className={f.hinweis}>
          Der Browser lässt das Kopieren nicht zu – der Link ist markiert, kopiere ihn von Hand.
        </small>
      )}
    </div>
  );
}

// ── Termin ──────────────────────────────────────────────────────────────────────────────────────

/**
 * **Termin**: einen vorhandenen aus dem Kalender wählen oder einen neuen anlegen (Alwin, 12.10.2026:
 * „immer aus dem Kalender“). Datum und Ort werden kopiert, nicht verknüpft. Den Link zur Anmeldung trägt
 * die Erweiterung nur in Termine ein, die sie selbst anlegt – an fremden würde `PUT` alles andere
 * überschreiben (gemessen); dort steht der Link zum Kopieren da.
 */
export function TerminFenster({
  id,
  name,
  termin,
  zeitzone,
  formularAdresse,
  onClose,
  onGespeichert,
}: {
  id: number;
  name: string;
  /** Der bisherige Termin – „Neu anlegen“ beginnt mit seinen Angaben. */
  termin: OeffentlicheEinstellungen['termin'];
  zeitzone: string;
  /** Formular-Seite der Gemeinde – ohne sie gibt es keinen Link (A6-2). */
  formularAdresse: string | null;
  onClose: () => void;
  onGespeichert: () => void;
}) {
  const heute = heuteImKalender();
  const [art, setArt] = useState<'vorhanden' | 'neu'>('vorhanden');
  // Beim Kalender des gewählten Termins beginnen (A3-Abnahme: es begann beim ersten, z. B. „Bandproben“).
  const [kalenderId, setKalenderId] = useState<number | null>(termin?.kalenderId ?? null);
  const [suche, setSuche] = useState('');
  const [neu, setNeu] = useState({
    titel: name,
    tag: termin?.beginn.slice(0, 10) ?? heute,
    von: termin?.beginn.slice(11) ?? '10:00',
    bis: termin?.ende?.slice(11) ?? '12:00',
    bisTag:
      termin?.ende && termin.ende.slice(0, 10) !== termin.beginn.slice(0, 10)
        ? termin.ende.slice(0, 10)
        : '',
    ort: termin?.ort ?? '',
  });
  const { arbeitet, fehler, speichern } = useSpeichern(onGespeichert);

  const kalenderStand = useLaden(() => kalenderListe(), []).stand;
  const kalender = kalenderStand.art === 'fertig' ? kalenderStand.daten : null;

  const auswahl = useMemo(
    () => (kalender ?? []).filter((k) => art === 'vorhanden' || k.schreiben),
    [kalender, art],
  );
  // Gewählter Kalender muss zur Auswahl passen (beim Wechsel auf „neu“ fallen nicht beschreibbare weg).
  useEffect(() => {
    if (auswahl.length && !auswahl.some((k) => k.id === kalenderId)) setKalenderId(auswahl[0].id);
  }, [auswahl, kalenderId]);

  const termineStand = useLaden(
    () =>
      art !== 'vorhanden' || kalenderId === null
        ? null
        : termineIn(kalenderId, heute, plusTage(heute, 400)).then((t) =>
            t.sort((a, b) => a.startDate.localeCompare(b.startDate)),
          ),
    [art, kalenderId, heute],
  ).stand;
  const termine = termineStand.art === 'fertig' ? termineStand.daten : null;
  const ladeFehler =
    kalenderStand.art === 'fehler'
      ? kalenderStand.fehler.text
      : termineStand.art === 'fehler'
        ? termineStand.fehler.text
        : null;

  const gefiltert = (termine ?? []).filter((t) =>
    (t.title ?? '').toLowerCase().includes(suche.trim().toLowerCase()),
  );

  const endeNachBeginn = `${neu.bisTag || neu.tag}T${neu.bis}` > `${neu.tag}T${neu.von}`;
  const neuBereit =
    kalenderId !== null &&
    neu.titel.trim() !== '' &&
    neu.tag !== '' &&
    neu.von !== '' &&
    neu.bis !== '' &&
    endeNachBeginn;

  return (
    <Sheet
      title="Termin"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        // „Aus dem Kalender“: Ein Tipp auf den Termin übernimmt ihn – unten steht dann nur „Abbrechen“.
        art === 'neu' && kalenderId !== null ? (
          <FensterKnopf
            disabled={!neuBereit || arbeitet}
            onClick={() =>
              speichern(async () => {
                const termin = await legeTerminAn({
                  kalenderId: kalenderId,
                  titel: neu.titel.trim(),
                  beginn: `${neu.tag}T${neu.von}`,
                  ende: `${neu.bisTag || neu.tag}T${neu.bis}`,
                  ort: neu.ort.trim(),
                  link: formularAdresse ? anmeldeLink(formularAdresse, ctBasis(), id) : null,
                  zeitzone,
                });
                await aendereEinstellungen(id, (e) =>
                  mitGewaehltemTermin(e, terminAusCt(termin, zeitzone, kalenderId)),
                );
              })
            }
          >
            {arbeitet ? 'Wird angelegt …' : 'Termin anlegen und übernehmen'}
          </FensterKnopf>
        ) : null
      }
    >
      <div className={f.feld}>
        <Segment
          ariaLabel="Termin"
          value={art}
          onChange={setArt}
          options={[
            { value: 'vorhanden', label: 'Aus dem Kalender' },
            { value: 'neu', label: 'Neu anlegen' },
          ]}
        />
      </div>
      <Fehler text={ladeFehler} />
      {kalender === null && !ladeFehler ? (
        <p className={f.hinweis}>Kalender werden geladen …</p>
      ) : auswahl.length === 0 ? (
        <p className={f.hinweis}>
          {art === 'neu'
            ? 'Du darfst in keinem Kalender Termine anlegen. Frag die Verantwortlichen deiner Gemeinde nach dem Recht für den passenden Kalender.'
            : 'Du siehst keinen Kalender.'}
        </p>
      ) : (
        <label className={f.feld}>
          <span>Kalender</span>
          <select
            className={f.eingabe}
            value={kalenderId ?? ''}
            onChange={(e) => setKalenderId(Number(e.target.value))}
          >
            {auswahl.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {art === 'vorhanden' && kalenderId !== null && (
        <>
          <label className={f.feld}>
            <span>Suchen</span>
            <input className={f.eingabe} value={suche} onChange={(e) => setSuche(e.target.value)} />
          </label>
          {termine === null ? (
            <p className={f.hinweis}>Termine werden geladen …</p>
          ) : gefiltert.length === 0 ? (
            <p className={f.hinweis}>Keine Termine in den nächsten Monaten.</p>
          ) : (
            <ul className={f.optionen} aria-label="Termine">
              {gefiltert.slice(0, 30).map((t) => {
                const k = terminAusCt(t, zeitzone, kalenderId);
                return (
                  <li key={`${t.id}-${t.startDate}`} className={f.listenEintrag}>
                    <button
                      type="button"
                      className={f.option}
                      disabled={arbeitet}
                      onClick={() =>
                        speichern(() => aendereEinstellungen(id, (e) => mitGewaehltemTermin(e, k)))
                      }
                    >
                      {t.title}
                      <small>
                        {terminWann({ beginn: k.beginn, ende: null })}
                        {k.ort ? ` · ${k.ort}` : ''}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={f.hinweis} style={{ marginTop: 12 }}>
            In einen vorhandenen Termin trägt die Erweiterung nichts ein (sie würde sonst Räume,
            Dienste oder Bild darin überschreiben). Den Link zur Anmeldung kannst du dort selbst ins
            Feld „Link“ einfügen.
          </p>
          {formularAdresse && <LinkKopieren link={anmeldeLink(formularAdresse, ctBasis(), id)} />}
        </>
      )}

      {art === 'neu' && kalenderId !== null && (
        <>
          <label className={f.feld}>
            <span>Titel im Kalender</span>
            <input
              className={f.eingabe}
              value={neu.titel}
              onChange={(e) => setNeu({ ...neu, titel: e.target.value })}
            />
          </label>
          <div className={f.zeile}>
            <label className={f.feld}>
              <span>Datum</span>
              <input
                type="date"
                className={f.eingabe}
                value={neu.tag}
                onChange={(e) => setNeu({ ...neu, tag: e.target.value })}
              />
            </label>
            <label className={f.feld}>
              <span>bis (mehrtägig)</span>
              <input
                type="date"
                className={f.eingabe}
                value={neu.bisTag}
                min={neu.tag}
                onChange={(e) => setNeu({ ...neu, bisTag: e.target.value })}
              />
            </label>
          </div>
          <div className={f.zeile}>
            <label className={f.feld}>
              <span>Beginn</span>
              <input
                type="time"
                className={f.eingabe}
                value={neu.von}
                onChange={(e) => setNeu({ ...neu, von: e.target.value })}
              />
            </label>
            <label className={f.feld}>
              <span>Ende</span>
              <input
                type="time"
                className={f.eingabe}
                value={neu.bis}
                onChange={(e) => setNeu({ ...neu, bis: e.target.value })}
              />
            </label>
          </div>
          <label className={f.feld}>
            <span>Ort</span>
            <input
              className={f.eingabe}
              value={neu.ort}
              onChange={(e) => setNeu({ ...neu, ort: e.target.value })}
              placeholder="Gemeindesaal"
            />
          </label>
          {!endeNachBeginn && <p className={f.hinweis}>Das Ende muss nach dem Beginn liegen.</p>}
          <Fehler text={fehler} />
        </>
      )}
      {art === 'vorhanden' && <Fehler text={fehler} />}
    </Sheet>
  );
}

// ── Anmeldung ───────────────────────────────────────────────────────────────────────────────────

/** **Anmeldung**: Zeitraum, Plätze, Warteliste (ChurchTools) und wann die freien Plätze zu sehen sind (unsere Einstellung). */
export function AnmeldungFenster({
  id,
  anmeldung,
  plaetze,
  begrenzung,
  wer,
  kontakt,
  zeitzone,
  loeschDatum: geloeschtAm,
  bezahlung,
  anfragen,
  entwurf,
  onClose,
  onHalb,
  onGespeichert,
}: {
  id: number;
  anmeldung: AnmeldeEinstellungen;
  plaetze: OeffentlicheEinstellungen['plaetze'];
  /** G3: „höchstens … Anmeldungen“ – `null`: nach Personen. */
  begrenzung: Begrenzung | null;
  /** Meldet sich jeder nur selbst an, sind Anmeldungen und Personen dasselbe. */
  wer: OeffentlicheEinstellungen['wer'];
  /** Kontakt für Rückfragen (A6-4) – steht auf „Deine Anmeldung“. */
  kontakt: string;
  zeitzone: string;
  /**
   * Löschdatum, wie es in ChurchTools steht (A9-3a) – dann schließt die Anmeldung spätestens am Tag davor; kein oder ein
   * späterer Anmeldeschluss lässt sich nicht speichern.
   */
  loeschDatum: string | null;
  /** Ein festes Zahlungsziel verlangt einen Anmeldeschluss, der nicht danach liegt (`zahlungsziel.ts`). */
  bezahlung: Bezahlung;
  /** Bestätigt die Leitung jede Anmeldung (H3)? Steht nur in ChurchTools. */
  anfragen: AnfrageRegel;
  entwurf: boolean;
  onClose: () => void;
  /** Geschlossen, obwohl „Leitung bestätigt jede Anmeldung“ schon umgestellt ist (oder sein kann): Die Seite liest neu. */
  onHalb: () => void;
  onGespeichert: () => void;
}) {
  const tagVon = (iso: string | null) => (iso ? ortszeitAus(iso, zeitzone).slice(0, 10) : '');
  const uhrVon = (iso: string | null) => (iso ? ortszeitAus(iso, zeitzone).slice(11, 16) : '00:00');
  const [ab, setAb] = useState(tagVon(anmeldung.ab));
  const [abUhr, setAbUhr] = useState(uhrVon(anmeldung.ab));
  const [bis, setBis] = useState(tagVon(anmeldung.bis));
  // Unverändert bleibt der Zeitpunkt aus ChurchTools, wie er ist – auch mit Sekunden oder in der doppelten Stunde.
  const beginn = () => {
    if (!ab) return null;
    const uhr = abUhr || '00:00';
    if (ab === tagVon(anmeldung.ab) && uhr === uhrVon(anmeldung.ab)) return anmeldung.ab;
    return utcAus(`${ab}T${uhr}`, zeitzone);
  };
  const spaetestens = geloeschtAm ? letzterAnmeldetag(geloeschtAm) : null;
  const bisPasst = spaetestens === null || (!!bis && bis <= spaetestens);
  const zielProblem = fristAmProblem(bezahlung, bis || null);
  const [nach, setNach] = useState<'personen' | 'anmeldungen'>(
    begrenzung ? 'anmeldungen' : 'personen',
  );
  const [hoechstens, setHoechstens] = useState(begrenzung ? String(begrenzung.anmeldungen) : '');
  // G3: Nach Anmeldungen steht in ChurchTools die Sperrzahl – die eigene Grenze für Personen kommt aus den Einstellungen.
  const personen = begrenzung ? begrenzung.personen : anmeldung.maxPlaetze;
  const [max, setMax] = useState(personen === null ? '' : String(personen));
  const [warteliste, setWarteliste] = useState(anmeldung.warteliste);
  // Nach Anmeldungen ist „freie Plätze zeigen“ fest vorgegeben – zurück zu Personen beginnt es beim Üblichen.
  const zeigenStart = begrenzung ? neueEinstellungen('einfach').plaetze : plaetze;
  const [zeigen, setZeigen] = useState(zeigenStart.zeigen);
  const [knapp, setKnapp] = useState(String(zeigenStart.knappUnter));
  const [mail, setMail] = useState(kontakt);
  const [regel, setRegel] = useState(anfragen);
  // Der Schalter wird vor den Plätzen gespeichert. Scheitern die, bleibt das Fenster offen, und `anfragen` ist überholt.
  const [inCt, setInCt] = useState({ regel: anfragen, sicher: true });
  const halb = !inCt.sicher || !gleicheRegel(inCt.regel, anfragen);
  const { arbeitet, fehler, speichern } = useSpeichern(onGespeichert);
  const mailOk = !mail.trim() || mailGueltig(mail);

  const maxZahl = max.trim() === '' ? null : Number(max);
  const anmeldungenZahl = Number(hoechstens);
  const gueltig =
    (nach === 'personen' || (Number.isInteger(anmeldungenZahl) && anmeldungenZahl > 0)) &&
    (maxZahl === null || (Number.isInteger(maxZahl) && maxZahl > 0)) &&
    (!ab || !bis || ab <= bis) &&
    bisPasst &&
    !zielProblem &&
    (nach === 'anmeldungen' || (Number.isInteger(Number(knapp)) && Number(knapp) > 0)) &&
    mailOk;

  return (
    <Sheet
      title="Anmeldung"
      onClose={halb ? onHalb : onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={!gueltig || arbeitet}
          onClick={() =>
            speichern(async () => {
              await schlussPruefen(id, bis ? anmeldeschlussAm(bis, zeitzone) : null);
              // Vor den Plätzen: „höchstens … Anmeldungen“ zählt danach, ob eine Anfrage ihren Platz hält.
              await anfrageRegelSpeichern(
                id,
                inCt.sicher ? inCt.regel : null,
                regel,
                entwurf,
                (r) => setInCt((x) => ({ regel: r ?? x.regel, sicher: r !== null })),
              );
              await speichereAnmeldungMitGrenze(
                id,
                {
                  maxPlaetze: maxZahl,
                  warteliste,
                  ab: beginn(),
                  bis: bis ? anmeldeschlussAm(bis, zeitzone) : null,
                },
                nach === 'anmeldungen' ? { anmeldungen: anmeldungenZahl, personen: maxZahl } : null,
                (e) => ({
                  ...e,
                  plaetze: { zeigen, knappUnter: Number(knapp) },
                  kontakt: mail.trim(),
                }),
              );
            })
          }
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <div className={f.zeile}>
        <label className={f.feld}>
          <span>Anmeldung ab</span>
          <input
            type="date"
            className={f.eingabe}
            value={ab}
            onChange={(e) => setAb(e.target.value)}
          />
        </label>
        <label className={f.feld}>
          <span>Uhrzeit</span>
          <input
            type="time"
            className={f.eingabe}
            value={abUhr}
            onChange={(e) => setAbUhr(e.target.value)}
          />
        </label>
      </div>
      <label className={f.feld}>
        <span>Anmeldeschluss</span>
        <input
          type="date"
          className={f.eingabe}
          value={bis}
          max={spaetestens ?? undefined}
          onChange={(e) => setBis(e.target.value)}
        />
      </label>
      {geloeschtAm && (
        <p className={bisPasst ? f.hinweis : f.fehler}>
          Am {datumText(geloeschtAm)} entfernt ChurchTools alle Anmeldungen (Datenschutz).{' '}
          {schlussVorLoeschenText(geloeschtAm)}
        </p>
      )}
      {zielProblem && (
        <p className={f.fehler}>{zielProblem} Das Zahlungsziel änderst du bei „Bezahlung“.</p>
      )}
      {!ab && <p className={f.hinweis}>Ohne Beginn nimmt ChurchTools keine Anmeldungen an.</p>}
      <div className={f.feld}>
        <span>Begrenzen nach</span>
        <Segment
          ariaLabel="Begrenzen nach"
          value={nach}
          onChange={setNach}
          options={[
            { value: 'personen', label: 'Personen' },
            { value: 'anmeldungen', label: 'Anmeldungen' },
          ]}
        />
      </div>
      {nach === 'anmeldungen' && (
        <>
          <label className={f.feld}>
            <span>Höchstens … Anmeldungen</span>
            <input
              className={f.eingabe}
              inputMode="numeric"
              value={hoechstens}
              onChange={(e) => setHoechstens(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <p className={f.hinweis}>
            {mehrerePersonen(wer)
              ? 'Gezählt wird, wenn jemand mit Bearbeiten-Recht die Anmeldungen öffnet. Bis dahin können mehr ankommen. Tipp: Lasst die Veranstaltung beim Anmeldestart offen.'
              : 'Hier meldet sich jeder nur selbst an – die Grenze gilt von Anfang an.'}
          </p>
        </>
      )}
      <label className={f.feld}>
        <span>
          {nach === 'anmeldungen'
            ? 'Zusätzlich höchstens … Personen (leer = unbegrenzt)'
            : 'Plätze (leer = unbegrenzt)'}
        </span>
        <input
          className={f.eingabe}
          inputMode="numeric"
          value={max}
          onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <div className={f.feld}>
        <span>Wenn alles belegt ist</span>
        <Segment
          ariaLabel="Wenn alles belegt ist"
          value={warteliste ? 'ja' : 'nein'}
          onChange={(v) => setWarteliste(v === 'ja')}
          options={[
            { value: 'ja', label: 'Warteliste' },
            { value: 'nein', label: 'Anmeldung zu' },
          ]}
        />
      </div>
      <AnfrageWahl
        id={id}
        entwurf={entwurf}
        geladen={anfragen}
        alt={inCt.regel}
        neu={regel}
        onAendern={setRegel}
        nach={nach}
        grenze={nach === 'anmeldungen' ? anmeldungenZahl || null : maxZahl}
        warteliste={warteliste}
      />
      {nach === 'anmeldungen' ? (
        <p className={f.hinweis}>
          Im Formular steht vorher keine Zahl. Ist es voll, steht dort „ausgebucht“.
        </p>
      ) : (
        <div className={f.feld}>
          <span>Freie Plätze im Formular zeigen</span>
          <Segment
            ariaLabel="Freie Plätze zeigen"
            value={zeigen}
            onChange={setZeigen}
            options={[
              { value: 'immer', label: 'Immer' },
              { value: 'knapp', label: 'Wenn knapp' },
              { value: 'nie', label: 'Nie' },
            ]}
          />
        </div>
      )}
      {nach === 'personen' && zeigen === 'knapp' && (
        <label className={f.feld}>
          <span>Knapp heißt: weniger als … frei</span>
          <input
            className={f.eingabe}
            inputMode="numeric"
            value={knapp}
            onChange={(e) => setKnapp(e.target.value.replace(/\D/g, ''))}
          />
        </label>
      )}
      <label className={f.feld}>
        <span>Kontakt für Rückfragen (E-Mail)</span>
        <input
          type="email"
          className={f.eingabe}
          maxLength={120}
          placeholder="z. B. kinder@gemeinde.de"
          value={mail}
          onChange={(e) => setMail(e.target.value)}
        />
      </label>
      {mailOk ? (
        <p className={f.hinweis}>
          Steht auf „Deine Anmeldung“ – dorthin führt der Link in der Bestätigungsmail.
        </p>
      ) : (
        <p className={f.fehler}>Bitte eine gültige E-Mail-Adresse eintragen.</p>
      )}
      <Fehler text={fehler} />
    </Sheet>
  );
}

/**
 * **Fenster „Daten löschen“** (A4, Löschen seit A9-3a): Frist in Monaten nach dem Ende. Sind die Abläufe eingerichtet,
 * schreibt das Speichern das neue Löschdatum gleich in die Routinen. Liegt es heute oder früher, entfernte ChurchTools
 * dabei sofort alle Anmeldungen (gemessen) – darum erst die Rückfrage mit der Zahl, ohne Anmeldungen keine. `abläufe`: der Stand aus der Karte
 * „Mails“; ohne ihn (Entwurf, ohne Recht) wird nur die Frist gespeichert, das Datum zieht der Abgleich nach.
 */
export function LoeschfristFenster({
  id,
  e,
  ablauf,
  anzahl,
  heute,
  onClose,
  onGespeichert,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  ablauf: AblaufStand | null;
  /** Wie viele angemeldet sind (mit Platz und wartend) – für die Rückfrage. */
  anzahl: number | null;
  heute: string;
  onClose: () => void;
  /** `geloescht`: ChurchTools hat dabei alle Anmeldungen entfernt – dann gibt es kein „Rückgängig“. */
  onGespeichert: (geloescht: boolean) => void;
}) {
  const [wert, setWert] = useState(String(e.loeschfristMonate));
  const [frage, setFrage] = useState(false);
  const zahl = Number(wert);
  const gueltig = Number.isInteger(zahl) && zahl >= 1 && zahl <= 36;
  const { arbeitet, fehler, speichern } = useSpeichern(() => {});
  const datum = gueltig ? loeschDatum({ termin: e.termin, loeschfristMonate: zahl }) : null;
  const absender = ablauf?.platz && ablauf.warte ? ablauf.absenderId : null;
  // Ohne Anmeldungen keine Rückfrage – es geht nichts verloren (wie in `ablaeufeEinrichten`); unbekannt (`null`): fragen.
  const sofort =
    absender !== null &&
    datum !== null &&
    datum <= heute &&
    datum !== ablauf?.loeschDatum &&
    anzahl !== 0;

  const sichern = () =>
    speichern(
      async () => {
        await aendereEinstellungen(id, (x) => ({ ...x, loeschfristMonate: zahl }));
        if (absender !== null)
          await ablaeufeEinrichten(id, absender, undefined, undefined, {
            loeschenBestaetigt: frage,
            heute,
          });
      },
      () => onGespeichert(sofort),
    );

  if (frage)
    return (
      <Sheet
        title="Sofort löschen?"
        onClose={onClose}
        beschaeftigt={arbeitet}
        zurueck={() => setFrage(false)}
        // Rückfrage/Unterseite: „Abbrechen“ führt wie „‹“ einen Schritt zurück – nichts Geschriebenes geht verloren.
        onAbbrechen={() => setFrage(false)}
        knoepfe={
          <>
            <FensterKnopf art="gefahr" disabled={arbeitet} onClick={sichern}>
              {arbeitet
                ? 'Wird gelöscht …'
                : anzahl
                  ? `Jetzt ${anzahl === 1 ? 'eine Anmeldung' : `${anzahl} Anmeldungen`} löschen`
                  : 'Jetzt löschen'}
            </FensterKnopf>
          </>
        }
      >
        <p>
          Mit {zahl} {zahl === 1 ? 'Monat' : 'Monaten'} nach dem Ende liegt das Löschdatum (
          {datumText(datum!)}) <b>nicht in der Zukunft</b>. Beim Speichern entfernt ChurchTools{' '}
          <b>
            sofort{' '}
            {anzahl === 1
              ? 'die eine Anmeldung'
              : anzahl
                ? `alle ${anzahl} Anmeldungen`
                : 'alle Anmeldungen'}
          </b>{' '}
          mit allen Antworten, und die Anmeldung wird geschlossen. Das lässt sich nicht rückgängig
          machen.
        </p>
        <Fehler text={fehler} />
      </Sheet>
    );

  return (
    <Sheet
      title="Daten löschen"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={!gueltig || arbeitet}
          onClick={() => (sofort ? setFrage(true) : sichern())}
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <label className={f.feld}>
        <span>Monate nach dem Ende (1–36)</span>
        <input
          className={f.eingabe}
          inputMode="numeric"
          value={wert}
          onChange={(ev) => setWert(ev.target.value.replace(/\D/g, ''))}
        />
      </label>
      <p className={f.hinweis}>
        {datum
          ? `Am ${datumText(datum)} entfernt ChurchTools alle Anmeldungen mit allen Angaben (auch Allergien). ${VERLAUF_BLEIBT} ${schlussVorLoeschenText(datum)}`
          : e.termin
            ? `Danach entfernt ChurchTools alle Anmeldungen mit allen Angaben (auch Allergien). ${VERLAUF_BLEIBT}`
            : 'Ohne Termin gibt es kein Löschdatum – erst einen Termin wählen.'}
      </p>
      <Fehler text={fehler} />
    </Sheet>
  );
}
