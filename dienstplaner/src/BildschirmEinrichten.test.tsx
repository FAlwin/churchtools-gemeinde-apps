// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ctBasis } from '@ui/ct/basis';
import { ABLAUF_VORGABE } from '@shared/propresenter/buehne';
import { BildschirmeAbschnitt } from './BildschirmeAbschnitt';
import { BildschirmEinrichten } from './BildschirmEinrichten';
import { buehneAusAdresse, buehnenAdresse, SCHLUESSEL_PLATZHALTER } from './reiter';
import { MODUL_KUERZEL } from './start';

const GRUPPEN = [
  { id: 5, name: 'Technik' },
  { id: 6, name: 'Musik' },
  { id: 7, name: 'Moderation' },
];
/** Die erwartete Adresse – ohne Angabe für ProPresenter (durchsichtig), wie das Fenster beginnt. */
const einstellung = (
  t: Omit<Parameters<typeof buehnenAdresse>[1], 'schwarz'> & { schwarz?: boolean },
) => buehnenAdresse(ctBasis(), { schwarz: false, ...t }, MODUL_KUERZEL);
const adressfeld = () => screen.getByLabelText<HTMLTextAreaElement>('Adresse');
const auswahl = (name: string) => screen.getByLabelText<HTMLSelectElement>(name);
const wahl = (name: string, option: string) => {
  const o = Array.from(auswahl(name).options).find((x) => x.textContent === option);
  if (!o) throw new Error(`Keine Auswahl „${option}“ in „${name}“`);
  fireEvent.change(auswahl(name), { target: { value: o.value } });
};

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'clipboard');
});

function oeffnen() {
  return render(<BildschirmEinrichten gruppen={GRUPPEN} onClose={() => undefined} />);
}

describe('Abschnitt „Bildschirme“', () => {
  it('der Satz, der Knopf; das Fenster erst nach dem Tipp (Sheet)', async () => {
    render(<BildschirmeAbschnitt gruppen={GRUPPEN} />);
    // Die Überschrift „Bildschirme“ gehört seit EO-1 zur Unterseite der Einstellungen (`EinstellungenSeite.uebersicht.test`).
    expect(screen.queryByRole('heading')).toBeNull();
    expect(document.body.textContent).toContain(
      'Eine Adresse für ProPresenter, einen Infoscreen oder einen Monitor am Bühnenrand',
    );
    expect(screen.queryByLabelText('Adresse')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Adresse zusammenstellen/ }));
    await screen.findByLabelText('Adresse');
  });
});

