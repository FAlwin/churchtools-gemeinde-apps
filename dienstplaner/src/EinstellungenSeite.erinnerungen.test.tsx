// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SpeicherErgebnis, Versioniert } from '@shared/ct/versionierterWert';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import type { EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import {
  VORSCHLAG_PLAN,
  VORSCHLAG_PUNKTE,
  type Abfrage,
  type AbfragenInhalt,
  type Erinnerungsplan,
} from '@shared/dienstplan/abfragen';
import {
  STANDARD_BETREFF,
  STANDARD_TEXT,
  STANDARD_TEXT_ABWESEND,
} from '@shared/dienstplan/abfrageMail';
import { standardInhalt, type AbfragenStand } from '@shared/dienstplan/abfragenSpeicher';

/** Eine Dienstgruppe, die „Erinnerungen per Mail“ eingeschaltet hat (R-6: der Standard ist „aus“) – für die Tests der Liste und Mail. */
const mitMails = (): AbfragenInhalt => ({ ...standardInhalt(), plan: VORSCHLAG_PLAN });
import type { AbfrageAnschluss } from './AbfrageFenster';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { EinstellungenBereich } from './reiter';
import { tagKurz } from '@shared/ct/datum';
import {
  ABFRAGE_UNLESBAR,
  MAILS_AUS,
  MAILS_FRIST,
  MAILS_SCHALTER,
  PLAN_GILT_AB_NAECHSTER,
  mailsAusLaufend,
} from './abfragenTexte';

// ProPresenter (A17-3): hier nicht eingerichtet – der Abschnitt fehlt, nichts geht ans Netz.
vi.mock('./ladePropresenter', () => ({
  ladePpAblage: () => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 }),
  ladePpEinstellung: () =>
    Promise.resolve({
      inhalt: { mitschalten: true },
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  speicherePpEinstellung: () => Promise.resolve({ ok: true, daten: null }),
}));

/**
 * **Abschnitt „Verfügbarkeit & Erinnerungen“ in den Einstellungen** (R-4). Die Regeln dahinter prüfen `abfragePlan.test.ts` und
 * `abfrageMail.test.ts`; hier geht es um die Seite: wer den Abschnitt sieht, was „Speichern“ schreibt (genau ein Aufruf je
 * geändertem Teil), und die Fehlerzweige – jeder einzeln.
 */
const HEUTE = '2026-12-01';
const ICH = { personId: 1, name: 'Alwin Friesen' };
const BEA = { personId: 2, name: 'Bea' };
const MUSIK: Dienstgruppe = { id: 4, name: 'Musik', fuerAlle: false };
const TECHNIK: Dienstgruppe = { id: 5, name: 'Technik', fuerAlle: false };

const version = (inhalt: AbfragenInhalt, v: number, von = BEA): Versioniert<AbfragenInhalt> => ({
  version: v,
  zeit: 'z',
  von,
  inhalt,
});
const abfrage: Abfrage = {
  id: 'a1',
  von: '2027-02-01',
  bis: '2027-03-31',
  frist: '2027-01-05',
  oeffnen: '2026-12-01',
  termine: [1, 2],
  gestartet: { personId: 2, name: 'Bea', zeit: 'z' },
  beendet: null,
};
const stand = (inhalt: AbfragenInhalt = mitMails(), v: number | null = null): AbfragenStand => ({
  inhalt,
  gespeichert: v === null ? null : version(inhalt, v),
  unlesbar: false,
  fehler: null,
});

const betriebsartStand = (): EinstellungenStand => ({
  betriebsart: STANDARD_BETRIEBSART,
  leitungSteuert: true,
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});

type Speichern = AbfrageAnschluss['speichern'];

const betriebsartLesen = () => Promise.resolve(betriebsartStand());
let geheZu: (b: EinstellungenBereich | null) => void = () => {};

function zeige(
  o: {
    bereich?: EinstellungenBereich | null;
    darfAendern?: boolean;
    gruppen?: Dienstgruppe[];
    lesen?: (id: number) => Promise<AbfragenStand>;
    speichern?: Speichern;
    betriebsartSpeichern?: () => Promise<SpeicherErgebnis<{ betriebsart: string }>>;
  } = {},
) {
  const lesen = vi.fn(o.lesen ?? (() => Promise.resolve(stand())));
  const speichern = vi.fn<Speichern>(
    o.speichern ?? ((_g, neu) => Promise.resolve({ ok: true, daten: version(neu, 1, ICH) })),
  );
  const betriebsart = vi.fn(
    o.betriebsartSpeichern ??
      (() =>
        Promise.resolve({
          ok: true,
          daten: { version: 1, zeit: 'z', von: ICH, inhalt: { betriebsart: 'klicken' } },
        } as SpeicherErgebnis<{ betriebsart: string }>)),
  );
  // Ein stabiles `lesen`/`speichern` über alle Zeichnungen: Wie in der App (Vorgabe aus `ladeEinstellungen`) lädt die Seite
  // beim Wechsel der Unterseite nicht neu – eine neue Funktion je Zeichnung täte es und verlöre die Wahl der Betriebsart.
  const seite = (bereich: EinstellungenBereich | null) => (
    <EinstellungenSeite
      bereich={bereich}
      darfAendern={o.darfAendern ?? true}
      ich={{ personId: 1, name: 'Alwin' }}
      abfragen={{
        anschluss: { lesen, speichern, ich: ICH },
        gruppen: o.gruppen ?? [MUSIK, TECHNIK],
        heute: HEUTE,
      }}
      lesen={betriebsartLesen}
      speichern={betriebsart as never}
    />
  );
  const ansicht = render(seite(o.bereich === undefined ? 'erinnerungen' : o.bereich));
  /** Eine andere Unterseite öffnen – die Seite bleibt dieselbe (wie beim Wechsel der Adresse), nichts geht verloren. */
  const gehe = (bereich: EinstellungenBereich | null) => ansicht.rerender(seite(bereich));
  geheZu = gehe;
  return { lesen, speichern, betriebsart, gehe };
}

const abschnitt = () => screen.findByRole('region', { name: 'Erinnerungen per Mail' });
const geladen = async () => {
  await abschnitt();
  await screen.findByRole('list', { name: 'Erinnerungen' });
};
const zeilen = () =>
  within(screen.getByRole('list', { name: 'Erinnerungen' })).getAllByRole('listitem');
