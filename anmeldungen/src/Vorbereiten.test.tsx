// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { OHNE_EIGENEN_TEXT } from '@shared/anmeldung/ablaeufe';
import type { AblaufStand } from './ablaeufe';
import { NICHTS_GEWAEHLT, type FuerWenStammdaten } from '@shared/anmeldung/fuerWen';
import { Vorbereiten, type VorbereitenProps } from './Vorbereiten';

// Das Netz und die Prüfung des Links gehören den Karten selbst (ihre Tests stehen in `VeranstaltungSeite.test.tsx`).
vi.mock('./NachweiseKarte', () => ({
  NachweiseKarte: () => <section aria-label="Nachweise">Nachweise-Karte</section>,
}));
vi.mock('./AnmeldeLink', () => ({
  AnmeldeLinkKarte: () => <section aria-label="Anmeldelink">Link-Karte</section>,
}));

const STAMM: FuerWenStammdaten = {
  zielgruppen: [
    { id: 2, name: 'men', nameTranslated: 'Männer' },
    { id: 3, name: 'women', nameTranslated: 'Frauen' },
  ],
  altersgruppen: [
    { id: 1, name: '0-12', start: 0, end: 12 },
    { id: 4, name: '13-17', start: 13, end: 17 },
  ],
};
const TERMIN = { beginn: '2026-11-15T10:00', ende: null, ort: 'Gemeindehaus', terminId: 1 };
const AB = '2026-10-01T22:00:00Z';
const einfach = neueEinstellungen('einfach');
const kostet = (iban: string): OeffentlicheEinstellungen => ({
  ...einfach,
  termin: TERMIN,
  preis: { ...einfach.preis, grundpreis: { ...einfach.preis.grundpreis, betragCent: 1000 } },
  bezahlung: { ...einfach.bezahlung, iban },
});
const ablauf = (x: Partial<AblaufStand> = {}): AblaufStand => ({
  platz: true,
  warte: true,
  standardMail: false,
  absender: null,
  absenderId: null,
  eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
  qr: false,
  loeschDatum: '2027-02-15',
  anmeldeschluss: null,
  erinnerungen: [],
  zweite: null,
  vorlage: null,
  ...x,
});

function zeigen(p: Partial<VorbereitenProps> = {}) {
  const onOeffnen = vi.fn();
  const onFormular = vi.fn();
  render(
    <Vorbereiten
      id={91}
      name="Herbstfest"
      e={kostet('DE02120300000000202051')}
      a={{ ab: AB, bis: null, maxPlaetze: 20, warteliste: true }}
      anfragen={{ an: false, haelt: false }}
      zeitzone="Europe/Berlin"
      heute="2026-10-20"
      entwurf={true}
      darf={true}
      gemeinde={null}
      formularAdresse="https://anmeldung.beispiel.de/"
      zahlarten={['Überweisung']}
      ablauf={null}
      darfMails={true}
      kalender={null}
      fuerWen={NICHTS_GEWAEHLT}
      fuerWenStamm={STAMM}
      hinweise={null}
      stand={{}}
      onOeffnen={onOeffnen}
      onFormular={onFormular}
      gespeichert={() => () => {}}
      {...p}
    />,
  );
  return { onOeffnen, onFormular };
}

const leiste = () => within(screen.getByRole('navigation', { name: 'Schritte' }));
const wechsle = (titel: string) =>
  fireEvent.click(leiste().getByRole('button', { name: new RegExp(titel) }));
const karte = (name: string) => screen.getByRole('region', { name });
const bearbeiten = (name: string) =>
  fireEvent.click(within(karte(name)).getByRole('button', { name: 'Bearbeiten' }));

