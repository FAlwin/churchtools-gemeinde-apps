import { describe, expect, it } from 'vitest';
import type { Feld, Formular } from './formular';
import { bausteinFeld, EMPFOHLEN, einordnen, standardStelle } from './baukasten';
import { bedingungFehler } from './bedingungen';
import { mitSchritten } from './formularSchritte';
import { mitKastenMarken, reihe } from './reihe';
import { neueEinstellungen, VORLAGEN } from './vorlagen';
import {
  folge,
  istGemischt,
  mischVerschieben,
  mitFolge,
  neuVorQuelle,
  ohneRang,
  stehtDavor,
} from './mischen';

/** G2 – gebaut aus den Erzeugern (Vorlagen, Bausteine), nicht aus handgeschriebenen Formularen. */

const ids = (l: Feld[]) => l.map((f) => f.id);
/** Was jemand sieht, der selbst ausfüllt: ohne ausgeschaltete Felder und ohne das zweite Namensfeld. */
const zuSehen = (fo: Formular) =>
  ids(folge(fo).filter((f) => f.zustand !== 'aus' && !(f.typ === 'name' && fo.person.includes(f))));
const block = (fo: Formular) => {
  const r = reihe(fo);
  return ids([...r.oben, ...r.person, ...r.unten]);
};

/** Alle empfohlenen Bausteine, eingeschaltet – das längste Formular mit fester Bedeutung. */
function voll(): Formular {
  let f = neueEinstellungen('leer').formular;
  for (const b of EMPFOHLEN)
    f = einordnen(f, b.feld.id, b.bereich, standardStelle(f, b.bereich, b.feld.id), b.feld);
  for (const x of [...f.anmeldung, ...f.person]) if (x.zustand === 'aus') x.zustand = 'freiwillig';
  return f;
}
function ohnePreis(): Formular {
  const f = voll();
  return { ...f, anmeldung: f.anmeldung.filter((x) => x.typ !== 'price') };
}
const FORMULARE: [string, Formular][] = [
  ...VORLAGEN.map((v): [string, Formular] => [v.id, neueEinstellungen(v.id).formular]),
  ['alle Bausteine', voll()],
  ['alle Bausteine ohne Preis', ohnePreis()],
];