/** Die Leiste unten („N Änderungen nicht gespeichert“) – `null`, wenn nichts ungespeichert ist. */
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
/** Gespeichert (oder nichts mehr offen): die Leiste ist weg, ohne Meldung – die Seite bleibt offen, nichts schließt. */
const gespeichert = async () => {
  await waitFor(() => expect(leiste()).toBeNull());
  expect(screen.queryByRole('alert')).toBeNull();
};
const art = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });
/** Die Art der Abfrage ist da (Unterseite „Verfügbarkeit fragen“, gelesen). */
const artGeladen = () => screen.findByRole('radiogroup', { name: 'Verfügbarkeit fragen' });
/** In der einen Wahl der Dienstgruppe (Überschrift mit Knopf) eine andere Gruppe wählen. */
const gruppeWaehlen = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /Dienstgruppe wählen/ }));
  fireEvent.click(screen.getByRole('option', { name }));
};
/** Betriebsart der Live-Ansicht wählen – auf ihrer Unterseite; danach zurück zum Bereich, in dem der Test weiterarbeitet. */
const liveWaehlen = async (zurueck: EinstellungenBereich | null = 'erinnerungen') => {
  geheZu('live');
  await screen.findByRole('radiogroup', { name: 'Live-Ansicht – für alle' });
  fireEvent.click(screen.getByRole('radio', { name: /Von Anfang an klicken/ }));
  geheZu(zurueck);
};
/** Die Art der Abfrage wählen – auf ihrer Unterseite; danach zurück zum Bereich, in dem der Test weiterarbeitet. */
const artWaehlen = async (name: RegExp, zurueck: EinstellungenBereich | null = 'erinnerungen') => {
  geheZu('verfuegbarkeit');
  await artGeladen();
  fireEvent.click(art(name));
  geheZu(zurueck);
};
const ZUSAGEN = /Ja · Vielleicht · Nein/;
const ABWESEND = /Nur abwesend/;
/** Das Fenster „Mailtext“ öffnen (die Zeile „Mailtext ›“ der Seite) – liefert Abfragen darin. */
const mailtextOeffnen = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Mailtext/ }));
  return within(screen.getByRole('dialog', { name: 'Mailtext' }));
};
const fertig = () => fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
/** Die Erklärung unter „Wie funktioniert das?“ aufklappen. */
const erklaerungAuf = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Wie funktioniert das?' }));
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const entfernen = (i: number) =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Erinnerung entfernen' })[i]);
const hinzufuegenTippen = (wort: RegExp | string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Erinnerung hinzufügen' }));
  fireEvent.click(screen.getByRole('button', { name: wort }));
};

/** Ein Dokument mit dieser Art (V-2) – für die Art-Tests und den Standardtext je Art. */
const mitArt = (verfuegbarkeit: 'zusagen' | 'abwesend', teil: Partial<AbfragenInhalt> = {}) => ({
  ...mitMails(),
  ...teil,
  verfuegbarkeit,
});

afterEach(cleanup);

