import { useState, type ReactNode } from 'react';
import { ctBasis } from '@ui/ct/basis';
import { Icon } from '@ui/icons/icons';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { tagAusIso } from '@shared/ct/zeit';
import { begrenzungText } from '@shared/anmeldung/begrenzung';
import { geburtsdatumAn, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  anmeldeBeginnText,
  anmeldeLink,
  ortszeitAus,
  terminWann,
  terminZeile,
  type KalenderVergleich,
} from '@shared/anmeldung/termin';
import { kannEtwasKosten } from '@shared/anmeldung/preis';
import { ibanText, verwendungszweck } from '@shared/anmeldung/bezahlung';
import { fristAmProblem, fristText, schlussTag } from '@shared/anmeldung/zahlungsziel';
import { zahlartenFuer } from '@shared/anmeldung/zahlung';
import type { AblaufStand } from './ablaeufe';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import type { AnmeldeEinstellungen } from './einrichten';
import { AnmeldeLinkKarte } from './AnmeldeLink';
import { NachweiseKarte } from './NachweiseKarte';
import { RechtsLinksKarte } from './RechtsLinksKarte';
import { PreiseKarte, ProbeRechnen, type PreisFenster } from './Preise';
import { Karte, Zeile } from './VeranstaltungKarte';
import { DatenschutzKarte, FuerWenKarte, MailsKarte, type FuerWenStamm } from './VorbereitenKarten';
import type { FuerWenWahl } from '@shared/anmeldung/fuerWen';
import { WER_TEXT, datumText } from './anzeige';
import {
  ersterOffener,
  vorbereitenSchritte,
  type VorbereitenId,
  type VorbereitenSchritt,
} from './vorbereitenSchritte';
import v from './VeranstaltungSeite.module.scss';
import w from './Vorbereiten.module.scss';

/**
 * **Vorbereiten, geführt** (Paket A4, Fund 10, Entwurf `a-einfacher-anlegen-v4`, Bildschirm ②): statt rund elf Karten
 * nebeneinander fünf Schritte – 1 Was & wann · 2 Formular · 3 Preis & Bezahlen · 4 Mails & Datenschutz · 5 Prüfen &
 * Freigeben. Jeder Schritt sagt, ob er erledigt ist; Seltenes (Probe rechnen, Nachweise) ist eingeklappt.
 *
 * - **Entwurf:** links die Schritte, rechts der gewählte; ein neuer Entwurf beginnt beim ersten offenen. „Weiter“
 *   führt zum nächsten, wer sich auskennt, springt direkt.
 * - **Freigegeben:** die fünf Schritte als Zeilen mit einer Zusammenfassung, ein Klick klappt den Schritt auf.
 *
 * Die Karten selbst sind die alten (`Karte`, `PreiseKarte` …) – hier steht nur, in welchem Schritt sie liegen. Wo ein
 * Fenster aufgeht, entscheidet die Seite (`onOeffnen`), der Reiter „Formular“ ist ein Sprung (`onFormular`).
 */

/** Die Fenster, die ein Schritt öffnen kann – die Seite öffnet sie. */
export type VorbereitenFenster =
  | 'termin'
  | 'anmeldung'
  | 'bezahlung'
  | 'loeschfrist'
  | 'freigeben'
  | 'mails'
  | 'einrichten'
  | 'fuerwen'
  | { preis: PreisFenster };

export interface VorbereitenProps {
  id: number;
  name: string;
  e: OeffentlicheEinstellungen;
  a: AnmeldeEinstellungen;
  /** Wie Anfragen behandelt werden (H3). */
  anfragen: AnfrageRegel;
  zeitzone: string;
  heute: string;
  entwurf: boolean;
  darf: boolean;
  gemeinde: string | null;
  formularAdresse: string | null;
  /** Zahlarten der Gemeinde (vor dem Abziehen der ausgeschalteten dieser Veranstaltung). */
  zahlarten: string[];
  ablauf: AblaufStand | 'fehler' | null;
  /** Darf einrichten, was an den Mails fehlt (Recht für Routinen). */
  darfMails: boolean;
  kalender: KalenderVergleich | null;
  /** Für wen (L3): Zielgruppe und Altersgruppen der Gruppe, dazu die Stammdaten für die Namen. */
  fuerWen: FuerWenWahl;
  fuerWenStamm: FuerWenStamm;
  /** Hinweise der Nachprüfung (`null` = lädt oder ließ sich nicht prüfen, 0 auch ohne Recht zum Ansehen). */
  hinweise: number | null;
  /** Ändert sich nach jedem Neuladen der Seite – der Anmeldelink prüft dann neu. */
  stand: unknown;
  onOeffnen: (f: VorbereitenFenster) => void;
  onFormular: () => void;
  /** Nach dem Speichern in einer Karte mit eigenem Fenster: Seite neu laden, „Rückgängig“ mit diesem Text anbieten. */
  gespeichert: (was: string) => () => void;
}

