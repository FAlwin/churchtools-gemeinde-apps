// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TempoMenu } from './TempoMenu';
import { MIN_TIPPS } from '../utils/tapTempo';
import { isPulsable, MAX_BPM, MIN_BPM } from '../utils/bpmPulse';
import { KLICK_LAUF_VORGABE, type KlickLauf } from '../utils/klickLauf';
import { taktRaster } from '../utils/metronome';

/**
 * Das Klick-Fenster (Entwurf 4). Zwei Grenzen sind das Wichtigste: Das Tempo in ChurchTools gilt für **alle** – der
 * Speichern-Knopf darf nicht zu früh und nicht ohne Berechtigung da sein. Alles andere gehört nur diesem Gerät.
 *
 * Das Antippen läuft über `performance.now()` – mit einer gestellten Uhr ist das Ergebnis eine Rechnung.
 */
let jetzt = 0;
beforeEach(() => {
  jetzt = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => jetzt);
});
afterEach(() => vi.restoreAllMocks());

interface Optionen {
  liedTempo?: number | null;
  timeSig?: string | null;
  zaehlweise?: number | null;
  darfSpeichern?: boolean;
  onSpeichern?: (tempo: number) => Promise<void>;
  laeuft?: boolean;
  soLaeuft?: Partial<KlickLauf>;
}

/** Tempo und „So läuft es“ liegen im Liedblatt – hier hält sie eine Hülle, gerechnet wird mit den echten Regeln. */
function zeige(o: Optionen = {}) {
  const liedTempo = o.liedTempo === undefined ? 120 : o.liedTempo;
  const timeSig = o.timeSig === undefined ? '4/4' : o.timeSig;
  const props = {
    onSpeichern: o.onSpeichern ?? vi.fn().mockResolvedValue(undefined),
    starten: vi.fn(),
    stoppen: vi.fn(),
    setNurDiesesLied: vi.fn(),
    setLautstaerke: vi.fn(),
    setSoLaeuft: vi.fn<(l: KlickLauf) => void>(),
    onZaehlweise: vi.fn(),
    onUnterteilung: vi.fn(),
    onBetonungen: vi.fn(),
    onClose: vi.fn(),
  };
  function Huelle() {
    const [wert, setWert] = useState<number | null>(null);
    const [soLaeuft, setSoLaeuft] = useState<KlickLauf>({ ...KLICK_LAUF_VORGABE, ...o.soLaeuft });
    const raster = taktRaster(wert ?? liedTempo, timeSig, o.zaehlweise ?? null);
    return (
      <TempoMenu
        steuerung={{
          tempoWert: wert,
          setTempoWert: setWert,
          wirksamesTempo: wert ?? liedTempo,
          klickTempo: raster.klickTempo,
          spielbar: isPulsable(raster.klickTempo),
          schlaegeProTakt: raster.schlaegeProTakt,
          betonungen: [2, 1, 1, 1],
          unterteilung: 'schlag',
          laeuft: o.laeuft ?? false,
          starten: props.starten,
          stoppen: props.stoppen,
          soLaeuft,
          setSoLaeuft: (l) => {
            props.setSoLaeuft(l);
            setSoLaeuft(l);
          },
          nurDiesesLied: false,
          setNurDiesesLied: props.setNurDiesesLied,
          lautstaerke: 70,
          setLautstaerke: props.setLautstaerke,
        }}
        liedTempo={liedTempo}
        timeSig={timeSig}
        zaehlweise={o.zaehlweise ?? null}
        onZaehlweise={props.onZaehlweise}
        onUnterteilung={props.onUnterteilung}
        onBetonungen={props.onBetonungen}
        darfSpeichern={o.darfSpeichern ?? true}
        onSpeichern={props.onSpeichern}
        onClose={props.onClose}
      />
    );
  }
  render(<Huelle />);
  return props;
}