describe('Wer den Bereich sieht', () => {
  it('Planer sehen „Erinnerungen per Mail“ in der Übersicht – unter der Dienstgruppe, vor „Für alle“', async () => {
    zeige({ bereich: null });
    const zeile = await screen.findByRole('button', { name: /Erinnerungen per Mail/ });
    expect(zeile).toBeTruthy();
    const titel = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(titel).toEqual(['Einstellungen', 'Für mich', 'Musik', 'Für alle']);
  });

  it('Nicht-Planer sehen ihn nicht – die Adresse führt in die Übersicht, und es wird nichts gelesen', async () => {
    const { lesen } = zeige({ darfAendern: false });
    await screen.findByRole('heading', { name: 'Einstellungen' });
    expect(screen.queryByRole('region', { name: 'Erinnerungen per Mail' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Erinnerungen per Mail/ })).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it('ohne planbare Dienstgruppe gibt es ihn nicht', async () => {
    const { lesen } = zeige({ gruppen: [] });
    await screen.findByRole('heading', { name: 'Einstellungen' });
    expect(screen.queryByRole('region', { name: 'Erinnerungen per Mail' })).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it('eine Gruppe: kein Wähler, der Name steht als Überschrift; mehrere: Wähler mit allen Gruppen', async () => {
    zeige({ gruppen: [MUSIK] });
    await geladen();
    expect(screen.queryByRole('button', { name: /Dienstgruppe wählen/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Musik' })).toBeTruthy();
    cleanup();
    zeige();
    await geladen();
    fireEvent.click(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' }));
    expect(
      within(screen.getByRole('listbox', { name: 'Dienstgruppe' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Musik', 'Technik']);
  });
});

describe('Liste', () => {
  it('ohne eigenen Plan der Standard: vier Erinnerungen mit den Werten des Plans', async () => {
    zeige();
    await geladen();
    expect(zeilen()).toHaveLength(VORSCHLAG_PUNKTE.length);
    expect(zeilen()[0].textContent).toContain('Beim Öffnen der Abfrage');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'Tage vor der Frist' }).value,
    ).toBe('2');
    expect(zeilen()[2].textContent).toContain('Am Tag der Frist');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'Wie oft nach der Frist' }).value,
    ).toBe('1');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', {
        name: 'Höchstens wie viele Erinnerungen nach der Frist',
      }).value,
    ).toBe('3');
  });

  it('ein eigener Plan wird gezeigt', async () => {
    const plan: Erinnerungsplan = { punkte: [{ art: 'frist' }], mail: null };
    zeige({
      lesen: () =>
        Promise.resolve(
          stand({ plan, abfragen: [], einrichtung: null, verfuegbarkeit: 'zusagen' as const }, 3),
        ),
    });
    await geladen();
    expect(zeilen()).toHaveLength(1);
  });

  it('hinzufügen: das Menü bietet nur noch fehlende Arten; „vor der Frist“ bringt eine neue Zeile', async () => {
    zeige();
    await geladen();
    fireEvent.click(screen.getByRole('button', { name: 'Erinnerung hinzufügen' }));
    expect(screen.getAllByRole('button', { name: /Einige Tage vor der Frist/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Am Tag der Frist' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Einige Tage vor der Frist/ }));
    expect(zeilen()).toHaveLength(5);
    const tage = screen.getAllByRole<HTMLSelectElement>('combobox', { name: 'Tage vor der Frist' });
    expect(tage.map((s) => s.value)).toEqual(['3', '2']);
    // 2 ist in der Auswahl der anderen Zeile gesperrt
    expect(within(tage[0]).getByRole<HTMLOptionElement>('option', { name: '2' }).disabled).toBe(
      true,
    );
  });

  it('entfernen nimmt genau diese Zeile weg; die Art lässt sich danach wieder hinzufügen', async () => {
    zeige();
    await geladen();
    entfernen(2);
    expect(zeilen().map((z) => z.textContent)).not.toContain('Am Tag der Frist');
    expect(screen.queryByText('Am Tag der Frist')).toBeNull();
    hinzufuegenTippen('Am Tag der Frist');
    expect(screen.getByText('Am Tag der Frist')).toBeTruthy();
  });

  it('ändern: ein anderer Wert in der Auswahl', async () => {
    zeige();
    await geladen();
    fireEvent.change(screen.getByRole('combobox', { name: 'Tage vor der Frist' }), {
      target: { value: '7' },
    });
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'Tage vor der Frist' }).value,
    ).toBe('7');
    fireEvent.change(screen.getByRole('combobox', { name: 'Wie oft nach der Frist' }), {
      target: { value: '2' },
    });
    expect(screen.getByRole('option', { name: 'alle 2 Tage' })).toBeTruthy();
  });
});

describe('Mail und Vorschau', () => {
  it('Die Seite zeigt nur die Zeile „Mailtext“; Betreff und Text stehen im Fenster, der Betreff mit dem Standard als Platzhalter', async () => {
    zeige();
    await geladen();
    expect(screen.getByRole('button', { name: /^Mailtext.*Standard/ })).toBeTruthy();
    expect(screen.queryByLabelText('Betreff')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const f = mailtextOeffnen();
    expect(f.getByLabelText('Betreff').getAttribute('placeholder')).toBe(STANDARD_BETREFF);
    expect(f.getByLabelText<HTMLTextAreaElement>('Text').value).toBe(STANDARD_TEXT);
    expect(f.getByText('Platzhalter – ein Tipp fügt ihn ein:')).toBeTruthy();
    expect(f.getAllByRole('button').map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['{zeitraum}', '{frist}', '{gruppe}', '{vorname}', 'Fertig']),
    );
  });

  it('„Auf Standard zurücksetzen“ erscheint im Fenster nur bei eigenem Text und setzt zurück', async () => {
    zeige();
    await geladen();
    const f = mailtextOeffnen();
    expect(f.queryByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeNull();
    fireEvent.change(f.getByLabelText('Betreff'), { target: { value: 'Mein Betreff' } });
    fireEvent.click(f.getByRole('button', { name: 'Auf Standard zurücksetzen' }));
    expect(f.getByLabelText<HTMLInputElement>('Betreff').value).toBe(STANDARD_BETREFF);
    expect(f.queryByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeNull();
    // Das Fenster arbeitet auf einer Kopie: Erst „Fertig“ übernimmt – hier ohne Unterschied zum Stand davor.
    fertig();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(leiste()).toBeNull();
    expect(screen.getByRole('button', { name: /^Mailtext.*Standard/ })).toBeTruthy();
  });

  it('„Fertig“ übernimmt die Änderung in die Seite (ungespeichert, „Eigener Text“); Schließen mit ✕ verwirft sie', async () => {
    zeige();
    await geladen();
    let f = mailtextOeffnen();
    fireEvent.change(f.getByLabelText('Text'), { target: { value: 'Hallo {vorname}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(leiste()).toBeNull();
    expect(screen.getByRole('button', { name: /^Mailtext.*Standard/ })).toBeTruthy();
    f = mailtextOeffnen();
    expect(f.getByLabelText<HTMLTextAreaElement>('Text').value).toBe(STANDARD_TEXT);
    fireEvent.change(f.getByLabelText('Text'), { target: { value: 'Hallo {vorname}' } });
    fertig();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    expect(screen.getByRole('button', { name: /^Mailtext.*Eigener Text/ })).toBeTruthy();
    expect(mailtextOeffnen().getByLabelText<HTMLTextAreaElement>('Text').value).toBe(
      'Hallo {vorname}',
    );
  });

  it('ein Platzhalter-Knopf fügt an der Stelle des Cursors ein; {vorname} geht im Betreff nicht', async () => {
    zeige();
    await geladen();
    const f = mailtextOeffnen();
    const text = f.getByLabelText<HTMLTextAreaElement>('Text');
    fireEvent.change(text, { target: { value: 'Hallo , bitte antworten.' } });
    text.focus();
    fireEvent.focus(text);
    text.setSelectionRange(6, 6);
    fireEvent.click(f.getByRole('button', { name: '{vorname}' }));
    expect(text.value).toBe('Hallo {vorname}, bitte antworten.');
    const betreff = f.getByLabelText<HTMLInputElement>('Betreff');
    fireEvent.change(betreff, { target: { value: 'Frist ' } });
    betreff.focus();
    fireEvent.focus(betreff);
    betreff.setSelectionRange(6, 6);
    fireEvent.click(f.getByRole('button', { name: '{frist}' }));
    expect(betreff.value).toBe('Frist {frist}');
    // Im Betreff gibt es {vorname} nicht: der Knopf ist gesperrt, der Betreff bleibt unberührt.
    expect(f.getByRole<HTMLButtonElement>('button', { name: '{vorname}' }).disabled).toBe(true);
    expect(betreff.value).toBe('Frist {frist}');
  });

  it('ohne vorher ins Feld zu tippen hängt der Platzhalter ans Ende des Texts', async () => {
    zeige();
    await geladen();
    const f = mailtextOeffnen();
    fireEvent.click(f.getByRole('button', { name: '{gruppe}' }));
    expect(f.getByLabelText<HTMLTextAreaElement>('Text').value).toBe(`${STANDARD_TEXT}{gruppe}`);
  });

  it('ein unbekannter Platzhalter wird im Fenster UND in der Zeile gemeldet, Speichern bleibt möglich', async () => {
    zeige();
    await geladen();
    const f = mailtextOeffnen();
    expect(f.queryByText(/Diesen Platzhalter gibt es nicht/)).toBeNull();
    fireEvent.change(f.getByLabelText('Betreff'), { target: { value: 'Im {zeitrum}' } });
    await f.findByText(/Diesen Platzhalter gibt es nicht: \{zeitrum\} im Betreff/);
    fertig();
    // Die Warnung steht auf der Seite in der Zeile, ohne dass man das Fenster öffnet.
    expect(screen.getByText('{zeitrum} gibt es nicht')).toBeTruthy();
    expect(speichernKnopf().disabled).toBe(false);
  });

  it('Stand und Warnungen stehen offen; wann die Mails kommen und die Einrichtung erst unter „Wie funktioniert das?“', async () => {
    zeige();
    await geladen();
    // Offen: die Zeile „In ChurchTools“ mit ihrem Stand.
    expect(screen.getByText('Einmalig nötig, damit Mails von selbst rausgehen')).toBeTruthy();
    expect(screen.queryByText(/Mails kommen gegen 0:15 Uhr/)).toBeNull();
    expect(screen.queryByText(/gegen 0:15 Uhr am jeweiligen Tag/)).toBeNull();
    expect(screen.queryByText(MAILS_FRIST)).toBeNull();
    erklaerungAuf();
    expect(screen.getByText(/gegen 0:15 Uhr am jeweiligen Tag/)).toBeTruthy();
    expect(screen.getByText(/Wer alles beantwortet hat oder pausiert, bekommt keine/)).toBeTruthy();
    expect(screen.getByText(MAILS_FRIST)).toBeTruthy();
    expect(screen.getByText(/legt der Dienstplaner in ChurchTools eine Hilfsgruppe/)).toBeTruthy();
  });

  it('Vorschau: Beispiel mit Standard; ändert sich mit der Liste', async () => {
    zeige();
    await geladen();
    const v = () => screen.getByLabelText('Vorschau').textContent ?? '';
    expect(v()).toContain(
      'Beispiel: Frist Di, 15.12., Zeitraum ab Di, 12.01. → Erinnerungen am Di, 01.12. · So, 13.12.',
    );
    entfernen(0);
    expect(v()).not.toContain('Di, 01.12.');
  });

  it('Vorschau: läuft eine Abfrage der Gruppe, zählen deren echte Tage', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(
            {
              plan: VORSCHLAG_PLAN,
              abfragen: [abfrage],
              einrichtung: null,
              verfuegbarkeit: 'zusagen' as const,
            },
            2,
          ),
        ),
    });
    await geladen();
    expect(screen.getByLabelText('Vorschau').textContent).toContain(
      'Läuft gerade: Frist Di, 05.01., Zeitraum ab Mo, 01.02. → Erinnerungen am',
    );
  });
});

describe('Plan während einer laufenden Abfrage (R-5b)', () => {
  const SATZ = 'Eine Abfrage läuft gerade – Änderungen am Plan gelten erst für die nächste.';

  it('läuft eine Abfrage der Gruppe, sagt ein leiser Satz: Änderungen gelten erst für die nächste', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(
            {
              plan: VORSCHLAG_PLAN,
              abfragen: [abfrage],
              einrichtung: null,
              verfuegbarkeit: 'zusagen' as const,
            },
            2,
          ),
        ),
    });
    await geladen();
    expect(screen.getByText(SATZ)).toBeTruthy();
  });

  it('läuft keine, steht er nicht da', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(
            {
              plan: VORSCHLAG_PLAN,
              abfragen: [],
              einrichtung: null,
              verfuegbarkeit: 'zusagen' as const,
            },
            2,
          ),
        ),
    });
    await geladen();
    expect(screen.queryByText(SATZ)).toBeNull();
  });
});

