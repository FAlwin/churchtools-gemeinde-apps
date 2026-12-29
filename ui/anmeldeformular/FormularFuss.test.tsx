// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { AnmeldeFormular } from './AnmeldeFormular';
import { DeineAnmeldung } from './DeineAnmeldung';
import { FormularFuss } from './FormularFuss';

const G = {
  impressum: 'https://gemeinde.de/impressum',
  datenschutz: 'https://gemeinde.de/datenschutz',
};
const ansicht = {
  basis: 'https://demo.church.tools',
  name: 'Sommerlager',
  gemeinde: 'Mustergemeinde',
  einstellungen: { ...neueEinstellungen('einfach'), gemeindeLinks: G },
};
const ziel = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('Fußzeile: Impressum und Datenschutzerklärung', () => {
  it('ohne Links wie bisher: kein leerer Link', () => {
    render(<FormularFuss ansicht={{ ...ansicht, einstellungen: neueEinstellungen('einfach') }} />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('eigener Link vor dem der Gemeinde; neuer Tab, damit die Eingaben stehen bleiben', () => {
    const einstellungen = {
      ...ansicht.einstellungen,
      eigeneLinks: { impressum: 'https://camp.de/impressum' },
    };
    render(<FormularFuss ansicht={{ ...ansicht, einstellungen }} />);
    expect(ziel('Impressum')).toBe('https://camp.de/impressum');
    expect(ziel('Datenschutzerklärung')).toBe(G.datenschutz);
    for (const a of screen.getAllByRole('link')) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toContain('noopener');
    }
  });

  it('eine unsichere Adresse wird nie zum Link, auch am Schema vorbei', () => {
    const einstellungen = {
      ...neueEinstellungen('einfach'),
      eigeneLinks: { impressum: 'javascript:alert(1)' },
    };
    render(<FormularFuss ansicht={{ ...ansicht, einstellungen }} />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('steht im Formular und auf „Deine Anmeldung“', () => {
    const { unmount } = render(<AnmeldeFormular ansicht={ansicht} heute="2026-10-12" />);
    expect(ziel('Impressum')).toBe(G.impressum);
    unmount();
    render(
      <DeineAnmeldung
        ansicht={ansicht}
        daten={{ veranstaltung: 'Sommerlager', anmelder: '', nachname: '', mail: '', personen: [] }}
        formularLink="https://anmeldung.example/"
        onAbsagen={() => Promise.reject(new Error('nicht im Test'))}
      />,
    );
    expect(ziel('Datenschutzerklärung')).toBe(G.datenschutz);
  });
});