/** Zufall mit festem Anfang – ein Fehlschlag lässt sich wiederholen. */
function zufall(saat: number) {
  let s = saat;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
function gemischt<T>(l: readonly T[], z: () => number): T[] {
  const aus = [...l];
  for (let i = aus.length - 1; i > 0; i--) {
    const j = Math.floor(z() * (i + 1));
    [aus[i], aus[j]] = [aus[j], aus[i]];
  }
  return aus;
}

describe('ohne Mischung bleibt alles, wie es war', () => {
  it.each(FORMULARE)('%s: dieselbe Reihenfolge, nichts gespeichert, zeichengleich', (_, fo) => {
    expect(ids(folge(fo))).toEqual(block(fo));
    expect(istGemischt(fo)).toBe(false);
    expect(ohneRang(fo)).toBe(fo);
    expect(JSON.stringify(mitFolge(fo, ids(folge(fo))))).toBe(JSON.stringify(fo));
  });
});

describe('mitFolge – der einzige Schreiber', () => {
  it.each(FORMULARE)('%s: 200 zufällige Mischungen kommen genau so zurück', (_, fo) => {
    const z = zufall(4711);
    let echte = 0;
    for (let n = 0; n < 200; n++) {
      const soll = gemischt(ids(folge(fo)), z);
      const neu = mitFolge(fo, soll);
      const sichtbar = new Set(zuSehen(fo));
      expect(zuSehen(neu)).toEqual(soll.filter((id) => sichtbar.has(id)));
      // Je Person / je Anmeldung ändert sich nie, kein Feld geht verloren.
      expect(ids(neu.anmeldung).sort()).toEqual(ids(fo.anmeldung).sort());
      expect(ids(neu.person).sort()).toEqual(ids(fo.person).sort());
      // Die Zusage: ohne `rang` eine gültige Blockform, der Preis unter den Personen.
      const alt = ohneRang(neu);
      expect(JSON.stringify(alt)).not.toContain('rang');
      const marken = mitKastenMarken(alt).anmeldung.map((f) => !!f.unterKasten);
      expect(marken).toEqual([...marken].sort((a, b) => Number(a) - Number(b)));
      if (fo.anmeldung.some((f) => f.typ === 'price'))
        expect(reihe(alt).unten.some((f) => f.typ === 'price')).toBe(true);
      // Das Namensfeld der Person steht vor allen anderen Personenfragen.
      expect(neu.person[0].typ).toBe('name');
      if (istGemischt(neu)) echte++;
    }
    if (fo.person.filter((f) => f.zustand !== 'aus').length > 1) expect(echte).toBeGreaterThan(50);
  });

  it('zurück in die Blockform: kein `rang` mehr, zeichengleich wie vorher', () => {
    const fo = voll();
    const hin = mischVerschieben(fo, 'birth', 'mail');
    expect(istGemischt(hin)).toBe(true);
    const zurueck = mitFolge(hin, ids(folge(fo)));
    expect(JSON.stringify(zurueck)).toBe(JSON.stringify(fo));
  });

  it('ein älteres Formular liest eine gemischte Reihenfolge als Block: gleiche Folge je Teil, Preis darunter', () => {
    const fo = voll();
    const neu = mitFolge(fo, ['birth', 'price', 'mail', 'allergy', 'name', ...ids(folge(fo))]);
    const alt = ohneRang(neu);
    expect(ids(alt.person).slice(0, 3)).toEqual(['pname', 'birth', 'allergy']);
    expect(ids(reihe(alt).unten).slice(0, 3)).toEqual(['price', 'mail', 'name']);
  });

  it('ausgeschaltete Personenfragen und das Namensfeld machen noch keine Mischung', () => {
    const fo = voll();
    for (const f of fo.person) if (f.typ !== 'name') f.zustand = 'aus';
    const z = zufall(7);
    for (let n = 0; n < 50; n++)
      expect(istGemischt(mitFolge(fo, gemischt(ids(folge(fo)), z)))).toBe(false);
  });

  it('Anmeldungsfragen hinter allen Personenfragen sind noch keine Mischung – sie stehen dann unter dem Kasten', () => {
    const fo = voll();
    const neu = mischVerschieben(fo, 'note', 'price');
    const hinten = mitFolge(neu, [
      ...ids(folge(neu)).filter((id) => !['note', 'price', 'priv'].includes(id)),
      ...['note', 'price', 'priv'],
    ]);
    expect(istGemischt(hinten)).toBe(false);
    expect(ids(reihe(hinten).unten)).toEqual(['note', 'price', 'priv']);
  });

  it('gemischt steht das Namensfeld direkt vor der ersten anderen Personenfrage', () => {
    const neu = mischVerschieben(voll(), 'birth', 'mail');
    expect(ids(folge(neu)).slice(0, 4)).toEqual(['name', 'pname', 'birth', 'mail']);
  });
});

describe('folge – ein Feld ohne Stelle', () => {
  it('steht hinter seinem Vorgänger aus der eigenen Liste, am Anfang der Liste ganz vorn', () => {
    const neu = mitFolge(voll(), ['name', 'birth', 'mail', 'allergy']);
    const dazu = (bereich: 'anmeldung' | 'person', nach: string | null): string[] => {
      const liste = [...neu[bereich]];
      liste.splice(liste.findIndex((f) => f.id === nach) + 1, 0, bausteinFeld('text', 'x'));
      return ids(folge({ ...neu, [bereich]: liste }));
    };
    const nachbar = (l: string[]) => l[l.indexOf('x') - 1];
    expect(nachbar(dazu('person', 'birth'))).toBe('birth');
    expect(nachbar(dazu('anmeldung', 'mail'))).toBe('mail');
    expect(dazu('anmeldung', null)[0]).toBe('x');
  });
});

describe('mischVerschieben', () => {
  it('vor ein Feld, ans Ende (auch, wenn es das Ziel nicht mehr gibt) – ohne Bewegung dieselbe Angabe zurück', () => {
    const fo = voll();
    const f = mischVerschieben(fo, 'birth', 'mail');
    expect(zuSehen(f).slice(0, 3)).toEqual(['name', 'birth', 'mail']);
    expect(zuSehen(mischVerschieben(f, 'birth', null)).at(-1)).toBe('birth');
    expect(mischVerschieben(fo, 'birth', 'birth')).toBe(fo);
    expect(mischVerschieben(fo, 'gibtsnicht', 'mail')).toBe(fo);
    expect(zuSehen(mischVerschieben(f, 'birth', 'gibtsnicht')).at(-1)).toBe('birth');
  });
});

describe('Quelle steht davor – über beide Listen hinweg', () => {
  const mitBed = () => {
    const fo = voll();
    // Gemischt: Telefon vor Allergien, Allergien hängen am Telefon (Personenfrage an Anmeldungsfrage – immer erlaubt).
    const neu = mitFolge(fo, ['name', 'birth', 'mail', 'tel', 'allergy']);
    neu.person.find((f) => f.id === 'allergy')!.bed = {
      modus: 'eine',
      regeln: [{ feld: 'tel', op: 'ausgefuellt' }],
    };
    return neu;
  };

  it('nennt nur, was die Änderung neu verursacht – die bisherige Prüfung sieht es nicht', () => {
    const fo = mitBed();
    expect(stehtDavor(fo, 'tel', 'allergy')).toBe(true);
    expect(neuVorQuelle(fo, fo)).toBeNull();
    const neu = mischVerschieben(fo, 'allergy', 'mail');
    expect(bedingungFehler(neu)).toEqual([]);
    const p = neuVorQuelle(fo, neu);
    expect([p?.ziel.id, p?.quelle.id]).toEqual(['allergy', 'tel']);
    expect(stehtDavor(neu, 'tel', 'allergy')).toBe(false);
    // Schon vorher so: Eine andere Verschiebung bleibt erlaubt.
    expect(neuVorQuelle(neu, mischVerschieben(neu, 'note', null))).toBeNull();
  });

  it('auch bei einer Bedingung an einer einzelnen Antwort', () => {
    const fo = mitBed();
    const allergy = fo.person.find((f) => f.id === 'allergy')!;
    allergy.antwortBed = { Ja: { ...allergy.bed!, art: 'weg' } };
    delete allergy.bed;
    expect(neuVorQuelle(fo, mischVerschieben(fo, 'allergy', 'mail'))?.quelle.id).toBe('tel');
  });

  it('eine unbekannte Quelle zählt nicht – sie meldet schon `bedingungFehler`', () => {
    const fo = mitBed();
    fo.person.find((f) => f.id === 'allergy')!.bed!.regeln[0].feld = 'weg';
    expect(neuVorQuelle(voll(), fo)).toBeNull();
    expect(stehtDavor(fo, 'weg', 'allergy')).toBe(false);
    expect(mitSchritten(fo)).toBe(false);
  });
});
