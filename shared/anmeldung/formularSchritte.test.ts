import { describe, expect, it } from 'vitest';
import {
  BAUSTEINE,
  ERSTER_SCHRITT,
  ctAblage,
  nurText,
  einstellungenAlsText,
  einstellungenLesen,
  feldFehler,
  pruefeAntworten,
  pruefeFormular,
  standardFormular,
  type Antworten,
  type Feld,
  type Formular,
} from './formular';
import {
  bedingungFehler,
  bedingungenNachziehen,
  feldName,
  feldSichtbar,
  leeren,
  schrittVon,
  verschiebenSperre,
  weggefallenText,
  type Bedingung,
} from './bedingungen';
import { bausteinFeld, einordnen } from './baukasten';
import {
  gezeigteSeiten,
  mitSchritten,
  schrittImBaukasten,
  schrittName,
  seiteFehlt,
  seiteSichtbar,
  seiteVon,
  seiten,
} from './formularSchritte';
import { neueEinstellungen } from './vorlagen';
import { fragen } from './druckliste';

/** F2a – das Formular in Schritten (Entwurf f2-schritte-v1, Klick-Runden 7 und 8 am 16.11.2026). */

function frage(id: string, typ: Feld['typ'], extra: Partial<Feld> = {}): Feld {
  return {
    id,
    art: 'eigen',
    typ,
    frage: typ === 'schritt' ? `Schritt ${id}` : `Frage ${id}`,
    hilfe: '',
    zustand: 'freiwillig',
    antworten: [],
    ...extra,
  };
}
const wenn = (feld: string, op: Bedingung['regeln'][number]['op'], wert?: string): Bedingung => ({
  modus: 'eine',
  regeln: [{ feld, op, ...(wert === undefined ? {} : { wert }) }],
});
const feld = (f: Formular, id: string) => [...f.anmeldung, ...f.person].find((x) => x.id === id)!;
const ids = (xs: Feld[]) => xs.map((x) => x.id);

/**
 * Wie im Entwurf: Schritt 1 (Kontakt), „Wer kommt mit“ (Mitarbeit? + Personen), „Mitarbeit“ (nur wenn Ja, je Person
 * „Bereich“), „Abschluss“ (je Person „Allergien“). Preis und Datenschutz am Ende des Kontakt-Teils.
 */
function freizeit(): Formular {
  const s = standardFormular({ geburtsdatum: true });
  const [name, mail, tel, note, price, priv] = s.anmeldung;
  const [pname, birth, allergy] = s.person;
  return {
    anmeldung: [
      name,
      mail,
      tel,
      note,
      frage('s2', 'schritt', { frage: 'Wer kommt mit' }),
      frage('mit', 'janein', { zustand: 'pflicht' }),
      price,
      priv,
    ],
    person: [
      pname,
      birth,
      frage('s3', 'schritt', { frage: 'Mitarbeit', bed: wenn('mit', 'ist', 'Ja') }),
      frage('bereich', 'radio', { antworten: ['Küche', 'Technik'], zustand: 'pflicht' }),
      frage('s4', 'schritt', { frage: 'Abschluss' }),
      allergy,
    ],
  };
}
const kontakt = { name: { vor: 'Maria', nach: 'Beispiel' }, mail: 'maria@beispiel.test' };
const antworten = (
  anmeldung: Antworten['anmeldung'] = {},
  personen: Antworten['personen'] = [
    { pname: { vor: 'Maria', nach: 'Beispiel' }, birth: '1988-04-12' },
  ],
): Antworten => ({ anmeldung: { ...kontakt, ...anmeldung }, personen });