// Generisch statt `as HTMLInputElement`: Die Zusicherung braucht `tsc` fuer `.value`, waehrend die
// Lint-Regel `no-unnecessary-type-assertion` sie fuer ueberfluessig hielt. Die generische Form
// stellt beide zufrieden – und ist ohnehin der von Testing Library vorgesehene Weg.
const feld = () => screen.getByRole<HTMLInputElement>('textbox');
const speichernKnopf = () => screen.queryByRole('button', { name: /in ChurchTools speichern/ });
const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
/** Eine Unterseite öffnen. */
const oeffne = (zeile: 'Einzählen' | 'Takt & Klang') => {
  // Der Startknopf heißt auch „Einzählen“ – die Zeile trägt zusätzlich ihren Kurzwert.
  const treffer = screen.getAllByRole('button').filter((b) => b.textContent.startsWith(zeile));
  fireEvent.click(treffer[treffer.length - 1]);
};
const gesperrt = (b: HTMLElement) => b.hasAttribute('disabled');

/** `anzahl` Tipps im Abstand `abstandMs` – die gestellte Uhr wird dabei weitergedreht. */
function tippen(anzahl: number, abstandMs: number) {
  for (let i = 0; i < anzahl; i++) {
    fireEvent.click(knopf(/^Tippen/));
    jetzt += abstandMs;
  }
}

describe('TempoMenu – ein Wert, vier Wege', () => {
  it('zeigt das Tempo des Lieds', () => {
    zeige();
    expect(feld().value).toBe('120');
  });

  it('bleibt leer, wenn im Lied kein Tempo steht', () => {
    zeige({ liedTempo: null });
    expect(feld().value).toBe('');
  });

  it('+ und − ändern den Wert um genau 1', () => {
    zeige();
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(feld().value).toBe('121');
    fireEvent.click(knopf('Tempo verringern'));
    fireEvent.click(knopf('Tempo verringern'));
    expect(feld().value).toBe('119');
  });

  it('startet ohne jedes Tempo bei 120, statt am Rand des Bereichs', () => {
    zeige({ liedTempo: null });
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(feld().value).toBe('121');
  });

  it('kommt über die Grenzen nicht hinaus', () => {
    zeige({ liedTempo: MAX_BPM });
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(feld().value).toBe(String(MAX_BPM));
  });

  it('nimmt eine Eingabe im Bereich an', () => {
    zeige();
    fireEvent.change(feld(), { target: { value: '96' } });
    expect(speichernKnopf()).not.toBeNull();
  });

  it('meldet unfertige Eingaben NICHT nach oben – sonst spränge der Takt auf 1', () => {
    // Beim Tippen von „96" entsteht zwischendurch „9". Das ist keine Absicht, sondern ein Zustand
    // auf dem Weg dorthin; erst was im Bereich liegt, gilt.
    zeige();
    fireEvent.change(feld(), { target: { value: '9' } });
    expect(speichernKnopf()).toBeNull();
    fireEvent.change(feld(), { target: { value: '96' } });
    expect(speichernKnopf()).not.toBeNull();
  });

  it('räumt beim Verlassen auf, statt Unsinn stehen zu lassen', () => {
    zeige();
    fireEvent.focus(feld());
    fireEvent.change(feld(), { target: { value: '' } });
    fireEvent.blur(feld());
    expect(feld().value).toBe('120');
  });

  it('lässt sich unter das Minimum nicht eintippen', () => {
    zeige();
    fireEvent.change(feld(), { target: { value: String(MIN_BPM - 1) } });
    expect(speichernKnopf()).toBeNull();
  });

  it('braucht mehr als einen Tipp – aus einem folgt kein Abstand', () => {
    zeige();
    tippen(1, 500);
    expect(feld().value).toBe('120');
  });

  it('rechnet aus den Abständen das Tempo – 500 ms ergibt 120', () => {
    zeige({ liedTempo: 60 });
    tippen(MIN_TIPPS, 500);
    expect(feld().value).toBe('120');
  });

  it('„Zurücksetzen" führt zurück auf das Tempo des Lieds', () => {
    zeige();
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(feld().value).toBe('121');
    fireEvent.click(knopf('Zurücksetzen'));
    expect(feld().value).toBe('120');
  });
});

