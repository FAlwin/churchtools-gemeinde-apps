import type { SetlistSong } from '@shared/types/index';
import { useState } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ChordChart } from '../pages/ChordChart';
import { setAblaufImLiedblatt, setLiveMitschalten } from '../utils/devicePrefs';
import { demoAblauf, liveDemo } from './liveDemo';
import { ZurueckVorschlag } from '../components/ZurueckVorschlag';

/**
 * NUR Entwicklung (?demo=chart): mountet ChordChart mit mehreren Testliedern (ohne CT-Login),
 * um den durchgehenden 2-up-Seitenstrom (Querformat) und die PDF-Liedansicht zu prüfen.
 */

function song(
  id: number,
  title: string,
  key: string,
  chordpro: string,
  /** Verschieden je Lied – sonst sähe man beim Weiterblättern nicht, dass der Klick das neue Tempo nimmt. */
  bpm = 72,
): SetlistSong {
  return {
    id,
    arrangementId: id,
    // Zwei Arrangements, damit die Vorführung zeigt, was im Alltag der interessante Fall ist:
    // Bei genau einem erscheint die Angabe absichtlich nicht.
    arrangementName: 'Akustik',
    arrangementCount: 2,
    title,
    author: 'Demo',
    originalKey: key,
    targetKey: key,
    bpm,
    timeSig: '4/4',
    ccli: null,
    chordpro,
    versions: [],
    documents: [],
  };
}

const SONGS: SetlistSong[] = [
  {
    ...song(
      999001,
      'Großer Gott wir loben dich',
      'G',
      `{title: Großer Gott wir loben dich}
{comment: Vers 1}
[G]Großer Gott, wir [D]loben dich,
[Em]Herr, wir [C]preisen deine [G]Stärke.
{comment: Refrain}
[C]Halleluja, [G]singt dem Herrn,
[D]preist ihn, alle [Em]Welt.`,
    ),
    // „Anhören“: ausgedachte Adressen – hier führt nichts zu einem echten Dienst.
    links: [
      { dienst: 'spotify', name: 'Spotify', url: 'https://example.org/spotify' },
      { dienst: 'youtube', name: 'Mitschnitt vom Chor', url: 'https://example.org/youtube' },
      { dienst: 'link', name: 'Klavierbegleitung zum Üben', url: 'https://example.org/klavier' },
    ],
  },
  song(
    999002,
    'Welch ein Freund ist unser Jesus',
    'G',
    `{title: Welch ein Freund ist unser Jesus}
{comment: Vers 1}
[G]Welch ein Freund ist unser Jesus, [C]o wie hoch ist er erhöht.
[G]Er hat uns mit Gott versöhnet [C]und vertritt uns im Gebet.
{comment: Vers 2}
[G]Wenn des Feindes Macht uns drohet [C]und manch Sturm rings um uns weht,
[G]brauchen wir uns nicht zu fürchten, [C]stehn wir gläubig im Gebet.`,
    96,
  ),
  song(
    999003,
    'Treu',
    'E',
    `{title: Treu}
{comment: Vers}
[E]Du bleibst an meiner Seite [F#m7]du schämst dich nicht für mich
[A]Du weißt ich bin untreu [B]und dennoch gehst du nicht
{comment: Chorus}
[E]Du bist treu Herr [A]an jedem neuen Tag
[E]Du bist treu Herr [F#m7]auch wenn ich ver - sag [B]`,
    120,
  ),
];

/**
 * `?demo=chart&lied=lang`: ein Lied über zwei A4-Seiten – sechs Teile à neun Zeilen, der letzte springt auf
 * Seite 2. Auf der Rolle liegt die Lücke am Ende von Seite 1 dann über dem sechsten Teil (#615, Lasso). In
 * Vers 3 steht nach der vierten Zeile ein Weiterschalt-Punkt `----` (#609, Pedal).
 */