describe('seiten – welche Felder auf welcher Seite stehen', () => {
  it('ohne Schritte genau eine Seite – Preis und Datenschutz unter dem Kasten (`unten`, A2-3a)', () => {
    const f = standardFormular();
    expect(mitSchritten(f)).toBe(false);
    const s = seiten(f);
    expect(s).toHaveLength(1);
    expect(s[0].schritt).toBeNull();
    expect(ids(s[0].anmeldung)).toEqual(['name', 'mail', 'tel', 'note']);
    expect(ids(s[0].person)).toEqual(ids(f.person));
    expect(ids(s[0].unten)).toEqual(['price', 'priv']);
  });

  it('Schritte im Kontakt- und im Personen-Teil teilen die Felder auf; die Bausteine selbst stehen auf keiner Seite', () => {
    const f = freizeit();
    expect(mitSchritten(f)).toBe(true);
    expect(
      seiten(f).map((s) => [s.schritt?.id ?? null, ids(s.anmeldung), ids(s.person), ids(s.unten)]),
    ).toEqual([
      [null, ['name', 'mail', 'tel', 'note'], [], []],
      ['s2', ['mit'], ['pname', 'birth'], []],
      ['s3', [], ['bereich'], []],
      // A2-3a: Preis und Datenschutz an ihrer Stelle – unter dem Kasten, also auf der Seite nach den Personen.
      ['s4', [], ['allergy'], ['price', 'priv']],
    ]);
  });

  it('ein ausgeschalteter Schritt zählt nicht – seine Felder gehören zum Schritt davor', () => {
    const f = freizeit();
    feld(f, 's3').zustand = 'aus';
    expect(seiten(f).map((s) => s.schritt?.id ?? null)).toEqual([null, 's2', 's4']);
    expect(ids(seiten(f)[1].person)).toEqual(['pname', 'birth', 'bereich']);
    expect(schrittVon(f, feld(f, 'bereich'))?.id).toBe('s2');
  });

  it('schrittVon: der Baustein davor; je Person zuerst im Personen-Teil, sonst im Kontakt-Teil', () => {
    const f = freizeit();
    expect(schrittVon(f, feld(f, 'tel'))).toBeNull();
    expect(schrittVon(f, feld(f, 'mit'))?.id).toBe('s2');
    expect(schrittVon(f, feld(f, 'birth'))?.id).toBe('s2');
    expect(schrittVon(f, feld(f, 'bereich'))?.id).toBe('s3');
    expect(schrittVon(f, feld(f, 'allergy'))?.id).toBe('s4');
    // Preis, Datenschutz und die Schritte selbst gehören zu keinem Schritt.
    expect(schrittVon(f, feld(f, 'priv'))).toBeNull();
    expect(schrittVon(f, feld(f, 'price'))).toBeNull();
    expect(schrittVon(f, feld(f, 's3'))).toBeNull();
  });
});