describe('TempoMenu – speichern gilt für alle', () => {
  it('ist ohne Abweichung nicht da', () => {
    zeige();
    expect(speichernKnopf()).toBeNull();
  });

  it('kommt, sobald der Wert abweicht', () => {
    zeige();
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(speichernKnopf()).not.toBeNull();
  });

  it('ohne Berechtigung gibt es ihn nicht – dafür den Grund und „Zurücksetzen“', () => {
    zeige({ darfSpeichern: false });
    fireEvent.click(knopf('Tempo erhöhen'));
    expect(speichernKnopf()).toBeNull();
    expect(screen.getByText(/fehlt dir die Berechtigung/)).toBeTruthy();
    fireEvent.click(knopf('Zurücksetzen'));
    expect(screen.queryByText(/fehlt dir die Berechtigung/)).toBeNull();
  });

  it('reicht den eingestellten Wert weiter und schließt danach', async () => {
    const props = zeige();
    fireEvent.click(knopf('Tempo erhöhen'));
    fireEvent.click(speichernKnopf()!);
    await waitFor(() => expect(props.onSpeichern).toHaveBeenCalledWith(121));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
  });

  it('BEHÄLT den Wert, wenn das Speichern fehlschlägt (#270)', async () => {
    // Ein vorübergehender Fehler darf keine Arbeit zerstören. Ein eingestelltes Tempo ist Arbeit:
    // Wer im Takt mitgetippt hat, soll nicht von vorn anfangen, weil ChurchTools kurz nicht wollte.
    const props = zeige({
      onSpeichern: vi.fn().mockRejectedValue(new Error('ChurchTools antwortet nicht')),
    });
    fireEvent.click(knopf('Tempo erhöhen'));
    fireEvent.click(speichernKnopf()!);

    await waitFor(() => expect(screen.getByText('ChurchTools antwortet nicht')).toBeTruthy());
    expect(props.onClose).not.toHaveBeenCalled();
    expect(feld().value).toBe('121');
    expect(speichernKnopf()).not.toBeNull();
  });
});

