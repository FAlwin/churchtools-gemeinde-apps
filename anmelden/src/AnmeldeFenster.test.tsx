// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { offeneVeranstaltungAus, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import { beschreibungMit, publicGroup, signUpPerson } from '@shared/anmeldung/offene.testdaten';
import { SendeProblem, VORUEBERGEHEND } from '@shared/anmeldung/sendeSchleife';
import { setzeGeburtsdatum } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { anmeldeLink } from '@shared/anmeldung/termin';
import { ctBasis } from '@ui/ct/verbindung';
import { AnmeldeFenster } from './AnmeldeFenster';
import type { Profil } from './laden';
import { senderSetzen, type Sender } from './senden';

/**
 * Das Fenster „Anmelden“ (L2). Abgeschickt wird mit einem Sender-Ersatz (kein Netz); die echte Schleife ist in
 * `shared/anmeldung/sendeSchleife.test.ts` gegen ein nachgestelltes ChurchTools geprüft.
 */
const ICH: Profil = {
  id: 201,
  vor: 'Anna',
  nach: 'Muster',
  mail: 'anna@beispiel.test',
  geburt: '',
};

const veranstaltung = (
  stand: [string, string, string],
  termin = { beginn: '2027-01-20T10:00', ort: 'Saal' },
) =>
  offeneVeranstaltungAus(
    7,
    publicGroup('Kindertag', beschreibungMit(termin), [
      signUpPerson(201, 'Anna Muster', stand[0]),
      signUpPerson(202, 'Ben Muster', stand[1]),
      signUpPerson(203, 'Lia Muster', stand[2]),
    ]),
  )!;

function zeigen(v: OffeneVeranstaltung, o: { adresse?: string | null; onClose?: () => void } = {}) {
  const onClose = vi.fn(o.onClose);
  render(
    <AnmeldeFenster
      veranstaltung={v}
      ich={ICH}
      gemeinde="ECG"
      formularAdresse={o.adresse === undefined ? 'https://anmeldung.example/' : o.adresse}
      onClose={onClose}
    />,
  );
  return onClose;
}

const haken = (name: string) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: new RegExp(name) });
const weiter = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Weiter' });

let sender: ReturnType<typeof vi.fn<Sender>>;
beforeEach(() => {
  sender = vi.fn<Sender>();
  senderSetzen(sender);
});
afterEach(() => {
  cleanup();
  senderSetzen();
});