describe('Schritt mit Bedingung – übersprungen', () => {
  it('ohne „Ja“ wird „Mitarbeit“ übersprungen: Seite weg, Felder nicht zu sehen, Pflicht entfällt', () => {
    const f = freizeit();
    const a = antworten({ mit: 'Nein' });
    expect(seiteSichtbar(f, seiten(f)[2], a)).toBe(false);
    expect(gezeigteSeiten(f, a).map((s) => s.schritt?.id ?? null)).toEqual([null, 's2', 's4']);
    expect(feldSichtbar(f, feld(f, 'bereich'), a, 0)).toBe(false);
    expect(pruefeAntworten({ wer: 'familie', formular: f }, a)).not.toContain('personen.0.bereich');
    // Mit „Ja“ ist sie da – und Pflicht.
    const ja = antworten({ mit: 'Ja' });
    expect(gezeigteSeiten(f, ja)).toHaveLength(4);
    expect(feldSichtbar(f, feld(f, 'bereich'), ja, 0)).toBe(true);
    expect(pruefeAntworten({ wer: 'familie', formular: f }, ja)).toContain('personen.0.bereich');
  });

  it('beim Absenden wird geleert, was in einem übersprungenen Schritt steht', () => {
    const f = freizeit();
    const a = antworten({ mit: 'Nein' }, [
      { pname: { vor: 'Maria', nach: 'Beispiel' }, bereich: 'Technik', allergy: 'Nüsse' },
    ]);
    const l = leeren(f, a);
    expect(l.personen[0].bereich).toBeUndefined();
    expect(l.personen[0].allergy).toBe('Nüsse');
  });

  it('Datenschutz bleibt Pflicht, auch wenn der letzte Schritt übersprungen wird', () => {
    const f = freizeit();
    // Der letzte Schritt im Kontakt-Teil („Wer kommt mit“) bekommt eine Bedingung, die nicht erfüllt ist.
    feld(f, 's2').bed = wenn('tel', 'ausgefuellt');
    const a = antworten();
    expect(feldSichtbar(f, feld(f, 'mit'), a)).toBe(false);
    expect(feldSichtbar(f, feld(f, 'priv'), a)).toBe(true);
    expect(pruefeAntworten({ wer: 'familie', formular: f }, a)).toContain('anmeldung.priv');
  });

  it('ein Schritt bei den Fragen je Person: gezeigt, wenn er für eine Person gilt; die Felder je Person', () => {
    const f = freizeit();
    feld(f, 's4').bed = wenn('birth', 'ausgefuellt');
    // Erst Jonas (ohne Geburtsdatum), dann Maria – es genügt, wenn er für irgendeine Person gilt, nicht nur die erste.
    const a = antworten({ mit: 'Nein' }, [
      { pname: { vor: 'Jonas', nach: 'Beispiel' } },
      { pname: { vor: 'Maria', nach: 'Beispiel' }, birth: '1988-04-12' },
    ]);
    expect(seiteSichtbar(f, seiten(f)[3], a)).toBe(true);
    expect(feldSichtbar(f, feld(f, 'allergy'), a, 0)).toBe(false);
    expect(feldSichtbar(f, feld(f, 'allergy'), a, 1)).toBe(true);
    // Keine Person erfüllt sie → die Seite fällt weg.
    const keiner = antworten({ mit: 'Nein' }, [{ pname: { vor: 'Jonas', nach: 'Beispiel' } }]);
    expect(seiteSichtbar(f, seiten(f)[3], keiner)).toBe(false);
  });

  /** „Abschluss“ (Schritt je Person, nur mit Geburtsdatum), dahinter unter dem Kasten die Pflichtfrage „Fahrt“. */
  function mitFrageDarunter(): Formular {
    const f = freizeit();
    feld(f, 's4').bed = wenn('birth', 'ausgefuellt');
    f.anmeldung.splice(
      f.anmeldung.findIndex((x) => x.id === 'price'),
      0,
      frage('fahrt', 'text', { zustand: 'pflicht', unterKasten: true }),
    );
    return f;
  }
  const jonas = { pname: { vor: 'Jonas', nach: 'Beispiel' } };
  const maria = { pname: { vor: 'Maria', nach: 'Beispiel' }, birth: '1988-04-12' };

  it('Pflichtfrage unter dem Kasten in einem Schritt je Person: zu sehen und verlangt, sobald die Seite erscheint', () => {
    const f = mitFrageDarunter();
    const e = { wer: 'familie' as const, formular: f };
    // Es genügt, dass der Schritt für irgendeine Person gilt – hier die zweite.
    const a = antworten({ mit: 'Nein' }, [jonas, maria]);
    const seite = seiten(f)[3];
    expect(ids(seite.unten)).toContain('fahrt');
    expect(seiteSichtbar(f, seite, a)).toBe(true);
    expect(feldSichtbar(f, feld(f, 'fahrt'), a)).toBe(true);
    expect(pruefeAntworten(e, a)).toContain('anmeldung.fahrt');
    expect(
      leeren(f, antworten({ mit: 'Nein', fahrt: 'Bus' }, [jonas, maria])).anmeldung.fahrt,
    ).toBe('Bus');
    // Gilt er für niemanden, fehlt die Seite – und mit ihr die Frage.
    const keiner = antworten({ mit: 'Nein', fahrt: 'Bus' }, [jonas]);
    expect(seiteSichtbar(f, seite, keiner)).toBe(false);
    expect(feldSichtbar(f, feld(f, 'fahrt'), keiner)).toBe(false);
    expect(pruefeAntworten(e, keiner)).not.toContain('anmeldung.fahrt');
    expect(leeren(f, keiner).anmeldung.fahrt).toBeUndefined();
  });

  it('eine Frage je Person, die an der Frage unter dem Kasten hängt, sieht dieselbe Antwort bei allen Personen', () => {
    const f = mitFrageDarunter();
    f.person.splice(1, 0, frage('sitz', 'text', { bed: wenn('fahrt', 'ist', 'Bus') }));
    const a = antworten({ mit: 'Nein', fahrt: 'Bus' }, [jonas, maria]);
    // Jonas hat kein Geburtsdatum – „Fahrt“ ist trotzdem gefragt (Maria), also gilt die Antwort auch für ihn.
    expect([0, 1].map((i) => feldSichtbar(f, feld(f, 'sitz'), a, i))).toEqual([true, true]);
  });

  it('ein Schritt, der an einer Frage aus ihm selbst hängt, bringt die Prüfung nicht zum Stehen', () => {
    const f = mitFrageDarunter();
    feld(f, 's4').bed = {
      modus: 'eine',
      regeln: [
        { feld: 'fahrt', op: 'ausgefuellt' },
        { feld: 'fahrt', op: 'ist', wert: 'Bus' },
      ],
    };
    // Zählt mit und bricht ab, statt den Testlauf aufzuhängen.
    let zugriffe = 0;
    const bed = feld(f, 's4').bed;
    Object.defineProperty(feld(f, 's4'), 'bed', {
      get() {
        if (++zugriffe > 1000) throw new Error('Die Prüfung dreht sich im Kreis.');
        return bed;
      },
    });
    // Acht Personen: Der Kreis darf auch nicht je Person neu beginnen.
    const a = antworten({ mit: 'Nein', fahrt: 'Bus' }, Array(8).fill(maria));
    expect(feldSichtbar(f, feld(f, 'fahrt'), a)).toBe(false);
    expect(seiteSichtbar(f, seiten(f)[3], a)).toBe(false);
  });

  it('die Bedingung eines Schritts darf nur auf Fragen davor schauen – sonst kaputt', () => {
    const f = freizeit();
    feld(f, 's2').bed = wenn('allergy', 'ausgefuellt');
    expect(bedingungFehler(f).join(' ')).toMatch(/muss davor stehen/);
  });

  it('eine Frage in einem übersprungenen Schritt taugt nicht als Bedingung (gilt als nicht beantwortet)', () => {
    const f = freizeit();
    feld(f, 'allergy').bed = wenn('bereich', 'ist', 'Technik');
    const a = antworten({ mit: 'Nein' }, [
      { pname: { vor: 'Maria', nach: 'B' }, bereich: 'Technik' },
    ]);
    expect(feldSichtbar(f, feld(f, 'allergy'), a, 0)).toBe(false);
  });
});