const LANG: SetlistSong[] = [
  song(
    999009,
    'Langes Lied',
    'C',
    Array.from(
      { length: 6 },
      (_, n) =>
        `{comment: Vers ${n + 1}}\n${Array.from({ length: 9 }, (_z, z) =>
          n === 2 && z === 4 ? '----\n[C]Zeile mit [G]Text' : '[C]Zeile mit [G]Text',
        ).join('\n')}`,
    ).join('\n'),
  ),
];

/**
 * `?demo=chart&lied=ablauf`: zwei Lieder mit eigenem Ablauf (`{flow: …}`, #1216), das erste mit einer Version – zum Prüfen von
 * „Eigener Ablauf“ (Wie im Text / Mit Ablaufhinweis / Wie gesungen, Vorgabe und Wahl je Lied) und „Lied-Menü › Ablauf
 * (Mehr ›) › Ablauf ändern …“.
 */
const ABLAUF: SetlistSong[] = [
  {
    ...song(
      999010,
      'Treu (mit Ablauf)',
      'E',
      `{title: Treu}
{flow: Vers, Chorus, Vers, Chorus, Chorus}
{comment: Vers}
[E]Du bleibst an meiner Seite [F#m7]du schämst dich nicht für mich
[A]Du weißt ich bin untreu [B]und dennoch gehst du nicht
{comment: Chorus}
[E]Du bist treu Herr [A]an jedem neuen Tag
[E]Du bist treu Herr [F#m7]auch wenn ich ver - sag [B]`,
    ),
    versions: [
      {
        key: 'kurz',
        name: 'Kurz',
        writtenKey: null,
        text: `{title: Treu}
{flow: Chorus, Vers, Chorus}
{comment: Vers}
[E]Du bleibst an meiner Seite [F#m7]du schämst dich nicht für mich
{comment: Chorus}
[E]Du bist treu Herr [A]an jedem neuen Tag`,
      },
    ],
  },
  // Zweites Lied mit eigenem Ablauf: zeigt, dass die Wahl im Lied-Menü nur für EIN Lied gilt (18.12.2026).
  song(
    999011,
    'Zweites Lied (mit Ablauf)',
    'G',
    `{title: Zweites Lied}
{flow: Chorus, Vers, Chorus}
{comment: Vers}
[G]Eine Zeile im Vers [C]zum Ausprobieren
{comment: Chorus}
[G]Der Refrain kommt [D]zuerst und zuletzt`,
  ),
];

/**
 * `?demo=chart&lied=zwischenspiel`: Ablauf mit eigenen Einträgen – vorn, mitten (zwei hintereinander) und am Ende. Für
 * „Eigene Einträge auch im Blatt“ (nur bei „Wie gesungen“). Text ausgedacht.
 */
const ZWISCHENSPIEL: SetlistSong[] = [
  song(
    999013,
    'Probelied mit Zwischenspiel',
    'G',
    `{title: Probelied}
{flow: Vorspiel, Vers 1, Chorus, Zwischenspiel, Vers 2, Chorus, Gebet, Zwischenspiel, Bridge, Chorus, Stille}
{comment: Vers 1}
[G]Eine Zeile im ersten Vers [C]zum Ausprobieren
[G]noch eine Zeile [D]gleich dahinter
{comment: Chorus}
[C]Der Refrain kommt [G]immer wieder
[D]und er bleibt im [G]Ohr
{comment: Vers 2}
[G]Der zweite Vers ist [C]etwas anders
[G]aber auch nur [D]ausgedacht
{comment: Bridge}
[Em]Eine Brücke [C]führt hinüber
[G]bis zum letzten [D]Refrain`,
  ),
];

/**
 * `?demo=chart&lied=ccli`: Blätter mit CCLI-Lizenzhinweis `{footer: …}` – eins mit Liednummer (wie aus SongSelect),
 * eins ohne Akkorde und ohne Nummer. Der Hinweis steht klein unter der Liednummer, auf Blatt und PDF. Text ausgedacht.
 */