describe('Speichern – nur, was sich geändert hat', () => {
  it('die Einrichtung in ChurchTools geht beim Speichern des Plans nicht verloren', async () => {
    const inhalt: AbfragenInhalt = {
      plan: VORSCHLAG_PLAN,
      abfragen: [],
      einrichtung: { gruppeId: 5, routineId: 6 },
      verfuegbarkeit: 'zusagen',
    };
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(inhalt, 3)) });
    await geladen();
    entfernen(1);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1]).toMatchObject({
      einrichtung: { gruppeId: 5, routineId: 6 },
    });
  });

  it('nur der Plan: genau ein Aufruf für den Plan mit der gelesenen Version, die Abfragen unverändert, keiner für die Betriebsart', async () => {
    const inhalt: AbfragenInhalt = {
      plan: VORSCHLAG_PLAN,
      abfragen: [abfrage],
      einrichtung: null,
      verfuegbarkeit: 'zusagen' as const,
    };
    const { speichern, betriebsart } = zeige({
      lesen: () => Promise.resolve(stand(inhalt, 7)),
    });
    await geladen();
    entfernen(1);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledWith(
      4,
      {
        plan: {
          punkte: [
            { art: 'oeffnen' },
            { art: 'frist' },
            { art: 'nachFrist', alleTage: 1, hoechstens: 3 },
          ],
          mail: null,
        },
        abfragen: [abfrage],
        einrichtung: null,
        verfuegbarkeit: 'zusagen' as const,
      },
      ICH,
      7,
    );
    expect(betriebsart).not.toHaveBeenCalled();
  });

  it('nur die Betriebsart: kein Aufruf für den Plan', async () => {
    const { speichern, betriebsart } = zeige();
    await geladen();
    await liveWaehlen();
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(betriebsart).toHaveBeenCalledTimes(1);
    expect(speichern).not.toHaveBeenCalled();
  });

  it('beides geändert: je ein Aufruf', async () => {
    const { speichern, betriebsart } = zeige();
    await geladen();
    await liveWaehlen();
    entfernen(0);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(betriebsart).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledTimes(1);
  });

  it('nichts geändert: keine Leiste, nichts wird geschrieben', async () => {
    const { speichern, betriebsart } = zeige();
    await geladen();
    expect(leiste()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
    expect(betriebsart).not.toHaveBeenCalled();
  });

  it('entfernen und wieder hinzufügen = Standard: nichts geschrieben', async () => {
    const { speichern } = zeige();
    await geladen();
    entfernen(2);
    // Erst geändert (Leiste da), dann wieder gleich dem Standard: die Leiste geht von selbst, nichts wird geschrieben.
    expect(leiste()).not.toBeNull();
    hinzufuegenTippen('Am Tag der Frist');
    expect(leiste()).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('R-6: ein Plan mit den vier Punkten des Vorschlags ist kein Standard mehr – er wird ausdrücklich gespeichert', async () => {
    const eigener: Erinnerungsplan = { punkte: VORSCHLAG_PUNKTE.slice(0, 3), mail: null };
    const { speichern } = zeige({
      lesen: () =>
        Promise.resolve(
          stand(
            { plan: eigener, abfragen: [], einrichtung: null, verfuegbarkeit: 'zusagen' as const },
            4,
          ),
        ),
    });
    await geladen();
    hinzufuegenTippen(/Nach der Frist, wiederholt/);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan).toEqual({ punkte: VORSCHLAG_PUNKTE, mail: null });
  });

  it('eigener Betreff: gespeichert, der Text bleibt Standard (mail mit beiden Feldern)', async () => {
    const { speichern } = zeige();
    await geladen();
    const f = mailtextOeffnen();
    fireEvent.change(f.getByLabelText('Betreff'), { target: { value: ' Neu ' } });
    fertig();
    fireEvent.click(speichernKnopf());
    await gespeichert();
    const mail = speichern.mock.calls[0][1].plan?.mail;
    expect(mail?.betreff).toBe('Neu');
    expect(mail?.text.length).toBeGreaterThan(20);
  });
});

