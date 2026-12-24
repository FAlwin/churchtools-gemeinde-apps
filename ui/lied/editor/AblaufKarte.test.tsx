// @vitest-environment jsdom
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { flowEintraege, flowSetzen, parseMetadata } from '@shared/lieder/chordpro';
import { AblaufKarte } from './AblaufKarte';

/** „Eigener Eintrag …“ (24.12.2026) – die Karte steht im Lied-Editor UND im Ablauf-Fenster am Liedblatt. */
const TEXT = '{title: T}\n{comment: Vers}\nA\n{comment: Chorus}\nB';
let jetzt = '';

/** Wie Editor und Fenster: Jede Änderung geht über `flowSetzen` in den Text. */
function Huelle({ start }: { start: string }) {
  const [text, setText] = useState(start);
  jetzt = text;
  return (
    <AblaufKarte
      text={text}
      immerOffen
      setzen={(e) => {
        const a = flowSetzen(text, e);
        if (a) setText(text.slice(0, a.from) + a.insert + text.slice(a.to));
      }}
    />
  );
}
const eintraege = () => flowEintraege(parseMetadata(jetzt).flow);
const oeffnen = () => fireEvent.click(screen.getByRole('button', { name: 'Eigener Eintrag …' }));
const feld = () => screen.getByRole<HTMLInputElement>('textbox', { name: /eigenen Eintrags/ });
const hinzu = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Hinzufügen' });

describe('AblaufKarte – eigener Eintrag', () => {
  it('vorbelegt mit „Zwischenspiel“; kommt ans Ende, ruhig gekennzeichnet, das Feld geht zu', () => {
    render(<Huelle start={TEXT} />);
    oeffnen();
    expect(feld().value).toBe('Zwischenspiel');
    fireEvent.click(hinzu());
    expect(eintraege()).toEqual(['Vers', 'Chorus', 'Zwischenspiel']);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('Zwischenspiel').closest('li')?.textContent).toContain('nicht im Text');
    expect(screen.getByText('Vers', { selector: 'li span' }).closest('li')?.textContent).toBe(
      'Vers',
    );
  });

  it('ein Komma im Namen macht nicht zwei Einträge daraus', () => {
    render(<Huelle start={TEXT} />);
    oeffnen();
    fireEvent.change(feld(), { target: { value: 'Gebet, still' } });
    fireEvent.click(hinzu());
    expect(eintraege()).toEqual(['Vers', 'Chorus', 'Gebet still']);
  });

  it('ein Name, der einen Teil meint, wird erklärt statt eingefügt; leer geht auch nicht', () => {
    render(<Huelle start={TEXT} />);
    oeffnen();
    fireEvent.change(feld(), { target: { value: 'C' } });
    expect(hinzu().disabled).toBe(true);
    expect(screen.getByText(/steht für den Teil „Chorus“/)).toBeTruthy();
    fireEvent.submit(feld());
    expect(jetzt).toBe(TEXT);
    fireEvent.change(feld(), { target: { value: ' , ' } });
    expect(hinzu().disabled).toBe(true);
  });

  it('hat das Lied selbst einen Teil „Zwischenspiel“, ist das Feld leer statt falsch vorbelegt', () => {
    render(<Huelle start={`${TEXT}\n{comment: Zwischenspiel}\n[C]`} />);
    oeffnen();
    expect(feld().value).toBe('');
  });

  it('passt gar kein Eintrag, sagt die Karte, dass das Blatt wie im Text bleibt', () => {
    render(<Huelle start={`{flow: Refrain, Gebet}\n${TEXT}`} />);
    expect(screen.getByText(/Kein Eintrag passt zu einem Teil/)).toBeTruthy();
  });
});