const CCLI: SetlistSong[] = [
  {
    ...song(
      999011,
      'Beispiellied (SongSelect)',
      'G',
      `{title: Beispiellied}
{ccli_license: 7654321}
{footer: For use solely with the SongSelect® Terms of Use. All rights reserved. www.ccli.com}
{comment: Vers 1}
[G]Erste Zeile des [D]Beispiels,
[Em]zweite Zeile [C]folgt sogleich.
{comment: Chorus}
[C]Ein Refrain zum [G]Ausprobieren,
[D]nichts davon ist [G]echt.`,
    ),
    ccli: '1234567',
  },
  song(
    999012,
    'Nur Liedtext (ohne Nummer)',
    'C',
    `{title: Nur Liedtext}
{footer: For use solely with the SongSelect Terms of Use. All rights reserved. www.ccli.com Beispielhinweis.}
{comment: Verse 1}
Erste Zeile eins, ein wenig länger
Erste Zeile zwei, damit man etwas sieht
Erste Zeile drei
Erste Zeile vier, die letzte im Vers
{comment: Chorus 1}
Refrain eins, so wie man ihn singt
Refrain zwei
Refrain drei, noch eine Zeile
{comment: Verse 2}
Zweite Zeile eins
Zweite Zeile zwei, ebenfalls ausgedacht
Zweite Zeile drei
Zweite Zeile vier`,
  ),
];

/**
 * `?demo=chart&lied=noten`: die ersten beiden Lieder haben ein hochgeladenes Notenblatt (PDF) – die Datei liefert der
 * Test (`page.route`), gewählt wird sie über `worship_view_<Lied>`.
 */
const NOTEN: SetlistSong[] = SONGS.map((s) =>
  s.id < 999003 ? { ...s, documents: [{ fileId: 77, name: 'Noten.pdf', type: 'pdf' }] } : s,
);

/** Die Lieder hinter `?demo=chart&lied=…` – ohne oder mit unbekanntem Wert die üblichen. */
const LIEDER: Record<string, SetlistSong[] | undefined> = {
  lang: LANG,
  ablauf: ABLAUF,
  zwischenspiel: ZWISCHENSPIEL,
  ccli: CCLI,
  noten: NOTEN,
};

/** `?live=…`: „Live mitschalten“ gegen einen nachgebauten Termin (`liveDemo.ts`) – hier wird nichts in ChurchTools geschaltet. */
const LIVE = new URLSearchParams(window.location.search).get('live');
if (LIVE) setLiveMitschalten(true);

/** `?ablauf=1`: „Ablauf im Liedblatt“ mit denselben Punkten wie der Live-Termin – auch zusammen mit `?live=1`. */
const ABLAUF_AM_BLATT = new URLSearchParams(window.location.search).get('ablauf') === '1';
if (ABLAUF_AM_BLATT) setAblaufImLiedblatt(true);

export function DemoChart() {
  const params = new URLSearchParams(window.location.search);
  const lied = params.get('lied');
  // `?team=1`: „Notizen von …“ zeigen – die Daten der anderen Person liefert der Test (`page.route`, OSN N7d-2).
  const team = params.get('team') === '1';
  // „Zurück“ (Knopf oder Doppeltipp, 21.12.2026) führt auf eine Ersatz-Seite – dort erscheint auch der Vorschlag.
  const [zu, setZu] = useState(false);
  if (zu) {
    return (
      <div style={{ padding: 24 }}>
        <p>Demo – hier wäre der Ablauf.</p>
        <TextKnopf onClick={() => setZu(false)}>Lied wieder öffnen</TextKnopf>
        <ZurueckVorschlag />
      </div>
    );
  }
  return (
    <ChordChart
      songs={(lied && LIEDER[lied]) || SONGS}
      startIndex={0}
      kopf={{ titel: 'Demo – Liedblatt', zurueckZiel: 'Ablauf' }}
      onBack={() => setZu(true)}
      canEditSong
      canUseGlobalNotes={team}
      live={LIVE ? liveDemo(LIVE) : undefined}
      ablauf={ABLAUF_AM_BLATT ? demoAblauf() : undefined}
    />
  );
}