describe('Vorbereiten geführt (A4): Entwurf', () => {
  it('fünf Schritte mit „erledigt“ oder „offen“; ein neuer Entwurf beginnt beim ersten offenen', () => {
    zeigen({ e: { ...kostet(''), termin: null } });
    const knoepfe = leiste().getAllByRole('button');
    expect(knoepfe).toHaveLength(5);
    expect(knoepfe[0].textContent).toMatch(/1 · Was & wann.*offen/);
    expect(knoepfe[1].textContent).toMatch(/2 · Formular.*erledigt/);
    expect(knoepfe[2].textContent).toMatch(/3 · Preis & Bezahlen.*offen/);
    // Schritt 1 ist offen und zeigt seine Karten – die der anderen Schritte nicht.
    expect(screen.getByRole('region', { name: 'Schritt 1: Was & wann' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Bezahlung' })).toBeNull();
    expect(karte('Termin').textContent).toMatch(/noch kein Termin gewählt/);
  });

  it('beginnt später, wenn der Anfang erledigt ist', () => {
    zeigen({ e: kostet('') });
    expect(screen.getByRole('region', { name: 'Schritt 3: Preis & Bezahlen' })).toBeTruthy();
    expect(karte('Bezahlung').textContent).toMatch(/fehlt noch/);
  });

  it('springen: ein Klick in der Leiste; „Weiter“ führt zum nächsten, im letzten gibt es kein „Weiter“', () => {
    zeigen();
    wechsle('Formular');
    expect(screen.getByRole('region', { name: 'Schritt 2: Formular' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter zu Schritt 3' }));
    expect(screen.getByRole('region', { name: 'Schritt 3: Preis & Bezahlen' })).toBeTruthy();
    wechsle('Prüfen');
    expect(screen.queryByRole('button', { name: /Weiter zu Schritt/ })).toBeNull();
  });

  it('Schritt 5: „Freigeben“ öffnet das Freigeben-Fenster; ohne Recht fehlt der Knopf', () => {
    const { onOeffnen } = zeigen();
    wechsle('Prüfen');
    expect(screen.queryByRole('region', { name: 'Anmeldelink' })).toBeNull();
    fireEvent.click(
      within(karte('Freigabe durch die Leitung')).getByRole('button', { name: 'Freigeben' }),
    );
    expect(onOeffnen).toHaveBeenCalledWith('freigeben');
  });

  it('„Freigeben“ ist erst blau, wenn Schritt 1–4 erledigt sind – vorher ein zweiter Weg', () => {
    const blau = () =>
      /haupt/.test(
        within(karte('Freigabe durch die Leitung')).getByRole('button', { name: 'Freigeben' })
          .className,
      );
    zeigen({ e: kostet('') }); // Bankverbindung fehlt → Schritt 3 offen
    wechsle('Prüfen');
    expect(blau()).toBe(false);
    cleanup();
    zeigen(); // alles da
    wechsle('Prüfen');
    expect(blau()).toBe(true);
  });

  it('ohne Recht: nichts zu bearbeiten, das Formular heißt „Ansehen“, keine Freigabe', () => {
    const { onFormular } = zeigen({ darf: false });
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    wechsle('Formular');
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    fireEvent.click(within(karte('Formular')).getByRole('button', { name: 'Ansehen' }));
    expect(onFormular).toHaveBeenCalled();
    wechsle('Prüfen');
    expect(screen.queryByRole('button', { name: 'Freigeben' })).toBeNull();
  });
});

describe('Vorbereiten geführt (A4): alle alten Karten und Knöpfe sind erreichbar', () => {
  it('Schritt 1: Termin und Anmeldung öffnen ihre Fenster', () => {
    const { onOeffnen } = zeigen();
    wechsle('Was & wann');
    bearbeiten('Termin');
    expect(onOeffnen).toHaveBeenLastCalledWith('termin');
    bearbeiten('Anmeldung');
    expect(onOeffnen).toHaveBeenLastCalledWith('anmeldung');
  });

  it('Schritt 1: „Im Kalender nicht mehr da“ steht an der Karte Termin', () => {
    zeigen({ kalender: { art: 'weg' } as VorbereitenProps['kalender'] });
    wechsle('Was & wann');
    expect(karte('Termin').textContent).toMatch(/Im Kalender nicht mehr da/);
  });

  it('Schritt 2: Formular springt in den Baukasten; „Wer meldet sich an?“ ist keine Karte mehr, die Karte Formular nennt den Baustein (E87)', () => {
    const { onFormular } = zeigen();
    wechsle('Formular');
    bearbeiten('Formular');
    expect(onFormular).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Wer meldet sich an?')).toBeNull();
    expect(karte('Formular').textContent).toMatch(/Teilnehmende/);
  });

  it('festes Zahlungsziel: steht auf der Karte; passt der Anmeldeschluss nicht mehr (auch aus ChurchTools), steht der Grund dabei', () => {
    const e = kostet('DE02120300000000202051');
    e.bezahlung = { ...e.bezahlung, fristTage: 0, fristAm: '2026-11-10' };
    const a = (bis: string | null) => ({ ab: AB, bis, maxPlaetze: 20, warteliste: true });
    zeigen({ e, a: a('2026-11-10T22:59:00Z') });
    wechsle('Preis');
    expect(karte('Bezahlung').textContent).toMatch(/bis .*10\.11\.2026/);
    expect(karte('Bezahlung').textContent).not.toMatch(/Anmeldeschluss/);
    cleanup();
    zeigen({ e, a: a('2026-11-20T22:59:00Z') });
    wechsle('Preis');
    expect(karte('Bezahlung').textContent).toMatch(/liegt vor dem Anmeldeschluss/);
  });

  it('Schritt 3: Preise (Grundpreis), Bezahlung und „Probe rechnen“ – dieses eingeklappt', () => {
    const { onOeffnen } = zeigen();
    wechsle('Preis & Bezahlen');
    fireEvent.click(within(karte('Preise')).getByRole('button', { name: /Grundpreis/ }));
    expect(onOeffnen).toHaveBeenLastCalledWith({ preis: { art: 'grund' } });
    bearbeiten('Bezahlung');
    expect(onOeffnen).toHaveBeenLastCalledWith('bezahlung');
    const selten = screen.getByText(/Seltener gebraucht: Probe rechnen/).closest('details')!;
    expect(selten.open).toBe(false);
    expect(within(selten).getByRole('region', { name: /Probe/ })).toBeTruthy();
  });

  it('Schritt 4: Mails (Entwurf: Hinweis, sonst Bearbeiten), Datenschutz, Nachweise eingeklappt', () => {
    const { onOeffnen } = zeigen();
    wechsle('Mails');
    expect(karte('Mails').textContent).toMatch(/wird beim Freigeben eingerichtet/);
    bearbeiten('Datenschutz');
    expect(onOeffnen).toHaveBeenLastCalledWith('loeschfrist');
    const selten = screen.getByText(/Seltener gebraucht: Nachweise/).closest('details')!;
    expect(selten.open).toBe(false);
    expect(within(selten).getByRole('region', { name: 'Nachweise' })).toBeTruthy();
  });

  it('Schritt 5, freigegeben: Anmeldelink da, Mails „Bearbeiten“ und „Jetzt einrichten“', () => {
    const { onOeffnen } = zeigen({ entwurf: false, ablauf: ablauf(), hinweise: 0 });
    fireEvent.click(screen.getByRole('button', { name: /5 · Prüfen & Freigeben/ }));
    expect(karte('Anmeldelink')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /4 · Mails & Datenschutz/ }));
    bearbeiten('Mails');
    expect(onOeffnen).toHaveBeenLastCalledWith('mails');
  });

  it('Mails ohne eingerichtete Abläufe: „Jetzt einrichten“ öffnet das Einrichten', () => {
    const { onOeffnen } = zeigen({
      entwurf: false,
      ablauf: ablauf({ platz: false, warte: false }),
      hinweise: 0,
    });
    fireEvent.click(screen.getByRole('button', { name: /4 · Mails & Datenschutz/ }));
    fireEvent.click(within(karte('Mails')).getByRole('button', { name: 'Jetzt einrichten' }));
    expect(onOeffnen).toHaveBeenLastCalledWith('einrichten');
  });
});

describe('Vorbereiten geführt (A4): freigegeben', () => {
  const frei = (p: Partial<VorbereitenProps> = {}) =>
    zeigen({ entwurf: false, ablauf: ablauf(), hinweise: 0, ...p });

  it('fünf Zeilen mit Zusammenfassung, alle zu; ein Klick klappt auf und wieder zu', () => {
    frei();
    const zeilen = screen.getAllByRole('button', { expanded: false });
    expect(zeilen).toHaveLength(5);
    expect(screen.queryByRole('region', { name: 'Termin' })).toBeNull();
    expect(zeilen[0].textContent).toMatch(/Gemeindehaus/);
    fireEvent.click(zeilen[0]);
    expect(karte('Termin')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /1 · Was & wann/ }).getAttribute('aria-expanded'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /1 · Was & wann/ }));
    expect(screen.queryByRole('region', { name: 'Termin' })).toBeNull();
  });

  it('mehrere Schritte lassen sich zugleich offen halten', () => {
    frei();
    fireEvent.click(screen.getByRole('button', { name: /1 · Was & wann/ }));
    fireEvent.click(screen.getByRole('button', { name: /3 · Preis & Bezahlen/ }));
    expect(karte('Termin')).toBeTruthy();
    expect(karte('Bezahlung')).toBeTruthy();
  });

  it('zeigt je Schritt, ob er erledigt ist – mit Hinweis bei der Nachprüfung offen', () => {
    frei({ hinweise: 2 });
    const pruefen = screen.getByRole('button', { name: /5 · Prüfen & Freigeben/ });
    expect(pruefen.textContent).toMatch(/2 Hinweise bei der Nachprüfung.*offen/);
    fireEvent.click(pruefen);
    expect(screen.getByText(/Nachprüfung mit den Hinweisen steht oben/)).toBeTruthy();
  });

  it('Mails fehlen → Schritt 4 offen', () => {
    frei({ ablauf: ablauf({ platz: false, warte: false }) });
    expect(screen.getByRole('button', { name: /4 · Mails & Datenschutz/ }).textContent).toMatch(
      /offen/,
    );
  });
});

describe('Karte „Für wen?“ (L3)', () => {
  it('Schritt 1: ohne Auswahl „Für alle“; Bearbeiten öffnet das Fenster', () => {
    const { onOeffnen } = zeigen();
    wechsle('Was & wann');
    expect(karte('Für wen?').textContent).toMatch(/Für alle/);
    bearbeiten('Für wen?');
    expect(onOeffnen).toHaveBeenLastCalledWith('fuerwen');
  });

  it('mit Auswahl: Zielgruppe und Altersgruppen beim Namen', () => {
    zeigen({ fuerWen: { zielgruppeId: 3, altersgruppeIds: [1, 4] } });
    wechsle('Was & wann');
    const t = karte('Für wen?').textContent ?? '';
    expect(t).toContain('Frauen');
    expect(t).toContain('0-12, 13-17');
    expect(t).not.toMatch(/Für alle/);
  });

  it('Stammdaten nicht lesbar: „nicht lesbar“, kein Bearbeiten; leere Auswahl bleibt „Für alle“', () => {
    zeigen({ fuerWen: { zielgruppeId: 3, altersgruppeIds: [] }, fuerWenStamm: 'nicht-lesbar' });
    wechsle('Was & wann');
    expect(karte('Für wen?').textContent).toMatch(/nicht lesbar/);
    expect(within(karte('Für wen?')).queryByRole('button')).toBeNull();
    cleanup();
    zeigen({ fuerWenStamm: 'nicht-lesbar' });
    wechsle('Was & wann');
    expect(karte('Für wen?').textContent).toMatch(/Für alle/);
  });

  it('lädt noch / ließ sich nicht lesen: eine Zeile, kein Bearbeiten (ohne Liste nichts zu wählen)', () => {
    zeigen({ fuerWen: { zielgruppeId: 3, altersgruppeIds: [] }, fuerWenStamm: 'laedt' });
    wechsle('Was & wann');
    expect(karte('Für wen?').textContent).toMatch(/Wird geladen/);
    cleanup();
    zeigen({ fuerWenStamm: 'fehler' });
    wechsle('Was & wann');
    expect(within(karte('Für wen?')).queryByRole('button')).toBeNull();
  });

  it('ohne Recht zum Bearbeiten: kein Knopf', () => {
    zeigen({ darf: false });
    wechsle('Was & wann');
    expect(within(karte('Für wen?')).queryByRole('button')).toBeNull();
  });
});