describe('gezeigteSeiten – dieselben Seiten wie übergeben', () => {
  it('mit `alle` kommen genau diese Objekte zurück (sonst findet `includes` die offene Seite nicht)', () => {
    const f = freizeit();
    const a = antworten({ mit: 'Ja' });
    const alle = seiten(f);
    const gezeigt = gezeigteSeiten(f, a, alle);
    expect(gezeigt).toHaveLength(4);
    for (const x of gezeigt) expect(alle).toContain(x);
  });
});

describe('seiteFehlt – Pflicht je Seite', () => {
  it('nur die Felder dieser Seite; der Datenschutz auf seiner (hier der letzten)', () => {
    const f = freizeit();
    const leer: Antworten = { anmeldung: {}, personen: [{}] };
    const s = seiten(f);
    expect(seiteFehlt({ wer: 'familie', formular: f }, leer, s[0], s)).toEqual([
      'anmeldung.name.vor',
      'anmeldung.name.nach',
      'anmeldung.mail',
    ]);
    expect(seiteFehlt({ wer: 'familie', formular: f }, leer, s[1], s)).toEqual([
      'anmeldung.mit',
      'personen.0.pname.vor',
      'personen.0.pname.nach',
      'personen.0.birth',
    ]);
    expect(seiteFehlt({ wer: 'familie', formular: f }, leer, s[3], s)).toEqual(['anmeldung.priv']);
  });

  it('„nur für die erste Person“ (A2-3b): fehlt bei Person 1, nicht bei Person 2 – bei „Kinder“ bei beiden', () => {
    const roh = freizeit();
    const f: Formular = {
      ...roh,
      person: roh.person.map((x) => (x.id === 'birth' ? { ...x, nurErste: true as const } : x)),
    };
    const leer: Antworten = { anmeldung: {}, personen: [{}, {}] };
    const s = seiten(f);
    const geburt = (wer: 'familie' | 'kinder') =>
      seiteFehlt({ wer, formular: f }, leer, s[1], s).filter((p) => p.endsWith('.birth'));
    expect(geburt('familie')).toEqual(['personen.0.birth']);
    expect(geburt('kinder')).toEqual(['personen.0.birth', 'personen.1.birth']);
  });

  it('keine Person angelegt: fehlt auf der Seite mit Fragen je Person', () => {
    const f = freizeit();
    const a: Antworten = { anmeldung: { ...kontakt, mit: 'Nein' }, personen: [] };
    const s = seiten(f);
    expect(seiteFehlt({ wer: 'familie', formular: f }, a, s[0], s)).toEqual([]);
    expect(seiteFehlt({ wer: 'familie', formular: f }, a, s[1], s)).toEqual(['personen']);
  });

  it('alle Seiten zusammen fehlen genau das, was beim Absenden fehlt', () => {
    const f = freizeit();
    for (const a of [
      { anmeldung: { mit: 'Ja' }, personen: [{}, {}] },
      { anmeldung: { mit: 'Nein' }, personen: [{}] },
    ] satisfies Antworten[]) {
      const alle = seiten(f);
      const jeSeite = gezeigteSeiten(f, a, alle).flatMap((s) =>
        seiteFehlt({ wer: 'familie', formular: f }, a, s, alle),
      );
      expect([...jeSeite].sort()).toEqual(
        [...pruefeAntworten({ wer: 'familie', formular: f }, a)].sort(),
      );
    }
  });
});

