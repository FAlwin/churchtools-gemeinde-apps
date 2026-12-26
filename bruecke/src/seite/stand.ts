/**
 * **Was die Einrichtungsseite zeigt** (A17-5) – aus dem Stand des Betriebs fertige Zeilen mit Etikett. Die Texte und
 * Uhrzeiten entstehen hier (in der Uhr der Gemeinde), die Seite setzt sie nur noch ein – so bleibt ihr Skript klein und
 * kennt keine Regeln. Gerechnet wird nichts neu: alles kommt aus Runde, ChurchTools- und ProPresenter-Anschluss.
 */
import { uhrText, wannLang } from '@shared/ct/zeit';
import type { PauseGrund } from '@shared/propresenter/abgleich';
import { HOECHSTENS_ABLAEUFE, VORAUS_TAGE } from '@shared/propresenter/termin';
import type { BetriebStand } from '../betrieb';
import type { OhneTermin, TerminHinweis } from '../runde';

export type Farbe = 'gruen' | 'rot' | 'gelb' | 'blau' | 'grau';

export interface StandZeile {
  titel: string;
  text: string;
  etikett: { text: string; farbe: Farbe };
}

const PAUSE_TEXT: Record<PauseGrund, string> = {
  'live-ansicht': 'die Live-Ansicht läuft',
  'playlist-live': 'die Playlist ist in ProPresenter live',
};

const hostVon = (adresse: string): string => {
  try {
    return new URL(adresse).host;
  } catch {
    return adresse;
  }
};

/** Kein Termin zum Abgleichen: sagen, was zu tun ist – nur über Termine, die die Brücke wirklich geprüft hat. */
function ohneTerminText(o: OhneTermin | null, zone: string): string {
  const termin = (t: TerminHinweis) => `„${t.name}“ (${wannLang(t.beginn, zone)})`;
  if (!o) return 'Die Termine werden gerade geprüft.';
  const n = o.naechster;
  const grenze = `Geschaut wird nur auf die nächsten ${HOECHSTENS_ABLAEUFE} Termine.`;
  if (o.nurErledigte) return `Die nächsten geprüften Termine sind abgesagt oder vorbei. ${grenze}`;
  if (!n)
    return `In den nächsten ${VORAUS_TAGE} Tagen kein Termin gefunden. Steht einer an? Dann fehlt dem Konto vielleicht ein Recht (Anleitung, Rechte Nr. 14).`;
  if (n.keinRecht)
    return `Den Ablauf von ${termin(n)} darf dieses Konto nicht sehen (Anleitung, Rechte Nr. 14).`;
  const gesperrt = o.gesperrt
    ? ` Bei ${termin(o.gesperrt)} darf dieses Konto den Ablauf nicht sehen (Rechte Nr. 14).`
    : '';
  return `${termin(n)} hat noch keinen Ablauf. Sobald er angelegt ist, kommt die Playlist.${gesperrt} ${grenze}`;
}

export function standZeilen(b: BetriebStand, zone: string): StandZeile[] {
  const r = b.runde;
  const zeilen: StandZeile[] = [
    b.ct.abgelehnt
      ? {
          titel: `ChurchTools · ${hostVon(b.ct.adresse)}`,
          text: 'lehnt den Anmelde-Schlüssel ab (Konto gesperrt oder neuer Schlüssel erzeugt) – bitte oben neu anmelden',
          etikett: { text: 'abgelehnt', farbe: 'rot' },
        }
      : b.ct.person
        ? {
            titel: `ChurchTools · ${hostVon(b.ct.adresse)}`,
            text: `angemeldet (Person ${b.ct.person})`,
            etikett: { text: 'ok', farbe: 'gruen' },
          }
        : {
            titel: `ChurchTools · ${hostVon(b.ct.adresse)}`,
            text: 'nicht angemeldet – siehe Protokoll; die Brücke versucht es jede Minute weiter',
            etikett: { text: 'weg', farbe: 'rot' },
          },
    b.pp.verbunden
      ? {
          titel: `${r.pp ?? 'ProPresenter'} · ${hostVon(b.pp.adresse)}`,
          text: `Rechner „${r.name}“ · verbunden`,
          etikett: { text: 'ok', farbe: 'gruen' },
        }
      : {
          titel: `ProPresenter · ${hostVon(b.pp.adresse)}`,
          text: 'nicht erreichbar – ProPresenter geöffnet? Unter Einstellungen › Netzwerk „Netzwerk aktivieren“ an?',
          etikett: { text: 'weg', farbe: 'rot' },
        },
  ];

  if (r.ablageFehlt) {
    zeilen.push({
      titel: 'Dienstplaner',
      text: 'Die Ablage „Dienstplaner: ProPresenter“ ist für dieses Konto nicht zu sehen. Anlegen bzw. Rechte geben: Anleitung, Rechte Nr. 14.',
      etikett: { text: 'fehlt', farbe: 'gelb' },
    });
    return zeilen;
  }
  const a = r.abgleich;
  const titel = r.termin
    ? `Termin ${wannLang(r.termin.beginn, zone)} ${r.termin.name}${r.termin.playlist ? ` · Playlist „${r.termin.playlist}“` : ''}`
    : 'Abgleich';
  if (!a) {
    zeilen.push({ titel, text: 'erster Abgleich läuft …', etikett: { text: '…', farbe: 'grau' } });
  } else if (!a.ok) {
    zeilen.push({
      titel,
      text: `um ${uhrText(new Date(a.zeit), zone)}: ${a.text ?? 'Fehler'}`,
      etikett: { text: 'Fehler', farbe: 'rot' },
    });
  } else if (!r.termin) {
    zeilen.push({
      titel,
      text: `${ohneTerminText(r.ohneTermin, zone)} Geprüft um ${uhrText(new Date(a.zeit), zone)}.`,
      etikett: { text: 'wartet', farbe: 'grau' },
    });
  } else if (r.pause.length) {
    const warten = r.offen
      ? ` · ${r.offen === 1 ? '1 Änderung wartet' : `${r.offen} Änderungen warten`} (Knopf im Dienstplaner)`
      : '';
    zeilen.push({
      titel,
      text: `Abgleich pausiert – ${r.pause.map((p) => PAUSE_TEXT[p]).join(' und ')}${warten}`,
      etikett: { text: 'pausiert', farbe: 'blau' },
    });
  } else {
    zeilen.push({
      titel,
      text: `abgeglichen um ${uhrText(new Date(a.zeit), zone)} · gleicht bis zum Beginn von selbst ab`,
      etikett: { text: 'ok', farbe: 'gruen' },
    });
  }
  return zeilen;
}

/** Das Etikett oben auf der Seite, solange die Brücke läuft: rot vor gelb vor grün. */
export function gesamtEtikett(zeilen: readonly StandZeile[]): StandZeile['etikett'] {
  if (zeilen.some((z) => z.etikett.farbe === 'rot'))
    return { text: 'Verbindung gestört', farbe: 'rot' };
  if (zeilen.some((z) => z.etikett.farbe === 'gelb'))
    return { text: 'läuft mit Hinweis', farbe: 'gelb' };
  return { text: 'läuft', farbe: 'gruen' };
}