describe('Fenster „Adresse zusammenstellen“', () => {
  it('zuerst die kurze Adresse: automatisch, ohne weitere Angaben – gebaut von buehnenAdresse', () => {
    oeffnen();
    expect(adressfeld().value).toBe(einstellung({ ansicht: null, ...ABLAUF_VORGABE }));
    expect(adressfeld().value).toContain('#/buehne?login_token=HIER');
    expect(adressfeld().value).not.toContain('ansicht=');
  });

  it.each([
    ['Groß', 'voll'],
    ['Klein', 'klein'],
    ['Nur Zeit', 'zeit'],
    ['Ablauf', 'ablauf'],
  ] as const)('Ansicht „%s“ → ansicht=%s, und die Bühne liest es zurück', (text, fassung) => {
    oeffnen();
    wahl('Ansicht', text);
    expect(adressfeld().value).toBe(einstellung({ ansicht: fassung, ...ABLAUF_VORGABE }));
    const hash = adressfeld().value.slice(adressfeld().value.indexOf('#'));
    expect(buehneAusAdresse(hash)?.ansicht).toBe(fassung);
  });

  it('„Für: Bildschirm mit Browser“ → hintergrund=schwarz, für jede Ansicht; ProPresenter = durchsichtig', () => {
    oeffnen();
    expect(adressfeld().value).not.toContain('hintergrund');
    wahl('Für', 'Bildschirm mit Browser');
    expect(adressfeld().value).toBe(
      einstellung({ ansicht: null, ...ABLAUF_VORGABE, schwarz: true }),
    );
    wahl('Ansicht', 'Ablauf');
    const hash = adressfeld().value.slice(adressfeld().value.indexOf('#'));
    expect(buehneAusAdresse(hash)).toMatchObject({ ansicht: 'ablauf', schwarz: true });
    wahl('Für', 'ProPresenter');
    expect(adressfeld().value).not.toContain('hintergrund');
  });

  it('Aufbau, Erledigte und Infos stehen immer da, wählbar nur bei „Ablauf“', () => {
    oeffnen();
    const infos = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: /Dienstgruppen wählen/ });
    // Sie stehen immer da (Entwurf A), sind aber nur bei „Ablauf“ wählbar.
    expect(auswahl('Aufbau').disabled).toBe(true);
    expect(auswahl('Erledigte').disabled).toBe(true);
    expect(infos().disabled).toBe(true);
    wahl('Ansicht', 'Ablauf');
    expect(auswahl('Aufbau').disabled).toBe(false);
    expect(auswahl('Erledigte').disabled).toBe(false);
    expect(infos().disabled).toBe(false);
  });

  it('Aufbau und Erledigte ändern die Adresse – und kehren in die Vorgabe zurück', () => {
    oeffnen();
    wahl('Ansicht', 'Ablauf');
    wahl('Aufbau', 'Nur Liste');
    wahl('Erledigte', 'Ausgeblendet');
    expect(adressfeld().value).toBe(
      einstellung({ ansicht: 'ablauf', aufbau: 'liste', erledigt: 'weg', infos: 'alle' }),
    );
    const hash = adressfeld().value.slice(adressfeld().value.indexOf('#'));
    expect(buehneAusAdresse(hash)).toMatchObject({ aufbau: 'liste', erledigt: 'weg' });
    wahl('Aufbau', 'Jetzt oben');
    wahl('Erledigte', 'Abgeblendet');
    expect(adressfeld().value).toBe(einstellung({ ansicht: 'ablauf', ...ABLAUF_VORGABE }));
  });

  it('Infos: ohne Haken „keine“, eine Auswahl als Nummern, alle wieder gewählt = nichts in der Adresse', () => {
    oeffnen();
    wahl('Ansicht', 'Ablauf');
    // Anfangs sind alle gewählt: das Feld nennt sie, die Adresse nichts.
    expect(adressfeld().value).not.toContain('infos=');
    fireEvent.click(screen.getByRole('button', { name: /Dienstgruppen wählen/ }));
    const haken = (name: string) => screen.getByRole('checkbox', { name });
    fireEvent.click(haken('Technik'));
    expect(adressfeld().value).toBe(
      einstellung({ ansicht: 'ablauf', ...ABLAUF_VORGABE, infos: [6, 7] }),
    );
    expect(adressfeld().value).toContain('infos=6,7');
    fireEvent.click(haken('Musik'));
    fireEvent.click(haken('Moderation'));
    expect(adressfeld().value).toContain('infos=keine');
    fireEvent.click(haken('Technik'));
    fireEvent.click(haken('Musik'));
    fireEvent.click(haken('Moderation'));
    expect(adressfeld().value).not.toContain('infos=');
  });

  it('ohne eingefügten Schlüssel steht der Platzhalter in der Adresse', () => {
    oeffnen();
    for (const t of ['Groß', 'Ablauf']) wahl('Ansicht', t);
    const a = adressfeld().value;
    expect(a.split(SCHLUESSEL_PLATZHALTER)).toHaveLength(3); // genau zweimal
    expect(a.match(/login_token=([^&#]*)/g)).toEqual(['login_token=HIER', 'login_token=HIER']);
  });

  it('eingefügter Login-Token: kopiert wird die volle Adresse, angezeigt verdeckt, gespeichert nichts', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const vorher = { ...localStorage };
    const { unmount } = oeffnen();
    wahl('Ansicht', 'Ablauf');
    const tokenFeld = screen.getByLabelText<HTMLInputElement>(/^Login-Token$/);
    expect(tokenFeld.type).toBe('password');
    fireEvent.change(tokenFeld, { target: { value: '  ab+c/d=  ' } });
    // Anzeige: verdeckt, kein Teil des Tokens sichtbar.
    expect(adressfeld().value).not.toContain(encodeURIComponent('ab+c/d='));
    expect(adressfeld().value).not.toMatch(/login_token=ab/);
    expect(adressfeld().value.split('••••••')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Adresse kopieren' }));
    const voll = buehnenAdresse(
      ctBasis(),
      { ansicht: 'ablauf', ...ABLAUF_VORGABE, schwarz: false },
      MODUL_KUERZEL,
      'ab+c/d=',
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(voll));
    // Die Bühne liest den Token so zurück, wie er eingefügt wurde (ohne Leerzeichen).
    expect(buehneAusAdresse(voll.slice(voll.indexOf('#')))?.schluessel).toBe('ab+c/d=');
    expect(document.body.textContent).toContain('Gespeichert wird er nicht');
    expect({ ...localStorage }).toEqual(vorher);
    unmount();
    oeffnen();
    expect(screen.getByLabelText<HTMLInputElement>(/^Login-Token$/).value).toBe('');
    expect(adressfeld().value).toContain('login_token=HIER');
  });

  it('mit Token und ohne Zwischenablage steht die volle Adresse im Feld – zum Kopieren von Hand', async () => {
    oeffnen();
    fireEvent.change(screen.getByLabelText(/^Login-Token$/), { target: { value: 'xyz' } });
    expect(adressfeld().value).not.toContain('xyz');
    fireEvent.click(screen.getByRole('button', { name: 'Adresse kopieren' }));
    await screen.findByText(/bitte von Hand kopieren/);
    expect(adressfeld().value.match(/login_token=xyz/g)).toHaveLength(2);
  });

  it('zeigt die Vorschau, den Hinweis auf den Ersatz von „HIER“ und die Anleitung', async () => {
    oeffnen();
    await screen.findByLabelText('Vorschau');
    expect(document.body.textContent).toContain(
      'Ohne Login-Token: HIER zweimal durch den Login-Token des Kontos „Bühne“ ersetzen – Anleitung: Rechte Nr. 16',
    );
  });

  it('Kopieren: die Adresse geht in die Zwischenablage, der Knopf sagt „Kopiert“', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    oeffnen();
    wahl('Ansicht', 'Ablauf');
    const erwartet = adressfeld().value;
    fireEvent.click(screen.getByRole('button', { name: 'Adresse kopieren' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(erwartet));
    await screen.findByRole('button', { name: 'Kopiert' });
  });

  it('das Feld ist nur lesbar; ohne Zwischenablage sagt der Hinweis, wie es von Hand geht', async () => {
    oeffnen();
    expect(adressfeld().readOnly).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Adresse kopieren' }));
    await screen.findByText(/bitte von Hand kopieren/);
  });

  it('ohne Dienstgruppen entfällt die Auswahl der Infos', () => {
    render(<BildschirmEinrichten gruppen={[]} onClose={() => undefined} />);
    wahl('Ansicht', 'Ablauf');
    expect(screen.queryByRole('button', { name: /Dienstgruppen wählen/ })).toBeNull();
    expect(adressfeld().value).not.toContain('infos=');
  });
});