describe('TempoMenu – ein Startknopf', () => {
  it.each([
    [{}, 'Einzählen'],
    [{ danach: 'weiter' }, 'Einzählen & los'],
    [{ takte: 0 }, 'Los'],
  ] as const)('%o heißt „%s“, startet und schließt das Fenster', (soLaeuft, name) => {
    const p = zeige({ soLaeuft });
    fireEvent.click(knopf(name));
    expect(p.starten).toHaveBeenCalledTimes(1);
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it('im Lauf heißt er „Stoppen“ und lässt das Fenster offen', () => {
    const p = zeige({ laeuft: true });
    fireEvent.click(knopf('Stoppen'));
    expect(p.stoppen).toHaveBeenCalledTimes(1);
    expect(p.starten).not.toHaveBeenCalled();
    expect(p.onClose).not.toHaveBeenCalled();
  });

  it('ohne Tempo gesperrt – das Einstellen bleibt frei', () => {
    zeige({ liedTempo: null });
    expect(gesperrt(knopf('Einzählen'))).toBe(true);
    expect(screen.getByText('Kein Tempo eingestellt')).toBeTruthy();
    for (const b of [knopf('Tempo erhöhen'), knopf(/^Tippen/), feld()])
      expect(gesperrt(b)).toBe(false);
  });

  it.each([
    // 30 gespeichert im 4/4 in Halben = 15 gezählte je Minute; 6/8 mit 150 einzeln gezählt = 450.
    [{ liedTempo: 30, timeSig: '4/4', zaehlweise: 2 }, /^Zu langsam/],
    [{ liedTempo: 150, timeSig: '6/8', zaehlweise: 1 }, /^Zu schnell/],
  ])('%o: gesperrt, und der Grund steht da', (o, grund) => {
    zeige(o);
    expect(gesperrt(knopf('Einzählen'))).toBe(true);
    expect(screen.getByText(grund)).toBeTruthy();
  });

  it('6/8 mit 56 lässt sich starten (Gewagte Liebe)', () => {
    zeige({ liedTempo: 56, timeSig: '6/8' });
    expect(gesperrt(knopf('Einzählen'))).toBe(false);
    expect(screen.queryByText(/^Zu /)).toBeNull();
  });
});

describe('TempoMenu – Signale und Schalter', () => {
  const an = (name: string) => knopf(name).getAttribute('aria-pressed');

  it('die vier Signale lassen sich frei kombinieren, das letzte bleibt an', () => {
    zeige();
    expect(['Ton', 'Puls', 'Rand', 'Zahl'].map(an)).toEqual(['false', 'true', 'false', 'true']);
    fireEvent.click(knopf('Ton'));
    fireEvent.click(knopf('Puls'));
    fireEvent.click(knopf('Zahl'));
    fireEvent.click(knopf('Ton'));
    expect(['Ton', 'Puls', 'Rand', 'Zahl'].map(an)).toEqual(['true', 'false', 'false', 'false']);
  });

  it('„Beim Weiterblättern starten“ und „Nur für dieses Lied“', () => {
    const p = zeige();
    fireEvent.click(knopf('Beim Weiterblättern starten'));
    expect(p.setSoLaeuft).toHaveBeenLastCalledWith({ ...KLICK_LAUF_VORGABE, auto: true });
    expect(an('Beim Weiterblättern starten')).toBe('true');
    fireEvent.click(knopf('Nur für dieses Lied'));
    expect(p.setNurDiesesLied).toHaveBeenCalledWith(true);
  });
});

describe('TempoMenu – Unterseite „Einzählen“', () => {
  it('stellt Länge und „danach“ um; „‹“ führt zurück, die Zeile zeigt den Kurzwert', () => {
    zeige();
    oeffne('Einzählen');
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(knopf('2 Takte'));
    fireEvent.click(knopf('Takt läuft weiter'));
    expect(screen.getByText(/bis du stoppst/)).toBeTruthy();
    fireEvent.click(knopf('Zurück'));
    expect(screen.getByText('2 Takte, dann weiter')).toBeTruthy();
    expect(knopf('Einzählen & los')).toBeTruthy();
  });

  it('bei „Aus“ ist „danach“ gesperrt, die Wahl bleibt gemerkt', () => {
    zeige();
    oeffne('Einzählen');
    fireEvent.click(knopf('Aus'));
    expect(gesperrt(knopf('Stille'))).toBe(true);
    expect(knopf('Takt läuft weiter').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(knopf('1 Takt'));
    expect(gesperrt(knopf('Stille'))).toBe(false);
    expect(knopf('Stille').getAttribute('aria-pressed')).toBe('true');
  });

  it('„Aus“, und nur die Zahl war an: Der Puls geht mit an', () => {
    const p = zeige({ soLaeuft: { puls: false } });
    oeffne('Einzählen');
    fireEvent.click(knopf('Aus'));
    expect(p.setSoLaeuft).toHaveBeenLastCalledWith({
      ...KLICK_LAUF_VORGABE,
      takte: 0,
      puls: true,
    });
  });
});

describe('TempoMenu – Unterseite „Takt & Klang“', () => {
  it('ein Tipp auf einen Schlag wechselt nur dessen Betonung', () => {
    const p = zeige();
    oeffne('Takt & Klang');
    fireEvent.click(knopf('Schlag 2: normal'));
    expect(p.onBetonungen).toHaveBeenCalledWith([2, 0, 1, 1]);
  });

  it('beschriftet die Knöpfe mit dem, was man ZÄHLT, und meldet die Wahl', () => {
    const p = zeige({ timeSig: '6/8' });
    oeffne('Takt & Klang');
    for (const n of ['6', '3', '2']) expect(knopf(`${n} Schläge je Takt`)).toBeTruthy();
    fireEvent.click(knopf('3 Schläge je Takt'));
    expect(p.onZaehlweise).toHaveBeenCalledWith(2);
    fireEvent.click(knopf('Auto'));
    expect(p.onZaehlweise).toHaveBeenCalledWith(null);
  });

  it('sperrt, was in der Taktart nicht aufgeht', () => {
    zeige({ timeSig: '4/4' });
    oeffne('Takt & Klang');
    expect(gesperrt(knopf('2 Schläge je Takt'))).toBe(false);
    const dreier = knopf('in dieser Taktart nicht möglich');
    expect([gesperrt(dreier), dreier.textContent]).toEqual([true, '–']);
  });

  it('Unterteilung: „Schlag“ heißt „nichts gewählt“, Triolen gehen im 6/8 nicht', () => {
    const p = zeige({ timeSig: '6/8' });
    oeffne('Takt & Klang');
    expect(gesperrt(knopf('Triolen'))).toBe(true);
    fireEvent.click(knopf('Achtel'));
    expect(p.onUnterteilung).toHaveBeenCalledWith('achtel');
    fireEvent.click(knopf('Schlag'));
    expect(p.onUnterteilung).toHaveBeenLastCalledWith(null);
  });

  it('Lautstärke: ohne Ton gesperrt', () => {
    zeige();
    oeffne('Takt & Klang');
    expect(gesperrt(screen.getByRole('slider', { name: 'Lautstärke' }))).toBe(true);
    expect(screen.getByText('Ton aus')).toBeTruthy();
  });

  it('Lautstärke mit Ton', () => {
    const p = zeige({ soLaeuft: { ton: true } });
    oeffne('Takt & Klang');
    fireEvent.change(screen.getByRole('slider', { name: 'Lautstärke' }), {
      target: { value: '40' },
    });
    expect(p.setLautstaerke).toHaveBeenCalledWith(40);
    expect(screen.getByText('70 %')).toBeTruthy();
  });
});

describe('TempoMenu – Rad, Feld und Antippen', () => {
  it('das Drehrad ist auch mit den Pfeiltasten bedienbar', () => {
    zeige();
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo-Drehrad' }), { key: 'ArrowUp' });
    expect(feld().value).toBe('121');
  });

  it('eine zu große Zahl wird begrenzt und das gesagt', () => {
    zeige();
    fireEvent.focus(feld());
    expect(feld().value).toBe('');
    expect(feld().placeholder).toBe('120');
    fireEvent.change(feld(), { target: { value: '999' } });
    fireEvent.blur(feld());
    expect(feld().value).toBe(String(MAX_BPM));
    expect(screen.getByText(`Höchstens ${MAX_BPM} – auf ${MAX_BPM} gesetzt`)).toBeTruthy();
  });

  it('rechnet ein angetipptes Tempo auf den gespeicherten Schlag zurück', () => {
    // 1000 ms Abstand = 60 gezählte Schläge. Im 6/8 in Dreiergruppen (= gefühlter Schlag) gehört
    // 60 gespeichert, in Paaren 40, einzeln (Achtel) 20.
    zeige({ liedTempo: 60, timeSig: '6/8', zaehlweise: 3 });
    tippen(MIN_TIPPS, 1000);
    expect(feld().value).toBe('60');
  });

  it('rechnet auch in Paaren und im 4/4 in Halben zurück', () => {
    zeige({ liedTempo: 90, timeSig: '6/8', zaehlweise: 2 });
    tippen(MIN_TIPPS, 1000);
    expect(feld().value).toBe('40');
  });

  it('speichert bei Halben im 4/4 das Doppelte', () => {
    zeige({ liedTempo: 90, timeSig: '4/4', zaehlweise: 2 });
    tippen(MIN_TIPPS, 1000);
    expect(feld().value).toBe('120');
  });

  it('begrenzt auf die GESPEICHERTE Zahl, nicht auf die gezählte', () => {
    // 200 ms = 300 gezählte Schläge; im 4/4 in Halben wären das 600 gespeichert – über der
    // Obergrenze. Gedeckelt wird die Zahl, die nach ChurchTools geht.
    zeige({ liedTempo: 60, timeSig: '4/4', zaehlweise: 2 });
    tippen(MIN_TIPPS, 200);
    expect(feld().value).toBe(String(MAX_BPM));
  });

  it('lässt bei Einzelschlägen alles wie es war', () => {
    zeige({ liedTempo: 60, timeSig: '4/4', zaehlweise: 1 });
    tippen(MIN_TIPPS, 500);
    expect(feld().value).toBe('120');
  });
});