describe('Leiste: Zahl und Verwerfen mit allen drei Teilen', () => {
  it('Betriebsart, Art und Plan geändert: „3 Änderungen“ – Verwerfen setzt alle drei auf den gelesenen Stand zurück, nichts wird geschrieben', async () => {
    const { speichern, betriebsart } = zeige();
    await geladen();
    await liveWaehlen();
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    await artWaehlen(ABWESEND);
    expect(leiste()?.textContent).toContain('2 Änderungen nicht gespeichert');
    entfernen(0);
    expect(leiste()?.textContent).toContain('3 Änderungen nicht gespeichert');
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    expect(leiste()).toBeNull();
    expect(zeilen()).toHaveLength(VORSCHLAG_PUNKTE.length);
    geheZu('live');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /Bis Beginn/ })).checked,
    ).toBe(true);
    geheZu('verfuegbarkeit');
    expect(art(ZUSAGEN).checked).toBe(true);
    expect(speichern).not.toHaveBeenCalled();
    expect(betriebsart).not.toHaveBeenCalled();
  });

  it('Gruppenwechsel mit Änderungen: genau EINE Rückfrage', async () => {
    zeige();
    await geladen();
    entfernen(0);
    gruppeWaehlen('Technik');
    // Genau eine Rückfrage (die der Seite, für alle Dienstgruppen-Bereiche).
    expect(await screen.findAllByRole('button', { name: 'Verwerfen und wechseln' })).toHaveLength(
      1,
    );
  });
});

describe('Fehlerzweige – jeder einzeln', () => {
  it('Plan scheitert, Betriebsart klappt: Meldung nennt den Plan, die Leiste bleibt mit einer Änderung (N sinkt von 2 auf 1); zweiter Klick schreibt nur den Plan', async () => {
    let versuch = 0;
    const { speichern, betriebsart } = zeige({
      speichern: (_g, neu) =>
        Promise.resolve(
          versuch++ === 0
            ? { ok: false, grund: 'voruebergehend' }
            : { ok: true, daten: version(neu, 1, ICH) },
        ),
    });
    await geladen();
    await liveWaehlen();
    entfernen(0);
    expect(leiste()?.textContent).toContain('2 Änderungen nicht gespeichert');
    fireEvent.click(speichernKnopf());
    const meldung = await screen.findByRole('alert');
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    expect(meldung.textContent).toContain(
      'Erinnerungen für Musik: ChurchTools antwortet gerade nicht',
    );
    expect(meldung.textContent).toContain('Gespeichert: Live-Ansicht.');
    expect(leiste()).not.toBeNull();
    expect(zeilen()).toHaveLength(3);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(betriebsart).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledTimes(2);
  });

  it('Betriebsart scheitert, Plan klappt: Meldung nennt die Live-Ansicht; erneut wird nur sie geschrieben', async () => {
    let versuch = 0;
    const { speichern, betriebsart } = zeige({
      betriebsartSpeichern: () =>
        Promise.resolve(
          versuch++ === 0
            ? { ok: false, grund: 'voruebergehend' }
            : {
                ok: true,
                daten: { version: 1, zeit: 'z', von: ICH, inhalt: { betriebsart: 'klicken' } },
              },
        ),
    });
    await geladen();
    await liveWaehlen();
    entfernen(0);
    expect(leiste()?.textContent).toContain('2 Änderungen nicht gespeichert');
    fireEvent.click(speichernKnopf());
    const meldung = await screen.findByRole('alert');
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    expect(meldung.textContent).toContain('Live-Ansicht: ChurchTools antwortet gerade nicht');
    expect(meldung.textContent).toContain('Gespeichert: Erinnerungen für Musik.');
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(betriebsart).toHaveBeenCalledTimes(2);
  });

  it('Plan: Konflikt – nichts überschrieben, der neue Stand steht da, mit dem Namen', async () => {
    const fremd: AbfragenInhalt = {
      plan: { punkte: [{ art: 'frist' }], mail: null },
      abfragen: [],
      einrichtung: null,
      verfuegbarkeit: 'zusagen' as const,
    };
    zeige({
      speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: version(fremd, 5) }),
    });
    await geladen();
    entfernen(0);
    fireEvent.click(speichernKnopf());
    await screen.findByText(/Bea hat das inzwischen geändert – nichts überschrieben/);
    expect(zeilen()).toHaveLength(1);
    // Der Stand der anderen steht da – nichts mehr ungespeichert, die Leiste ist weg (die Meldung bleibt).
    expect(leiste()).toBeNull();
  });

  it('Plan: Konflikt, aber es steht schon genau das da, was gewünscht war: fertig', async () => {
    const gewuenscht: AbfragenInhalt = {
      plan: {
        punkte: VORSCHLAG_PUNKTE.slice(1),
        mail: null,
      },
      abfragen: [],
      einrichtung: null,
      verfuegbarkeit: 'zusagen' as const,
    };
    zeige({
      speichern: () =>
        Promise.resolve({ ok: false, grund: 'konflikt', jetzt: version(gewuenscht, 2, ICH) }),
    });
    await geladen();
    entfernen(0);
    fireEvent.click(speichernKnopf());
    await gespeichert();
  });

  it.each([
    ['kein-recht', /ChurchTools erlaubt dir das nicht/],
    ['abgemeldet', /Nicht mehr bei ChurchTools angemeldet/],
    ['nicht-angekommen', /nachgelesen steht aber der alte Stand da/],
  ] as const)(
    'Plan: Speichern scheitert mit „%s“: Meldung, Leiste bleibt, Änderung bleibt',
    async (grund, text) => {
      zeige({ speichern: () => Promise.resolve({ ok: false, grund }) });
      await geladen();
      entfernen(0);
      fireEvent.click(speichernKnopf());
      await screen.findByText(text);
      expect(leiste()).not.toBeNull();
      expect(zeilen()).toHaveLength(3);
    },
  );

  it('Plan: Speichern wirft – Meldung, Leiste bleibt', async () => {
    zeige({ speichern: () => Promise.reject(new Error('Netz')) });
    await geladen();
    entfernen(0);
    fireEvent.click(speichernKnopf());
    await screen.findByRole('alert');
    expect(leiste()).not.toBeNull();
  });

  it('unlesbar: Hinweis „neuere Version“, nichts änderbar, nie gespeichert', async () => {
    const { speichern } = zeige({
      lesen: () =>
        Promise.resolve({
          inhalt: mitMails(),
          gespeichert: version(mitMails(), 9),
          unlesbar: true,
          fehler: null,
        }),
    });
    await screen.findByText(ABFRAGE_UNLESBAR);
    expect(screen.queryByRole('button', { name: 'Erinnerung entfernen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Erinnerung hinzufügen' })).toBeNull();
    // Nichts änderbar, also nie eine Leiste und nie ein Schreiben.
    expect(leiste()).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('Lesefehler: nur der Abschnitt ist gesperrt, mit „Nochmal versuchen“, das neu liest', async () => {
    const lesen = vi
      .fn<(id: number) => Promise<AbfragenStand>>()
      .mockResolvedValueOnce({ ...stand(), fehler: 'voruebergehend' })
      .mockResolvedValue(stand());
    const { speichern } = zeige({ lesen });
    await screen.findByText(/die Abfrage konnte nicht gelesen werden/);
    expect(screen.queryByRole('list', { name: 'Erinnerungen' })).toBeNull();
    // die Betriebsart bleibt bedienbar
    geheZu('live');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /Von Anfang an klicken/ }))
        .disabled,
    ).toBe(false);
    geheZu('erinnerungen');
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    await geladen();
    expect(lesen).toHaveBeenCalledTimes(2);
    expect(speichern).not.toHaveBeenCalled();
  });

  it('Lesen wirft: wie ein vorübergehender Fehler', async () => {
    zeige({ lesen: () => Promise.reject(new Error('Netz')) });
    await screen.findByRole('button', { name: 'Nochmal versuchen' });
    expect(screen.queryByRole('list', { name: 'Erinnerungen' })).toBeNull();
  });
});