const SPRUNG: Record<VorbereitenId, number> = {
  wann: 0,
  formular: 1,
  preis: 2,
  mails: 3,
  pruefen: 4,
};

function SchrittKopf({ s }: { s: VorbereitenSchritt }) {
  return (
    <>
      <span className={`${w.punkt} ${s.fertig ? w.erledigt : ''}`} aria-hidden>
        {s.fertig ? <Icon name="check" size={14} /> : s.nr}
      </span>
      <span className={w.titel}>
        <b>
          {s.nr} · {s.titel}
        </b>
        <small>{s.summe}</small>
      </span>
      <Etikett ton={s.fertig ? 'gruen' : 'neutral'}>{s.fertig ? 'erledigt' : 'offen'}</Etikett>
    </>
  );
}

/** Seltener Gebrauchtes: zugeklappt, damit es den Weg nicht verstellt. */
function Selten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <details className={w.selten}>
      <summary>Seltener gebraucht: {titel}</summary>
      <div className={w.seltenInnen}>{children}</div>
    </details>
  );
}

export function Vorbereiten(p: VorbereitenProps) {
  const { e, a, entwurf, darf } = p;
  const schritte = vorbereitenSchritte({
    e,
    a,
    zeitzone: p.zeitzone,
    entwurf,
    ablauf: p.ablauf,
    anfragen: p.anfragen.an,
    hinweise: p.hinweise,
  });
  // Entwurf: beim ersten offenen Schritt beginnen, danach bleibt die Wahl, wo sie ist. Freigegeben: alles zu.
  const [gewaehlt, setGewaehlt] = useState<VorbereitenId | null>(null);
  const [offene, setOffene] = useState<VorbereitenId[]>([]);
  const aktiv: VorbereitenId = gewaehlt ?? ersterOffener(schritte);

  const bearbeiten = (f: VorbereitenFenster) => (darf ? () => p.onOeffnen(f) : undefined);
  const geburt = geburtsdatumAn(e.formular);
  const kostet = kannEtwasKosten(e.preis);
  const b = e.bezahlung;
  const t = e.termin;
  // Der Anmeldeschluss lässt sich auch in ChurchTools ändern – dann passt ein festes Zahlungsziel nicht mehr.
  const zielProblem = fristAmProblem(b, schlussTag(a.bis, p.zeitzone));
  const zahlartenHier = zahlartenFuer(p.zahlarten, b.ohneZahlarten ?? []);
  const zeit = (iso: string) => datumText(ortszeitAus(iso, p.zeitzone).slice(0, 10));
  const formularText = schritte[SPRUNG.formular].summe;

  const inhalt = (id: VorbereitenId): ReactNode => {
    switch (id) {
      case 'wann':
        return (
          <>
            <Karte titel="Termin" onBearbeiten={bearbeiten('termin')}>
              {t ? (
                <>
                  <Zeile titel="Wann">{terminWann(t)}</Zeile>
                  <Zeile titel="Ort">{t.ort || '–'}</Zeile>
                  <Zeile titel="Kalender">
                    {t.terminId ? `Termin Nr. ${t.terminId}` : '–'}
                    {p.kalender?.art === 'weg' && (
                      // K1 (V3, V7): Das Datum bleibt – Formular und Löschdatum stimmen so weiter.
                      <small className={v.klein}>
                        <span className={v.fehlt}>Im Kalender nicht mehr da</span> (gelöscht,
                        verschoben oder abgesagt) – bitte den Termin neu wählen.
                      </small>
                    )}
                  </Zeile>
                </>
              ) : (
                <Zeile titel="Wann">noch kein Termin gewählt</Zeile>
              )}
            </Karte>
            <Karte titel="Anmeldung" onBearbeiten={bearbeiten('anmeldung')}>
              <Zeile titel="Zeitraum">
                {a.ab ? `ab ${anmeldeBeginnText(a.ab, p.zeitzone)}` : 'noch nicht geöffnet'}
                {a.bis ? ` bis ${zeit(a.bis)}` : ''}
              </Zeile>
              <Zeile titel={e.begrenzung ? 'Begrenzung' : 'Plätze'}>
                {e.begrenzung ? begrenzungText(e.begrenzung) : (a.maxPlaetze ?? 'unbegrenzt')}
                {(e.begrenzung || a.maxPlaetze !== null) &&
                  (a.warteliste ? ' · danach Warteliste' : ' · ohne Warteliste')}
              </Zeile>
              <Zeile titel="Bestätigen">
                {p.anfragen.an
                  ? 'Die Leitung bestätigt jede Anmeldung'
                  : 'Anmeldungen gelten sofort'}
                {p.anfragen.an && (
                  <small className={v.klein}>
                    Eine Anfrage hält {p.anfragen.haelt ? 'den' : 'keinen'} Platz frei.
                  </small>
                )}
              </Zeile>
              <Zeile titel="Freie Plätze zeigen">
                {e.begrenzung
                  ? 'erst wenn voll („ausgebucht“)'
                  : e.plaetze.zeigen === 'immer'
                    ? 'immer'
                    : e.plaetze.zeigen === 'nie'
                      ? 'nie'
                      : `wenn weniger als ${e.plaetze.knappUnter} frei sind`}
              </Zeile>
              <Zeile titel="Kontakt">{e.kontakt || '–'}</Zeile>
            </Karte>
            <FuerWenKarte
              wahl={p.fuerWen}
              stamm={p.fuerWenStamm}
              onBearbeiten={bearbeiten('fuerwen')}
            />
          </>
        );
      case 'formular':
        return (
          <>
            <Karte
              titel="Formular"
              knopf={darf ? 'Bearbeiten' : 'Ansehen'}
              onBearbeiten={p.onFormular}
            >
              <Zeile titel="Fragen">{formularText}</Zeile>
              {/* A2-4 (E87): Die Auswahl „Wer meldet sich an?“ ist ein Baustein im Formular – die Karte nennt ihn. */}
              <Zeile titel="Teilnehmende">{WER_TEXT[e.wer][0]}</Zeile>
              <Zeile titel="Geburtsdatum">
                {geburt ? 'wird abgefragt (Pflicht)' : 'wird nicht abgefragt'}
              </Zeile>
              <Zeile titel="Gestaltung">im Baukasten unter „Design“</Zeile>
            </Karte>
          </>
        );
      case 'preis':
        return (
          <>
            <PreiseKarte
              preis={e.preis}
              geburtsdatum={geburt}
              darf={darf}
              onOeffnen={(f) => p.onOeffnen({ preis: f })}
              onGeburtsdatum={p.onFormular}
            />
            <Karte titel="Bezahlung" onBearbeiten={bearbeiten('bezahlung')}>
              <Zeile titel="Bankverbindung">
                {b.iban ? (
                  <>
                    {b.kontoinhaber}
                    <br />
                    {ibanText(b.iban)}
                    {b.bic && ` · ${b.bic}`}
                  </>
                ) : kostet ? (
                  <span className={v.fehlt}>fehlt noch</span>
                ) : (
                  'keine (kostenlos)'
                )}
              </Zeile>
              <Zeile titel="Zahlungsfrist">
                {fristText(b)}
                {zielProblem && (
                  <small className={v.klein}>
                    <span className={v.fehlt}>{zielProblem}</span>
                  </small>
                )}
              </Zeile>
              <Zeile titel="Zahlarten">{zahlartenHier.join(', ')}</Zeile>
              <Zeile titel="Verwendungszweck">
                {b.zweck || '–'}
                {b.zweck.includes('[') && (
                  <small className={v.klein}>z. B. „{verwendungszweck(b.zweck, 'Müller')}“</small>
                )}
              </Zeile>
            </Karte>
            <Selten titel="Probe rechnen">
              <ProbeRechnen preis={e.preis} wer={e.wer} geburtsdatum={geburt} heute={p.heute} />
            </Selten>
          </>
        );
      case 'mails':
        return (
          <>
            <MailsKarte
              stand={entwurf ? 'entwurf' : p.ablauf}
              anfragen={p.anfragen.an}
              kostet={kostet}
              heute={p.heute}
              onBearbeiten={bearbeiten('mails')}
              onEinrichten={p.darfMails ? () => p.onOeffnen('einrichten') : undefined}
            />
            <DatenschutzKarte
              monate={e.loeschfristMonate}
              mitTermin={!!t}
              stand={entwurf ? 'entwurf' : p.ablauf}
              heute={p.heute}
              onBearbeiten={bearbeiten('loeschfrist')}
            />
            <RechtsLinksKarte
              id={p.id}
              e={e}
              darf={darf}
              onGespeichert={p.gespeichert('Links in der Fußzeile gespeichert.')}
            />
            <Selten titel="Nachweise">
              <NachweiseKarte
                id={p.id}
                name={p.name}
                e={e}
                darf={darf}
                onGespeichert={p.gespeichert('Nachweise gespeichert.')}
              />
            </Selten>
          </>
        );
      case 'pruefen':
        return (
          <>
            {!entwurf && p.hinweise !== null && p.hinweise > 0 && (
              <p className={v.hinweis}>
                Die Nachprüfung mit den Hinweisen steht oben auf der Seite.
              </p>
            )}
            {/* Erst freigegeben nimmt das Formular etwas an – vorher gibt es keinen Link (14.10.2026). */}
            {!entwurf && p.formularAdresse && (
              <AnmeldeLinkKarte
                id={p.id}
                link={anmeldeLink(p.formularAdresse, ctBasis(), p.id)}
                titel={p.name}
                stand={p.stand}
                aushang={{
                  gemeinde: p.gemeinde,
                  termin: terminZeile(e),
                  anmeldeschluss: a.bis ? tagAusIso(a.bis, p.zeitzone) : null,
                }}
                onEinrichten={darf ? () => p.onOeffnen('freigeben') : undefined}
              />
            )}
            {entwurf && (
              <section className={w.freigabe} aria-label="Freigabe durch die Leitung">
                <h2>Freigabe durch die Leitung</h2>
                <p>
                  Die Leitung der Gruppe gibt frei. Vorher ist die Veranstaltung nicht öffentlich
                  und es gibt keinen Anmeldelink.
                </p>
                {darf && (
                  // Blau (R1) erst, wenn Schritt 1–4 erledigt sind – sonst wäre „Freigeben“ der Hauptweg,
                  // obwohl z. B. die Bankverbindung noch fehlt. Freigeben bleibt trotzdem möglich.
                  <FensterKnopf
                    art={schritte.slice(0, -1).every((x) => x.fertig) ? 'haupt' : 'zweit'}
                    onClick={() => p.onOeffnen('freigeben')}
                  >
                    Freigeben
                  </FensterKnopf>
                )}
              </section>
            )}
          </>
        );
    }
  };

  if (entwurf) {
    const s = schritte[SPRUNG[aktiv]];
    const weiter = schritte[SPRUNG[aktiv] + 1];
    return (
      <div className={w.fuehrung}>
        <nav className={w.schritte} aria-label="Schritte">
          {schritte.map((x) => (
            <KlickZeile
              key={x.id}
              className={`${w.schrittZeile} ${x.id === aktiv ? w.aktiv : ''}`}
              onClick={() => setGewaehlt(x.id)}
            >
              <SchrittKopf s={x} />
            </KlickZeile>
          ))}
          <p className={w.tipp}>Wer sich auskennt, springt direkt.</p>
        </nav>
        <section className={w.panel} aria-label={`Schritt ${s.nr}: ${s.titel}`}>
          <header>
            <h2>
              {s.nr} · {s.titel}
            </h2>
            <Etikett ton={s.fertig ? 'gruen' : 'neutral'}>
              {s.fertig ? 'erledigt' : 'offen'}
            </Etikett>
          </header>
          <div className={w.rumpf}>{inhalt(aktiv)}</div>
          {weiter && (
            <footer>
              <span>
                Schritt {s.nr} von {schritte.length}
              </span>
              <FensterKnopf art="zweit" onClick={() => setGewaehlt(weiter.id)}>
                Weiter zu Schritt {weiter.nr}
              </FensterKnopf>
            </footer>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className={w.liste}>
      {schritte.map((x) => {
        const auf = offene.includes(x.id);
        return (
          <section key={x.id} className={w.block} aria-label={`Schritt ${x.nr}: ${x.titel}`}>
            <KlickZeile
              className={w.schrittZeile}
              pfeil={auf ? 'auf' : 'zu'}
              ariaExpanded={auf}
              onClick={() => setOffene((o) => (auf ? o.filter((y) => y !== x.id) : [...o, x.id]))}
            >
              <SchrittKopf s={x} />
            </KlickZeile>
            {auf && <div className={w.offen}>{inhalt(x.id)}</div>}
          </section>
        );
      })}
    </div>
  );
}