describe('Preis und Datenschutz auf einer übersprungenen Seite (A2-3a)', () => {
  /** Der Datenschutz steht hinter einem Schritt mit Bedingung – oben vor den Personen oder unten ganz am Schluss. */
  function mitDatenschutzIn(wo: 'oben' | 'unten'): Formular {
    const f = freizeit();
    const priv = { ...feld(f, 'priv'), unterKasten: wo === 'unten' ? (true as const) : undefined };
    if (!priv.unterKasten) delete priv.unterKasten;
    const price = { ...feld(f, 'price'), unterKasten: true as const };
    const sb = frage('sb', 'schritt', {
      frage: 'Nur mit Telefon',
      bed: wenn('tel', 'ausgefuellt'),
    });
    const ohne = f.anmeldung.filter((x) => x.typ !== 'privacy' && x.typ !== 'price');
    const i = ohne.findIndex((x) => x.id === 's2');
    return {
      ...f,
      anmeldung:
        wo === 'oben'
          ? [...ohne.slice(0, i), sb, priv, ...ohne.slice(i), price]
          : [...ohne, price, { ...sb, unterKasten: true as const }, priv],
    };
  }

  it('oben: rückt auf die nächste gezeigte Seite – und wird dort verlangt', () => {
    const f = mitDatenschutzIn('oben');
    const a = antworten({ mit: 'Ja' });
    const alle = seiten(f);
    const gezeigt = gezeigteSeiten(f, a, alle);
    expect(gezeigt.map((s) => s.schritt?.id ?? null)).toEqual([null, 's2', 's3', 's4']);
    expect(seiteVon(alle, gezeigt, feld(f, 'priv'))?.schritt?.id).toBe('s2');
    expect(seiteFehlt({ wer: 'familie', formular: f }, a, gezeigt[1], alle)).toContain(
      'anmeldung.priv',
    );
    // Ist die Seite zu sehen, bleibt er auf ihr.
    const mitTel = antworten({ mit: 'Ja', tel: '0151' });
    const g2 = gezeigteSeiten(f, mitTel, alle);
    expect(seiteVon(alle, g2, feld(f, 'priv'))?.schritt?.id).toBe('sb');
    // Eine gewöhnliche Frage rückt nicht nach: Sie bleibt auf ihrer (übersprungenen) Seite.
    expect(seiteVon(alle, gezeigt, feld(f, 'mit'))?.schritt?.id).toBe('s2');
  });

  it('unten am Schluss: rückt auf die letzte gezeigte Seite', () => {
    const f = mitDatenschutzIn('unten');
    const a = antworten({ mit: 'Nein' });
    const alle = seiten(f);
    const gezeigt = gezeigteSeiten(f, a, alle);
    // Seine Seite ist die von „sb“ (unter dem Kasten, nach dem Preis) – sie wird übersprungen.
    expect(alle.find((x) => x.unten.includes(feld(f, 'priv')))?.schritt?.id).toBe('sb');
    expect(gezeigt.at(-1)?.schritt?.id).toBe('s4');
    expect(seiteVon(alle, gezeigt, feld(f, 'priv'))).toBe(gezeigt.at(-1));
    expect(seiteFehlt({ wer: 'familie', formular: f }, a, gezeigt.at(-1)!, alle)).toContain(
      'anmeldung.priv',
    );
  });

  it('kein Schritt blendet ihn aus: beim Absenden wird er verlangt und nicht geleert', () => {
    for (const wo of ['oben', 'unten'] as const) {
      const f = mitDatenschutzIn(wo);
      const a = antworten({ mit: 'Nein' });
      expect(schrittVon(f, feld(f, 'priv')), wo).toBeNull();
      expect(feldSichtbar(f, feld(f, 'priv'), a), wo).toBe(true);
      expect(pruefeAntworten({ wer: 'familie', formular: f }, a), wo).toContain('anmeldung.priv');
      expect(
        leeren(f, { ...a, anmeldung: { ...a.anmeldung, priv: true } }).anmeldung.priv,
        wo,
      ).toBe(true);
    }
  });
});