describe('Gruppenwechsel', () => {
  it('ohne Änderungen: sofort, die andere Gruppe wird frisch gelesen', async () => {
    const { lesen } = zeige();
    await geladen();
    gruppeWaehlen('Technik');
    await waitFor(() => expect(lesen).toHaveBeenLastCalledWith(5));
    expect(screen.queryByText('Änderungen verwerfen?')).toBeNull();
  });

  it('mit ungespeicherten Änderungen: Rückfrage; Abbrechen behält Gruppe und Änderung', async () => {
    const { lesen } = zeige();
    await geladen();
    entfernen(0);
    gruppeWaehlen('Technik');
    await screen.findByText('Änderungen verwerfen?');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy();
    expect(zeilen()).toHaveLength(3);
    expect(lesen).toHaveBeenCalledTimes(1);
  });

  it('mit ungespeicherten Änderungen: „Verwerfen und wechseln“ liest die andere Gruppe, die Änderung ist weg', async () => {
    const { lesen, speichern } = zeige();
    await geladen();
    entfernen(0);
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(lesen).toHaveBeenLastCalledWith(5));
    await waitFor(() => expect(zeilen()).toHaveLength(4));
    expect(speichern).not.toHaveBeenCalled();
  });
});

describe('Verfügbarkeit fragen (V-2)', () => {
  it('Planer sehen auf der Unterseite die Auswahl mit beiden Unterzeilen; Startwert „Ja · Vielleicht · Nein“', async () => {
    zeige({ bereich: 'verfuegbarkeit' });
    await artGeladen();
    const gruppe = screen.getByRole('radiogroup', { name: 'Verfügbarkeit fragen' });
    expect(within(gruppe).getAllByRole('radio')).toHaveLength(2);
    expect(art(ZUSAGEN).checked).toBe(true);
    expect(art(ABWESEND).checked).toBe(false);
    // Auf der Seite stehen die kurzen Unterzeilen; die langen Sätze erst unter „Wie funktioniert das?“.
    expect(gruppe.textContent).toContain('Jede Person antwortet je Termin.');
    expect(gruppe.textContent).toContain('Jede Person hakt nur an, wann sie nicht kann.');
    expect(screen.queryByText(/Die Planer sehen „Ja“ und „Vielleicht“ beim Einteilen/)).toBeNull();
    expect(screen.queryByText(/Alle anderen Termine gelten als „kann“/)).toBeNull();
    erklaerungAuf();
    expect(screen.getByText(/Die Planer sehen „Ja“ und „Vielleicht“ beim Einteilen/)).toBeTruthy();
    expect(screen.getByText(/Alle anderen Termine gelten als „kann“/)).toBeTruthy();
    // eigene Unterseite: die Liste der Erinnerungen steht dort nicht
    expect(screen.queryByRole('list', { name: 'Erinnerungen' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Verfügbarkeit fragen' })).toBeTruthy();
  });

  it('Nicht-Planer sehen sie nicht – die Adresse führt in die Übersicht, es wird nichts gelesen', async () => {
    const { lesen } = zeige({ bereich: 'verfuegbarkeit', darfAendern: false });
    await screen.findByRole('heading', { name: 'Einstellungen' });
    expect(screen.queryByRole('radiogroup', { name: 'Verfügbarkeit fragen' })).toBeNull();
    expect(screen.queryByRole('radio', { name: ABWESEND })).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it('eine gespeicherte Art „Nur abwesend“ wird gezeigt', async () => {
    zeige({
      bereich: 'verfuegbarkeit',
      lesen: () => Promise.resolve(stand(mitArt('abwesend'), 3)),
    });
    await artGeladen();
    expect(art(ABWESEND).checked).toBe(true);
    expect(art(ZUSAGEN).checked).toBe(false);
  });

  it('wählen und „Speichern“: ein Schreiben mit der neuen Art; Plan, Abfragen und Einrichtung bleiben, mit der gelesenen Version', async () => {
    const inhalt = mitArt('zusagen', {
      abfragen: [abfrage],
      einrichtung: { gruppeId: 5, routineId: 6 },
    });
    const { speichern } = zeige({
      bereich: 'verfuegbarkeit',
      lesen: () => Promise.resolve(stand(inhalt, 3)),
    });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern).toHaveBeenCalledTimes(1);
    const [gruppeId, wunsch, , lesVersion] = speichern.mock.calls[0];
    expect(gruppeId).toBe(4);
    expect(lesVersion).toBe(3);
    expect(wunsch).toEqual({ ...inhalt, verfuegbarkeit: 'abwesend' });
  });

  it('nur die Art geändert: ein ausdrücklich gespeicherter Plan bleibt, wie er ist (wird nicht zu „null“ umgerechnet)', async () => {
    const inhalt = mitArt('zusagen', { plan: VORSCHLAG_PLAN });
    const { speichern } = zeige({
      bereich: 'verfuegbarkeit',
      lesen: () => Promise.resolve(stand(inhalt, 3)),
    });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan).toEqual(VORSCHLAG_PLAN);
  });

  it('nur der Plan geändert: die Art bleibt, wie gelesen', async () => {
    const { speichern } = zeige({
      bereich: 'verfuegbarkeit',
      lesen: () => Promise.resolve(stand(mitArt('abwesend'), 3)),
    });
    await artGeladen();
    geheZu('erinnerungen');
    await geladen();
    entfernen(0);
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].verfuegbarkeit).toBe('abwesend');
    expect(speichern.mock.calls[0][1].plan).not.toBeNull();
  });

  it('Plan und Art zusammen: genau ein Schreiben (die Leiste zählt zwei Änderungen)', async () => {
    const { speichern } = zeige({ bereich: 'verfuegbarkeit' });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    geheZu('erinnerungen');
    await geladen();
    entfernen(0);
    expect(leiste()?.textContent).toContain('2 Änderungen nicht gespeichert');
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(speichern.mock.calls[0][1].verfuegbarkeit).toBe('abwesend');
    expect(speichern.mock.calls[0][1].plan?.punkte).toHaveLength(3);
  });

  it('nichts geändert: keine Leiste, nichts wird geschrieben – auch nach Hin- und Zurückwählen', async () => {
    const { speichern, betriebsart } = zeige({ bereich: 'verfuegbarkeit' });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    expect(leiste()).not.toBeNull();
    fireEvent.click(art(ZUSAGEN));
    expect(leiste()).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
    expect(betriebsart).not.toHaveBeenCalled();
  });

  it('Konflikt: hat ein anderer inzwischen geschrieben, wird nichts überschrieben und sein Stand erscheint', async () => {
    const fremd = version(
      mitArt('zusagen', { plan: { punkte: [{ art: 'frist' }], mail: null } }),
      4,
    );
    zeige({
      bereich: 'verfuegbarkeit',
      speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: fremd }),
    });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    fireEvent.click(speichernKnopf());
    const meldung = await screen.findByRole('alert');
    expect(meldung.textContent).toContain('Bea hat das inzwischen geändert – nichts überschrieben');
    expect(leiste()).toBeNull();
    await waitFor(() => expect(art(ZUSAGEN).checked).toBe(true));
    geheZu('erinnerungen');
    expect(zeilen()).toHaveLength(1);
  });

  it('Konflikt, aber es steht schon genau das da (früherer Versuch kam an): fertig', async () => {
    const schon = version(mitArt('abwesend'), 4);
    zeige({
      bereich: 'verfuegbarkeit',
      speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: schon }),
    });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    fireEvent.click(speichernKnopf());
    await gespeichert();
  });

  it('Konflikt mit gleichem Plan, aber anderer Art: nicht „fertig“ – der fremde Stand erscheint', async () => {
    const fremd = version(mitArt('zusagen'), 4);
    zeige({
      bereich: 'verfuegbarkeit',
      speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: fremd }),
    });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    fireEvent.click(speichernKnopf());
    // Anders als beim „fertig“ oben: eine Meldung steht da, und der fremde Stand ersetzt die Wahl.
    await screen.findByRole('alert');
    expect(leiste()).toBeNull();
    await waitFor(() => expect(art(ZUSAGEN).checked).toBe(true));
  });

  it('ein unlesbares Dokument sperrt die Auswahl (nie überschreiben)', async () => {
    zeige({
      bereich: 'verfuegbarkeit',
      lesen: () =>
        Promise.resolve({
          inhalt: mitMails(),
          gespeichert: version(mitMails(), 2),
          unlesbar: true,
          fehler: null,
        }),
    });
    await screen.findByText(ABFRAGE_UNLESBAR);
    expect(screen.queryByRole('radiogroup', { name: 'Verfügbarkeit fragen' })).toBeNull();
  });

  it('Gruppenwechsel mit nur geänderter Art: Rückfrage, „Verwerfen und wechseln“ liest die andere Gruppe', async () => {
    const { lesen, speichern } = zeige({ bereich: 'verfuegbarkeit' });
    await artGeladen();
    fireEvent.click(art(ABWESEND));
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(lesen).toHaveBeenLastCalledWith(5));
    await waitFor(() => expect(art(ZUSAGEN).checked).toBe(true));
    expect(speichern).not.toHaveBeenCalled();
  });
});

