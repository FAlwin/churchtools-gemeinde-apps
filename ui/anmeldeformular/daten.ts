import type {
  Antworten,
  Feld,
  OeffentlicheEinstellungen,
  Schrift,
} from '@shared/anmeldung/formular';
import { vorJahren } from '@shared/ct/datum';
import { mehrerePersonen } from '@shared/anmeldung/teilnehmende';

/** Hilfen zum Anmeldeformular (A5) – getrennt von den Komponenten (React Fast Refresh). */

/** Text auf der Akzentfarbe: schwarz oder weiß, je nach Helligkeit (WCAG-Leuchtdichte). */
export function textAufFarbe(hex: string): string {
  const kanal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * kanal(1) + 0.7152 * kanal(3) + 0.0722 * kanal(5);
  return l > 0.36 ? '#1a1410' : '#ffffff';
}

/**
 * **Das Formular im Login** (Paket L, L2): Die Personen stehen fest – ChurchTools nennt sie (`signUpPersons`), die
 * angemeldete Person wählt nur, wer mitkommt. Darum keine Namensfelder, kein „Person hinzufügen“, und Name und Adresse
 * des Kontakts kommen aus dem Profil (`/whoami`) und stehen als Anzeige über dem Formular.
 */
export interface LoginModus {
  /** Die gewählten Personen in der Reihenfolge der Antworten – Namen wie in ChurchTools. */
  personen: { vor: string; nach: string; geburt?: string }[];
  /** Wer angemeldet ist (Profil). Eine leere Angabe heißt: Das Feld bleibt im Formular stehen und wird ausgefüllt. */
  kontakt: { vor: string; nach: string; mail: string };
  /** Der Anmelde-Link der Veranstaltung (öffentliches Formular) für den Hinweis „Jemand fehlt?“; `null`: unbekannt. */
  weitereLink: string | null;
}

/**
 * **Die Antworten zu Beginn im Login** – Namen und Kontakt aus ChurchTools, damit `personenNamen`, `kontaktVon`, die
 * Prüfung, das Ergebnis und die Team-Mail ohne eine eigene Regel mit denselben Antworten rechnen (wie `handStart` bei
 * „Anmeldung von Hand“).
 */
export function loginAntworten(e: OeffentlicheEinstellungen, login: LoginModus): Antworten {
  const kontaktName = e.formular.anmeldung.find((f) => f.typ === 'name');
  const kontaktMail = e.formular.anmeldung.find((f) => f.typ === 'email');
  const personName = e.formular.person.find((f) => f.typ === 'name');
  const geburt = e.formular.person.find((f) => f.id === 'birth' && f.zustand !== 'aus');
  const k = login.kontakt;
  return {
    anmeldung: {
      ...(kontaktName && (k.vor || k.nach)
        ? { [kontaktName.id]: { vor: k.vor, nach: k.nach } }
        : {}),
      ...(kontaktMail && k.mail ? { [kontaktMail.id]: k.mail } : {}),
    },
    personen: login.personen.map((p) => ({
      ...(personName ? { [personName.id]: { vor: p.vor, nach: p.nach } } : {}),
      // L2b: das Geburtsdatum, das ChurchTools kennt – bleibt im Formular änderbar.
      ...(geburt && p.geburt ? { birth: p.geburt } : {}),
    })),
  };
}

/** Steht dieses Feld im Login nicht im Formular? Namen und die Kontakt-Angaben, die das Profil schon liefert. */
export function loginVersteckt(
  login: LoginModus | undefined,
  f: Feld,
  bereich: 'anmeldung' | 'person',
): boolean {
  if (!login) return false;
  if (bereich === 'person') return f.typ === 'name';
  return (
    (f.typ === 'name' && !!(login.kontakt.vor || login.kontakt.nach)) ||
    (f.typ === 'email' && !!login.kontakt.mail)
  );
}

/** Leere Antworten: eine Person (bei Familien zwei Zeilen sind Sache der Gäste). */
export function leereAntworten(): Antworten {
  return { anmeldung: {}, personen: [{}] };
}

/**
 * **Musterdaten für die Vorschau** – damit das Team sieht, wie ein ausgefülltes Formular aussieht.
 * Geburtstage passend zum ersten Tag (Erwachsene, ein Kind von 9, eines von 6).
 */
export function musterAntworten(e: OeffentlicheEinstellungen, heute: string): Antworten {
  const stichtag = (e.termin?.beginn ?? heute).slice(0, 10);
  const geboren = (jahre: number) => vorJahren(stichtag, jahre);
  const kinder = e.wer === 'kinder';
  const personen = !mehrerePersonen(e.wer)
    ? [{ vor: 'Maria', nach: 'Beispiel', alter: 34 }]
    : kinder
      ? [
          { vor: 'Jonas', nach: 'Beispiel', alter: 9 },
          { vor: 'Lea', nach: 'Beispiel', alter: 6 },
        ]
      : [
          { vor: 'Maria', nach: 'Beispiel', alter: 38 },
          { vor: 'Jonas', nach: 'Beispiel', alter: 9 },
        ];
  return {
    anmeldung: {
      name: { vor: 'Maria', nach: 'Beispiel' },
      mail: 'maria@beispiel.de',
      tel: '0151 2345678',
    },
    personen: personen.map((p) => ({
      pname: { vor: p.vor, nach: p.nach },
      birth: geboren(p.alter),
    })),
  };
}

/** Die Schriften – nur Systemschriften (Datenschutz: nichts von Google). Die EINE Stelle, auch für die Leiste. */
export const SCHRIFT: Record<Schrift, string> = {
  standard: 'var(--ui)',
  rund: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif",
  serif: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  klassisch: "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
  lesbar: "Verdana, Tahoma, 'Segoe UI', sans-serif",
};