describe('Ein Schritt ist ein Text-Baustein', () => {
  it('keine Spalte in ChurchTools, keine Spalte in Druckliste und Tabelle', () => {
    const e = neueEinstellungen('freizeit');
    e.formular = freizeit();
    expect(ctAblage(feld(e.formular, 's2'))).toEqual({ ort: 'keins' });
    expect(nurText('schritt')).toBe(true);
    const spalten = ids(fragen(e));
    expect(spalten).toContain('mit');
    expect(spalten.some((x) => x.startsWith('s') && /^s\d$/.test(x))).toBe(false);
  });
});

describe('Name und Speichern', () => {
  it('Schritt 1 heißt „Deine Angaben“, bis ein Name eingetragen ist; die übrigen heißen wie ihr Baustein', () => {
    const f = freizeit();
    const [eins, zwei] = seiten(f);
    expect(schrittName({}, eins)).toBe(ERSTER_SCHRITT);
    expect(schrittName({ ersterSchritt: '  ' }, eins)).toBe(ERSTER_SCHRITT);
    expect(schrittName({ ersterSchritt: 'Kontakt' }, eins)).toBe('Kontakt');
    expect(schrittName({ ersterSchritt: 'Kontakt' }, zwei)).toBe('Wer kommt mit');
  });

  it('ohne Namen wird ein Schritt nicht gespeichert', () => {
    const f = freizeit();
    feld(f, 's4').frage = ' ';
    expect(feldFehler(feld(f, 's4'))).toBe('Bitte einen Namen für den Schritt eintragen.');
    expect(pruefeFormular(f)).toContain('Bitte einen Namen für den Schritt eintragen.');
  });

  it('Schritte und der Name von Schritt 1 überstehen das Speichern in der Beschreibung', () => {
    const e = neueEinstellungen('freizeit');
    e.formular = freizeit();
    e.ersterSchritt = 'Kontakt';
    const zurueck = einstellungenLesen(einstellungenAlsText(e))!;
    expect(zurueck.ersterSchritt).toBe('Kontakt');
    expect(seiten(zurueck.formular).map((s) => s.schritt?.frage ?? null)).toEqual([
      null,
      'Wer kommt mit',
      'Mitarbeit',
      'Abschluss',
    ]);
    expect(feld(zurueck.formular, 's3').bed).toEqual(wenn('mit', 'ist', 'Ja'));
  });
});