describe('Standardtext der Mail je Art (nach V-6)', () => {
  /** Das Feld „Text“ im Fenster „Mailtext“ – das Fenster wird dafür geöffnet. */
  const text = () => mailtextOeffnen().getByLabelText<HTMLTextAreaElement>('Text');

  it('bei „Nur abwesend“ steht der passende Standardtext im Feld und als Platzhalter', async () => {
    zeige({ lesen: () => Promise.resolve(stand(mitArt('abwesend'), 3)) });
    await geladen();
    const t = text();
    expect(t.value).toBe(STANDARD_TEXT_ABWESEND);
    expect(t.getAttribute('placeholder')).toBe(STANDARD_TEXT_ABWESEND);
    expect(screen.queryByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeNull();
  });

  it('Art umstellen (ungespeichert): der Text folgt; es zählt nur die Art, gespeichert wird kein Text', async () => {
    const inhalt = mitArt('zusagen');
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(inhalt, 3)) });
    await geladen();
    expect(text().value).toBe(STANDARD_TEXT);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    await artWaehlen(ABWESEND);
    // Der Bereich war weg und ist wieder da: Der Text folgt der Art trotzdem.
    expect(text().value).toBe(STANDARD_TEXT_ABWESEND);
    expect(screen.queryByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeNull();
    fertig();
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1]).toEqual({ ...inhalt, verfuegbarkeit: 'abwesend' });
  });

  it('eigener Betreff, dann Art umstellen: der Text bleibt Standard der neuen Art', async () => {
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(mitArt('zusagen'), 3)) });
    await geladen();
    const f = mailtextOeffnen();
    fireEvent.change(f.getByLabelText('Betreff'), { target: { value: 'Mein Betreff' } });
    fertig();
    await artWaehlen(ABWESEND);
    expect(text().value).toBe(STANDARD_TEXT_ABWESEND);
    fertig();
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan?.mail).toEqual({
      betreff: 'Mein Betreff',
      text: STANDARD_TEXT_ABWESEND,
    });
  });

  it('„Auf Standard zurücksetzen“ nimmt den Text der gewählten Art', async () => {
    zeige({ lesen: () => Promise.resolve(stand(mitArt('abwesend'), 3)) });
    await geladen();
    const f = mailtextOeffnen();
    fireEvent.change(f.getByLabelText('Text'), { target: { value: 'Eigener Text' } });
    fireEvent.click(f.getByRole('button', { name: 'Auf Standard zurücksetzen' }));
    expect(f.getByLabelText<HTMLTextAreaElement>('Text').value).toBe(STANDARD_TEXT_ABWESEND);
  });
});