describe('Fenster „Anmelden“: wer kommt mit', () => {
  it('Kopf mit Name und Datum; die Personen aus signUpPersons; ich vorgewählt; Kontakt aus dem Profil als Anzeige', () => {
    const v = veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']);
    zeigen(v);
    expect(screen.getByRole('dialog', { name: 'Kindertag' })).toBeTruthy();
    expect(screen.getByText(v.wann)).toBeTruthy();
    expect(haken('Anna Muster').checked).toBe(true);
    expect(haken('Ben Muster').checked).toBe(false);
    expect(haken('Lia Muster').checked).toBe(false);
    expect(screen.getByText('anna@beispiel.test')).toBeTruthy();
    // Der Kontakt ist nur Anzeige – kein Eingabefeld im ersten Schritt.
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('wer schon dabei ist, steht grau mit Etikett da und lässt sich nicht anhaken', () => {
    zeigen(veranstaltung(['NOT_CLICKED', 'IN_GROUP', 'REQUESTED']));
    expect(haken('Ben Muster').disabled).toBe(true);
    expect(haken('Lia Muster').disabled).toBe(true);
    const ben = haken('Ben Muster').closest('li')!;
    expect(within(ben).getByText('angemeldet')).toBeTruthy();
    expect(within(haken('Lia Muster').closest('li')!).getByText('angefragt')).toBeTruthy();
    // (Ein Klick auf ein gesperrtes Feld kommt im Browser nicht an; hier gilt das Attribut `disabled`.)
  });

  it('R2-1: wer die Veranstaltung leitet (ChurchTools: „in der Gruppe“), steht als „Leitung“ da – nicht als „angemeldet“, nicht anhakbar', () => {
    const v = offeneVeranstaltungAus(
      7,
      publicGroup(
        'Kindertag',
        beschreibungMit({ beginn: '2027-01-20T10:00', ort: 'Saal' }, { leitung: [201] }),
        [
          signUpPerson(201, 'Anna Muster', 'IN_GROUP'),
          signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
          signUpPerson(203, 'Lia Muster', 'NOT_CLICKED'),
        ],
      ),
    )!;
    zeigen(v);
    const anna = haken('Anna Muster');
    expect(anna.disabled).toBe(true);
    expect(anna.checked).toBe(false);
    expect(within(anna.closest('li')!).getByText('Leitung')).toBeTruthy();
    expect(within(anna.closest('li')!).queryByText('angemeldet')).toBeNull();
    expect(within(haken('Ben Muster').closest('li')!).getByText('angemeldet')).toBeTruthy();
  });

  it('„Weiter“ geht nur mit mindestens einer Person', () => {
    zeigen(veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']));
    expect(weiter().disabled).toBe(false);
    fireEvent.click(haken('Anna Muster'));
    expect(weiter().disabled).toBe(true);
    fireEvent.click(haken('Ben Muster'));
    expect(weiter().disabled).toBe(false);
  });

  it('ich bin schon dabei: nichts vorgewählt, „Weiter“ gesperrt, bis jemand angehakt ist', () => {
    zeigen(veranstaltung(['IN_GROUP', 'NOT_CLICKED', 'NOT_CLICKED']));
    expect(weiter().disabled).toBe(true);
    fireEvent.click(haken('Ben Muster'));
    expect(weiter().disabled).toBe(false);
  });
});

describe('Fenster „Anmelden“: Fragen und Abschicken', () => {
  const zumFormular = (v = veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'])) => {
    const onClose = zeigen(v);
    fireEvent.click(haken('Ben Muster'));
    fireEvent.click(weiter());
    return onClose;
  };
  const abschicken = () => {
    fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
  };

  it('die gewählten Personen ohne Namensfelder; der Hinweis „Jemand fehlt?“ mit dem Link zum öffentlichen Formular', () => {
    zumFormular();
    expect(screen.getByText('Anna Muster')).toBeTruthy();
    expect(screen.getByText('Ben Muster')).toBeTruthy();
    expect(screen.queryByText('Lia Muster')).toBeNull();
    expect(document.getElementById('af-personen.0.pname-vor')).toBeNull();
    expect(screen.queryByRole('button', { name: /Weitere Person|Weiteres Kind/ })).toBeNull();
    const link = screen.getByRole('link', { name: 'Anmelde-Link' });
    // Gegen den Erzeuger gerechnet, nicht gegen ein Literal.
    expect(link.getAttribute('href')).toBe(anmeldeLink('https://anmeldung.example/', ctBasis(), 7));
  });

  it('die Adresse der Veranstaltung gilt vor dem Rückfall – für den Link „Jemand fehlt?“ und fürs Senden (L2b)', async () => {
    sender.mockResolvedValue({
      personen: [{ index: 0, name: 'Anna Muster', ergebnis: 'angemeldet' }],
      mail: 'anna@beispiel.test',
    });
    const v = offeneVeranstaltungAus(
      7,
      publicGroup(
        'Kindertag',
        beschreibungMit(
          { beginn: '2027-01-20T10:00', ort: 'Saal' },
          { formularAdresse: 'https://veranstaltung.example/' },
        ),
        [signUpPerson(201, 'Anna Muster', 'NOT_CLICKED')],
      ),
    )!;
    // Das Mitglied hat keine Adresse der Gemeinde lesen dürfen (`null`) – die der Veranstaltung reicht.
    zeigen(v, { adresse: null });
    fireEvent.click(weiter());
    const link = screen.getByRole('link', { name: 'Anmelde-Link' });
    expect(link.getAttribute('href')).toBe(
      anmeldeLink('https://veranstaltung.example/', ctBasis(), 7),
    );
    abschicken();
    await screen.findByText('Danke für die Anmeldung!');
    expect(sender.mock.calls[0][0].formularBasis).toBe('https://veranstaltung.example/');
  });

  it('Geburtsdatum vorbelegt: ich aus dem Profil, das Kind aus formData, sonst leer – und änderbar (L2b)', () => {
    const v = offeneVeranstaltungAus(
      7,
      publicGroup(
        'Freizeit',
        beschreibungMit(
          { beginn: '2027-01-20T10:00', ort: 'Saal' },
          { formular: setzeGeburtsdatum(neueEinstellungen('einfach').formular, true) },
        ),
        [
          signUpPerson(201, 'Anna Muster', 'NOT_CLICKED'),
          signUpPerson(202, 'Ben Muster', 'NOT_CLICKED', { birthday: '2015-06-02' }),
          signUpPerson(203, 'Lia Muster', 'NOT_CLICKED'),
        ],
      ),
    )!;
    render(
      <AnmeldeFenster
        veranstaltung={v}
        ich={{ ...ICH, geburt: '1985-03-14' }}
        gemeinde="ECG"
        formularAdresse={null}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(haken('Ben Muster'));
    fireEvent.click(haken('Lia Muster'));
    fireEvent.click(weiter());
    const wert = (i: number) =>
      (document.getElementById(`af-personen.${i}.birth`) as HTMLInputElement).value;
    expect([wert(0), wert(1), wert(2)]).toEqual(['1985-03-14', '2015-06-02', '']);
    const ben = document.getElementById('af-personen.1.birth') as HTMLInputElement;
    fireEvent.change(ben, { target: { value: '2015-06-03' } });
    expect(ben.value).toBe('2015-06-03');
  });

  it('Abschicken: der Sender bekommt Gruppe, ich und die Nummern in der Reihenfolge der Antworten; danach das Ergebnis', async () => {
    sender.mockResolvedValue({
      personen: [
        { index: 0, name: 'Anna Muster', ergebnis: 'angemeldet' },
        { index: 1, name: 'Ben Muster', ergebnis: 'angemeldet' },
      ],
      mail: 'anna@beispiel.test',
    });
    zumFormular();
    abschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(sender).toHaveBeenCalledTimes(1);
    const a = sender.mock.calls[0][0];
    expect([a.gruppeId, a.ich, a.personIds]).toEqual([7, 201, [201, 202]]);
    expect(a.formularBasis).toBe('https://anmeldung.example/');
  });

  it('bestätigt die Leitung jede Anmeldung (H3), ist es auch hier eine Anfrage', async () => {
    sender.mockResolvedValue({
      personen: [{ index: 0, name: 'Anna Muster', ergebnis: 'angefragt' }],
      mail: 'anna@beispiel.test',
      anfrage: true,
    });
    const v = veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']);
    zeigen({
      ...v,
      veranstaltung: { ...v.veranstaltung, anfrage: { haelt: true, grenze: null } },
    });
    fireEvent.click(weiter());
    expect(screen.queryByRole('button', { name: 'Verbindlich anmelden' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anfrage abschicken' }));
    expect(await screen.findByText('Deine Anfrage ist angekommen')).toBeTruthy();
  });

  it('nach dem Abschicken lädt „Schließen“ die Liste neu (onClose(true)); ohne Abschicken nicht', async () => {
    sender.mockResolvedValue({
      personen: [{ index: 0, name: 'Anna Muster', ergebnis: 'angemeldet' }],
      mail: 'anna@beispiel.test',
    });
    const onClose = zeigen(veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']));
    fireEvent.click(screen.getByRole('button', { name: /schließen/i }));
    expect(onClose).toHaveBeenLastCalledWith(false);

    cleanup();
    const zu = zeigen(veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']));
    fireEvent.click(weiter());
    abschicken();
    await screen.findByText('Danke für die Anmeldung!');
    fireEvent.click(screen.getByRole('button', { name: /schließen/i }));
    expect(zu).toHaveBeenLastCalledWith(true);
  });

  it('vorübergehender Fehler: Meldung, die Eingaben bleiben, nie „angemeldet“; der zweite Versuch klappt', async () => {
    sender.mockRejectedValueOnce(new SendeProblem(VORUEBERGEHEND)).mockResolvedValue({
      personen: [{ index: 0, name: 'Anna Muster', ergebnis: 'angemeldet' }],
      mail: 'anna@beispiel.test',
    });
    const onClose = zeigen(veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']));
    fireEvent.click(weiter());
    const tel = document.getElementById('af-anmeldung.tel') as HTMLInputElement | null;
    expect(tel).not.toBeNull();
    fireEvent.change(tel!, { target: { value: '0151 222' } });
    abschicken();
    const alarm = await screen.findByRole('alert');
    expect(alarm.textContent).toContain('noch einmal versuchen');
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
    expect(screen.queryByText(/angemeldet/)).toBeNull();
    // Die Eingabe steht noch da und das Häkchen auch.
    expect(tel!.value).toBe('0151 222');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /einverstanden/ }).checked).toBe(
      true,
    );
    // Nichts ist angekommen: Schließen lädt nicht neu.
    fireEvent.click(screen.getByRole('button', { name: /schließen/i }));
    expect(onClose).toHaveBeenLastCalledWith(false);
    cleanup();
    expect(sender).toHaveBeenCalledTimes(1);
  });

  it('„einzeln“: nur eine Person anhakbar, der neue Haken ersetzt den alten', () => {
    const v = veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']);
    v.veranstaltung.einstellungen.wer = 'einzeln';
    zeigen(v);
    fireEvent.click(haken('Ben Muster'));
    expect(haken('Ben Muster').checked).toBe(true);
    expect(haken('Anna Muster').checked).toBe(false);
  });

  it('Formular-Adresse unbekannt: der Hinweis steht, aber ohne Link', async () => {
    zeigen(veranstaltung(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']), { adresse: null });
    fireEvent.click(weiter());
    await waitFor(() => expect(screen.getByText(/Jemand fehlt\?/)).toBeTruthy());
    expect(screen.queryByRole('link', { name: 'Anmelde-Link' })).toBeNull();
  });
});

describe('Fenster „Anmelden“: wer laut Ausschreibung nicht passt (L3, E105)', () => {
  const mitRegel = (fuer: { targetGroup?: unknown; ageGroups?: unknown }) =>
    offeneVeranstaltungAus(
      7,
      publicGroup(
        'Frauentreff',
        beschreibungMit({ beginn: '2027-01-20T10:00', ort: 'Saal' }),
        [
          signUpPerson(201, 'Anna Muster', 'NOT_CLICKED', { sexId: 1 }),
          signUpPerson(202, 'Ben Muster', 'NOT_CLICKED', { sexId: 2 }),
        ],
        fuer,
      ),
    )!;

  it('eine unpassende Person trägt den Hinweis, ist nicht vorgewählt – und lässt sich trotzdem anhaken', () => {
    zeigen(mitRegel({ targetGroup: { id: 3, name: 'women', nameTranslated: 'Frauen' } }));
    // Anna (ich) ist laut Daten ein Mann: nicht vorgewählt, mit Hinweis.
    expect(haken('Anna Muster').checked).toBe(false);
    expect(screen.getAllByText('passt laut Ausschreibung nicht')).toHaveLength(1);
    expect(
      screen.getByText('passt laut Ausschreibung nicht').closest('label')?.textContent,
    ).toContain('Anna Muster');
    expect(haken('Anna Muster').disabled).toBe(false);
    fireEvent.click(haken('Anna Muster'));
    expect(haken('Anna Muster').checked).toBe(true);
    expect(weiter().disabled).toBe(false);
  });

  it('wer passt, hat keinen Hinweis; für alle: niemand grau, ich vorgewählt wie bisher', () => {
    zeigen(mitRegel({}));
    expect(screen.queryByText('passt laut Ausschreibung nicht')).toBeNull();
    expect(haken('Anna Muster').checked).toBe(true);
  });

  it('Altersgruppe: wer in keiner Gruppe liegt, ist grau; wer drin liegt oder dessen Alter fehlt, nicht', () => {
    const v = offeneVeranstaltungAus(
      7,
      publicGroup(
        'Kindertag',
        beschreibungMit({ beginn: '2027-01-20T10:00' }),
        [
          signUpPerson(201, 'Anna Muster', 'NOT_CLICKED', { birthday: '1985-03-14' }),
          signUpPerson(202, 'Ben Muster', 'NOT_CLICKED', { birthday: '2018-05-05' }),
          signUpPerson(203, 'Lia Muster', 'NOT_CLICKED'),
        ],
        { ageGroups: [{ id: 1, name: '0-12', start: 0, end: 12 }] },
      ),
    )!;
    zeigen(v);
    expect(screen.getAllByText('passt laut Ausschreibung nicht')).toHaveLength(1);
    expect(haken('Anna Muster').checked).toBe(false);
  });
});