// ── F2c: Schritte im Baukasten ──
describe('Schritte im Baukasten (F2c)', () => {
  it('„Neuer Schritt“ steht in der Leiste bei der Gestaltung – mit vorbelegtem Namen, der die Pflicht erfüllt', () => {
    expect(BAUSTEINE.find((b) => b.typ === 'schritt')).toEqual({
      typ: 'schritt',
      name: 'Neuer Schritt',
      gruppe: 'gestaltung',
    });
    const neu = bausteinFeld('schritt', 'f9');
    expect(neu).toMatchObject({ typ: 'schritt', frage: 'Neuer Schritt', art: 'eigen' });
    expect(feldFehler(neu)).toBeNull();
  });

  it('Nummer wie im Formular (Schritt 1 = fester Balken), bedingte zählen mit; ausgeschaltete und Felder sind keine Schritte', () => {
    const f = freizeit();
    expect(schrittImBaukasten(f, feld(f, 's2'))?.nr).toBe(2);
    expect(schrittImBaukasten(f, feld(f, 's3'))?.nr).toBe(3);
    expect(schrittImBaukasten(f, feld(f, 's4'))?.nr).toBe(4);
    expect(schrittImBaukasten(f, feld(f, 'bereich'))).toBeNull();
    const aus = {
      ...f,
      person: f.person.map((x) => (x.id === 's3' ? { ...x, zustand: 'aus' as const } : x)),
    };
    expect(schrittImBaukasten(aus, feld(aus, 's3'))).toBeNull();
    expect(schrittImBaukasten(aus, feld(aus, 's4'))?.nr).toBe(3);
  });

  it('leer: nur, wenn auf seiner Seite nichts steht – Fragen je Person nach einem Kontakt-Schritt zählen zu ihm', () => {
    const f = freizeit();
    // s2 hat „mit“ und davor stehende Fragen je Person (pname, birth).
    expect(schrittImBaukasten(f, feld(f, 's2'))?.leer).toBe(false);
    const nurPersonen = { ...f, anmeldung: f.anmeldung.filter((x) => x.id !== 'mit') };
    expect(schrittImBaukasten(nurPersonen, feld(nurPersonen, 's2'))?.leer).toBe(false);
    // Zwei Schritte direkt hintereinander: Der erste hat keine Seite mit Fragen.
    const amSchluss = {
      ...f,
      person: [
        ...f.person,
        frage('s5', 'schritt', { frage: 'Anreise' }),
        frage('s6', 'schritt', { frage: 'Ende' }),
      ],
    };
    expect(schrittImBaukasten(amSchluss, feld(amSchluss, 's5'))?.leer).toBe(true);
    expect(schrittImBaukasten(amSchluss, feld(amSchluss, 's4'))?.leer).toBe(false);
    // A2-3a: Auf der letzten stehen Preis und Datenschutz – sie zählen mit (sie werden dort gezeigt).
    expect(schrittImBaukasten(amSchluss, feld(amSchluss, 's6'))?.leer).toBe(false);
  });

  it('eine kaputte Bedingung am Schritt: die Meldung nennt ihn Schritt „…“', () => {
    const f = freizeit();
    const kaputt = { ...f, anmeldung: f.anmeldung.filter((x) => x.id !== 'mit') };
    expect(bedingungFehler(kaputt)).toEqual([
      'Schritt „Mitarbeit“: Die Frage, auf die die Bedingung schaut, gibt es nicht mehr.',
    ]);
  });

  it('feldName: ein Schritt heißt Schritt „Name“, eine Frage nur „Kurzname“', () => {
    const f = freizeit();
    expect(feldName(feld(f, 's3'))).toBe('Schritt „Mitarbeit“');
    expect(feldName(feld(f, 'mit'))).toBe('„Frage mit“');
  });

  it('Meldungen nennen den Schritt: Sperre beim Verschieben und weggefallene Bedingung', () => {
    const f = freizeit();
    // „mit“ hinter den Schritt „Mitarbeit“ (in den Personen-Teil) – dort wäre sie keine gültige Quelle mehr.
    const verschoben = einordnen(f, 'mit', 'person', 'bereich');
    expect(verschiebenSperre(f, verschoben)).toBe(
      '„Frage mit“ muss vor Schritt „Mitarbeit“ bleiben – dort ist sie Bedingung.',
    );
    const ohneQuelle = bedingungenNachziehen({
      ...f,
      anmeldung: f.anmeldung.filter((x) => x.id !== 'mit'),
    });
    expect(weggefallenText(ohneQuelle.weggefallen)).toBe(
      'Die Bedingung bei Schritt „Mitarbeit“ fällt mit weg.',
    );
  });
});