describe('Schalter „Erinnerungen per Mail“ (R-6)', () => {
  const schalter = () => screen.findByRole('button', { name: MAILS_SCHALTER });
  const aus = (extra: Partial<AbfragenInhalt> = {}): AbfragenInhalt => ({
    ...standardInhalt(),
    ...extra,
  });
  const lesenAus =
    (inhalt: AbfragenInhalt, v = 2) =>
    () =>
      Promise.resolve(stand(inhalt, v));

  it('Standard „aus“: der Schalter ist aus, es steht nur der Satz – keine Liste, kein Mailtext, keine Vorschau, kein Kasten', async () => {
    zeige({ lesen: lesenAus(aus({ einrichtung: { gruppeId: 5, routineId: 6 } })) });
    const knopf = await schalter();
    expect(knopf.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(MAILS_AUS)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Erinnerungen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Erinnerung hinzufügen' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mailtext/ })).toBeNull();
    expect(screen.queryByLabelText('Vorschau')).toBeNull();
    expect(screen.queryByText(/gegen 0:15 Uhr am jeweiligen Tag/)).toBeNull();
    // Auch bei einer schon eingerichteten Gruppe: der Kasten fehlt.
    expect(screen.queryByRole('group', { name: 'In ChurchTools' })).toBeNull();
    expect(screen.queryByText(MAILS_FRIST)).toBeNull();
  });

  it('einschalten füllt den Vorschlag, zeigt Liste, Mailtext, Kasten und den Satz zur Frist – gespeichert wird der eigene Plan', async () => {
    const { speichern } = zeige({
      lesen: lesenAus(aus({ einrichtung: { gruppeId: 5, routineId: 6 } })),
    });
    fireEvent.click(await schalter());
    expect((await schalter()).getAttribute('aria-pressed')).toBe('true');
    expect(zeilen()).toHaveLength(VORSCHLAG_PUNKTE.length);
    expect(screen.queryByText(MAILS_AUS)).toBeNull();
    erklaerungAuf();
    expect(screen.getByText(MAILS_FRIST)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Mailtext/ })).toBeTruthy();
    expect(screen.getByLabelText('Vorschau')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'In ChurchTools' })).toBeTruthy();
    expect(leiste()).not.toBeNull();
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan).toEqual({ punkte: VORSCHLAG_PUNKTE, mail: null });
  });

  it('ausschalten blendet Liste und Kasten aus; Speichern schreibt „plan: null“ (der Standard)', async () => {
    const { speichern } = zeige({
      lesen: lesenAus(mitMails(), 3),
    });
    await geladen();
    fireEvent.click(await schalter());
    expect(screen.queryByRole('list', { name: 'Erinnerungen' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'In ChurchTools' })).toBeNull();
    expect(screen.getByText(MAILS_AUS)).toBeTruthy();
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan).toBeNull();
  });

  it('ein eigener Betreff bleibt beim Ausschalten erhalten: gespeichert wird ein Plan ohne Punkte, mit der Mail', async () => {
    const { speichern } = zeige({
      lesen: lesenAus(
        {
          ...mitMails(),
          plan: {
            punkte: [...VORSCHLAG_PUNKTE],
            mail: { betreff: 'Mein Betreff', text: 'Mein Text' },
          },
        },
        3,
      ),
    });
    await geladen();
    fireEvent.click(await schalter());
    fireEvent.click(speichernKnopf());
    await gespeichert();
    expect(speichern.mock.calls[0][1].plan).toEqual({
      punkte: [],
      mail: { betreff: 'Mein Betreff', text: 'Mein Text' },
    });
  });

  it('läuft eine Abfrage und der Schalter wird auf „aus“ gelegt: der Hinweis mit der Frist steht direkt darunter', async () => {
    zeige({ lesen: lesenAus({ ...mitMails(), abfragen: [abfrage] }, 3) });
    await geladen();
    const text = mailsAusLaufend(tagKurz(abfrage.frist));
    expect(screen.queryByText(text)).toBeNull();
    fireEvent.click(await schalter());
    expect(screen.getByText(text)).toBeTruthy();
    expect(text).toContain('Frist Di, 05.01.');
    // Wieder an: der Hinweis geht.
    fireEvent.click(await schalter());
    expect(screen.queryByText(text)).toBeNull();
  });

  it('läuft eine Abfrage, aber „aus“ war schon gespeichert: kein Hinweis (nichts ändert sich)', async () => {
    zeige({ lesen: lesenAus(aus({ abfragen: [abfrage] }), 3) });
    await schalter();
    expect(screen.queryByText(mailsAusLaufend(tagKurz(abfrage.frist)))).toBeNull();
  });
});

describe('Erinnerungen kompakt (EO-3)', () => {
  it('„Gilt ab der nächsten Abfrage“ und die Vorschau stehen offen, ohne die Erklärung zu öffnen', async () => {
    zeige({ lesen: () => Promise.resolve(stand({ ...mitMails(), abfragen: [abfrage] }, 3)) });
    await geladen();
    expect(screen.getByText(PLAN_GILT_AB_NAECHSTER)).toBeTruthy();
    expect(screen.getByLabelText('Vorschau')).toBeTruthy();
    expect(screen.queryByText(MAILS_FRIST)).toBeNull();
  });

  it('„Fertig“ ohne Änderung lässt die Zeile „Mailtext“ bei „Standard“ und die Seite ungeändert', async () => {
    zeige();
    await geladen();
    expect(screen.getByRole('button', { name: /^Mailtext.*Standard/ })).toBeTruthy();
    mailtextOeffnen();
    fertig();
    expect(leiste()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: /^Mailtext.*Standard/ })).toBeTruthy();
  });
});
