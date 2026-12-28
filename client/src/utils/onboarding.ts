import type { CoachStep } from '../components/Coachmarks';
import { lokalSchreiben } from './lokalSpeicher';

/**
 * Merker + Schrittdefinitionen der geführten Einführung (#Onboarding). Der „gesehen"-Zustand liegt
 * in localStorage (pro Gerät); „Einführung ansehen“ im Reiter „Einstellungen“ setzt ihn zurück.
 */
const PREFIX = 'worship:onboard-';
//
// ═══ Wann die Version erhöht werden MUSS ═══════════════════════════════════════════════════════
// Nur wenn die bisherige Fassung **ausgeliefert** war: Wer die Tour einmal weggeklickt hat, sieht
// einen nachgezogenen Text sonst nie wieder. War sie nie draußen, kennt sie niemand – dann genügt
// das Nachziehen. **Diese Frage wird gemessen, nicht geschätzt** (siehe chart-v4 unten, wo die
// Schätzung falsch war): `git show <letzter-Tag>:client/src/utils/onboarding.ts | grep <version>`.
//
// termine-v3: Der Schritt „Die Bereiche" nennt jetzt das Anlegen neuer Lieder (#322) – der +-Knopf
// im Liederheft ist neu und sieht nach nichts aus. Version erhöht, damit Bestandsnutzer den
// geänderten Schritt sehen.
// (termine-v2 hatte den Schritt „geändert"-Hinweis (#143) ergänzt.)
// #378 (14.08.2026): Der Schritt nannte kurz den Quellen-Umschalter „Bibliothek | Liedtexte |
// SongSelect" – der ist am 03.09.2026 wieder weg (Rückmeldung Alwin). Der Text beschreibt jetzt, was
// das Liederheft tut: ein Suchfeld, darunter das Angebot „Auch in den Liedtexten suchen". **Ohne
// Versionssprung, belegt:** `termine-v3` steckt in v2.22.0 (Prod) mit einem Text, der genau dieses
// Verhalten beschreibt („durchsuchst du alle Lieder"); der Umschalter-Text war nie draußen. Für
// Bestandsnutzer hat sich am Liederheft nichts geändert – ein erneutes Zeigen wäre Lärm.
// termine-v4 (05.11.2026): neuer Schritt „Filter“ – Kalender ausblenden und „auch ohne Ablauf“ direkt in der
// Terminliste (vorher Mehr → Verwaltung, nur Admin; der Reiter „Mehr“ heißt seit 20.11.2026 „Einstellungen“). Neue Bedienung → Versionssprung, damit alle ihn einmal sehen.
// Scheibe B8a (20.11.2026, „Ruhige Bedienung“): Filter und Kommende/Vergangene in einer Werkzeugzeile, Vollbild neben den
// Reitern, „+ Ablauf anlegen“ als gestricheltes Feld, „Neues Lied“ am Handy als grüner Kreis – Texte der Schritte „Filter“
// und „Die Bereiche“ nachgezogen. Version BEWUSST NICHT erhöht (wie am 28.10.2026): nichts davon ist eine neue Funktion, nur
// ein neuer Platz; die Entscheidung über einen Sprung liegt beim Release.
export const TOUR_TERMINE = 'termine-v4';
// chart-v4: Der Tempo-Knopf oeffnet jetzt ein MENUE (#145 Folge) statt nur den Puls zu schalten –
// und er ist neuerdings auch bei Liedern OHNE gepflegtes Tempo da, weil man genau dort eins
// antippen will. Beides sieht man dem Knopf nicht an, also gehoert es in die Einfuehrung.
// Die spaeteren Textaenderungen (Metronom-Menue, „Lied-Optionen" mit der Dateiverwaltung #321,
// „Notizen von anderen" mit dem Umschalter) wurden NACHGEZOGEN, ohne die Version zu erhoehen –
// begruendet damit, chart-v4 sei „nie in Produktion" gewesen.
// ACHTUNG, diese Begruendung war falsch (gemessen am 13.08.2026 im ausgelieferten Bundle): chart-v4
// steckt seit v2.18.0 im Code, und produktiv laeuft v2.20.0. Die Fassung IST also draussen.
// chart-v5 (13.08.2026): Der Schritt „Lied-Optionen" nennt jetzt auch die **Stammdaten** (#322,
// Schritt 11) – Name, Kategorie, Autor, CCLI-Nummer und Copyright aendert man in der App. Hier wurde
// die Version deshalb wirklich erhoeht: Wer die Tour unter v2.20.0 weggeklickt hat, saehe einen
// nachgezogenen Text sonst nie.
// chart-v3: Der Tipp in die Mitte blendet jetzt die Leisten aus (#319) – die Geste findet man
// sonst nicht von selbst. Version erhöht, damit Bestandsnutzer den geänderten Schritt sehen.
// (chart-v2 hatte den Schritt „Team-Anmerkungen" (#124) ergänzt.)
// chart-v6 (20.09.2026, #398): Der Schritt „Lied-Optionen" sagt jetzt, dass der Editor in der
// eingestellten Tonart arbeitet – vorher musste man das erraten (und Alwin hat zurückgerechnet).
// chart-v7 (02.10.2026): Aussehen, Tempo, Anmerken und „Notizen von …" sind keine eigenen Knöpfe
// mehr, sondern stecken hinter EINEM runden Werkzeuge-Knopf (Alwin: „Ein Knopf für alles"). Die vier
// Schritte zeigten auf Knöpfe, die es nicht mehr gibt – jetzt ein Schritt, der alle vier nennt.
// chart-v8 (03.10.2026, #421): Im Querformat steht über jedem der beiden Lieder eine eigene
// Titel-Kapsel mit EINZELNEN Werkzeug-Knöpfen (kein gemeinsamer Werkzeuge-Knopf – dessen Schritt
// entfällt dort von selbst, weil sein Ziel fehlt); ein Tipp darauf wählt das Lied. Der Tipp aufs
// Blatt wählt nichts mehr aus.
// chart-v9 (05.10.2026): Auch im Hochformat stehen die Werkzeuge einzeln oben, solange der Titel
// genug Platz behält – erst im schmalen Fenster (iPhone, kleines Stage-Manager-Fenster) wandern sie
// hinter den einen Knopf. Neuer Schritt am Ziel `chart-werkzeuge-einzeln`; v2.26.1 (produktiv) trägt v8.
// Scheibe B1+B2 (28.10.2026): Kopfkarte mit Ablauf-Leiste und beschrifteten Knöpfen – „Lied-Optionen" zeigt auf die
// Leiste, „Werkzeuge" auf die Knopfreihe (`chart-werkzeuge`), der Schritt am Werkzeuge-Knopf entfällt. Version
// BEWUSST NICHT erhöht (Alwin, 28.10.2026): Nur neue Nutzer sehen die Einführung.
// chart-v10 (18.12.2026, OS5): Lied-Menü B3 – Kacheln Tonart · Kapo · Arrangement, Ablauf als Kürzel, „Bearbeiten ›“;
// Abschnitte unter „Tonart“. Die Einführung erscheint einmal neu (Alwin, 18.12.2026).
// Werkzeugleiste (28.12.2026): „Notizen von …“ hinter „Anmerken“, Zoom mit Prozent vorn – nur der Text nachgezogen,
// Version NICHT erhöht (das entscheidet Alwin).
// Klick-Fenster (24.12.2026, Entwurf 4): Der Schritt „Werkzeuge“ nennt es. Version BEWUSST NICHT erhöht (Alwin,
// 24.12.2026): Nur neue Nutzer sehen den Text.
export const TOUR_CHART = 'chart-v10';

/**
 * „Teil für Teil“ (OS2, 18.12.2026): „Scrollen“ geht jetzt Teil für Teil, mit Trennbalken, Markierung und Sprungleiste.
 * Eigener Merker statt `chart-v10`: Nur wer auf diesem Gerät scrollt, bekommt die zwei Schritte beim nächsten Öffnen –
 * wer blättert, hat nichts Neues und soll nicht die ganze Einführung noch einmal sehen. Läuft die ganze Einführung im
 * Scroll-Modus (neue Nutzer), gilt dieser Merker mit als gesehen.
 */
export const TOUR_TEIL_FUER_TEIL = 'teil-fuer-teil-v1';

/**
 * Einmaliger Hinweis, wenn die Leisten zum ersten Mal ausgeblendet werden (#319).
 *
 * Ohne ihn kann man feststecken: Mit ausgeblendeten Leisten ist auch der Zurück-Knopf weg, und
 * dass ein weiterer Tipp in die Mitte sie zurückholt, sieht man dem Blatt nicht an. Nutzt bewusst
 * dieselbe Merker-Mechanik wie die Touren, statt eine zweite daneben zu bauen.
 */
export const HINT_VOLLBILD = 'hinweis-vollbild';

/**
 * Einmaliger Hinweis auf den Vollbild-Knopf der Erweiterung (v2.32.0, Release-Routine Schritt 2 –
 * Alwins Wahl „einmaliger Hinweis" statt eines neuen Tour-Schritts: Der hätte die Termine-Einführung
 * allen erneut gezeigt, auch in der Server-App, wo es den Knopf nicht gibt).
 */
export const HINT_VOLLBILD_KNOPF = 'hinweis-vollbild-knopf';

/**
 * Einmaliger Hinweis am Kettenglied-Knopf (OSN N3b, Entwurf v3 – Alwin, 21.12.2026): „Übrigens: Diese Notiz kann auch
 * automatisch bei jedem Chorus stehen.“ Erscheint, wenn der Knopf zum ersten Mal zu sehen ist (eine Notiz in einem
 * Teil, der mehrmals vorkommt) – kein Tour-Schritt, denn den bräuchte nur, wer gerade so eine Notiz setzt.
 */
export const HINT_JEDE_WIEDERHOLUNG = 'hinweis-jede-wiederholung';

/**
 * Einmaliger Hinweis am „⋯“ der Lasso-Auswahl (LM1, 23.12.2026): duplizieren und löschen. Erscheint bei der ersten
 * Auswahl – ein Schritt in `CHART_STEPS` fände sein Ziel nicht (den Knopf gibt es nur, solange etwas ausgewählt ist) und
 * würde stillschweigend übersprungen. Der eigene Merker erreicht auch alle, die `chart-v10` schon kennen; die Version der
 * Tour bleibt darum.
 */
export const HINT_LASSO_MENUE = 'hinweis-lasso-menue';
// setlist-v2 (08.10.2026, v2.29.0): Teilen fragt jetzt nach den Anmerkungen und nimmt auch die PDFs aus
// ChurchTools mit – der Schritt „Als PDF teilen" sagt es, und Bestandsnutzer sollen ihn einmal sehen.
// v2.30.0 (08.10.2026): Text um Vorschau und Herunterladen ergänzt – bewusst OHNE neue Version: v2 ging
// erst am Vorabend raus, die Tour noch einmal zu zeigen wäre lästiger als der fehlende Halbsatz.
// setlist-v3 (20.11.2026, auf Alwins Wunsch): Die Ablauf-Ansicht wurde in „Ruhige Bedienung“ B8 umgebaut (Kopfkarte, ⋯-Menü,
// Reiterleiste) – die Einführung zum Ablauf startet einmal neu. v2 ist der Wert des Releases v2.40.1.
export const TOUR_SETLIST = 'setlist-v3';
// setlist-edit-v2: „Hinzufügen" kann jetzt auch ein Lied ANLEGEN (#322) – bisher konnte man nur
// vorhandene wählen. Version erhöht, damit Bestandsnutzer den geänderten Schritt sehen.
// #378 (14.08.2026): Der Schritt sprach von „bei SongSelect gesucht oder selbst eingetippt" – das
// war die **Wegwahl**, die es nicht mehr gibt. Kurz nannte er den Umschalter (nie ausgeliefert).
// setlist-edit-v3 (03.09.2026): Jetzt nennt er das eine Suchfeld mit den Angeboten darunter – und
// hier ist der Sprung nötig, **gemessen**: `git show v2.22.0:client/src/utils/onboarding.ts` enthält
// `setlist-edit-v2` mit dem Wegwahl-Text, und v2.22.0 läuft produktiv. Wer die Tour dort weggeklickt
// hat, sähe den geänderten Einfüge-Dialog sonst nie erklärt. (Die Begründung „nie ausgeliefert" ist
// genau die, die bei chart-v4 schon einmal falsch war – siehe oben.)
// setlist-edit-v4 (18.09.2026, #391): „Lied verknüpfen" kann jetzt auch ein Lied ANLEGEN („Neues Lied"
// und SongSelect wie beim Hinzufügen) – der Schritt „Punkt bearbeiten" sagt das.
// setlist-edit-v5 (05.10.2026, #423): Der Dialog hat „Vor Gottesdienstbeginn" statt „Uhrzeit
// ausblenden" – der Schritt nennt den Soundcheck als Beispiel. v2.26.1 (produktiv) trägt v4. Im selben
// Release: „Hinzufügen" ist das schwebende Plus und öffnet den Bearbeiten-Dialog als „Neuer Eintrag".
// v6 (09.10.2026): neuer Schritt „Abschließen“ – der Schloss-Knopf schließt den Ablauf in ChurchTools ab.
// v7 (17.11.2026, E10-V5): neuer Schritt „Als Vorlage …“ – den Link sehen nur, die im Kalender des Termins Ablaufvorlagen
// bearbeiten dürfen; für alle anderen überspringt `Coachmarks` den Schritt (kein Ziel). Version erhöht, damit auch
// Bestandsnutzer ihn zu sehen bekommen.
// v8 (20.11.2026, auf Alwins Wunsch): wie `TOUR_SETLIST` – das Bearbeiten des Ablaufs wurde in B8 umgebaut, die Einführung
// dazu startet einmal neu. v7 ist der Wert des Releases v2.40.1.
// v9 (21.11.2026): neuer Schritt „Infos je Gruppe“ – am Rechner/iPad bleiben die gewählten Spalten beim Bearbeiten stehen,
// eine Zelle anklicken trägt die Info ein (Entwurf `ablauf-infos-bearbeiten.html`, Variante B). Ohne gewählte Spalten
// (oder am Handy) gibt es kein Ziel – `Coachmarks` überspringt den Schritt. Version erhöht, damit Bestandsnutzer ihn sehen.
export const TOUR_SETLIST_EDIT = 'setlist-edit-v9';
/** Gruppe 5 – Verfügbarkeit (#177), beim ersten Öffnen des Bereichs. */
// v3 (05.09.2026, abends): Statuskopf, Streifen zieht mit, Eintragen über EIN Fenster,
// eigene Einträge per Tipp auf die Zeile änderbar – jeder Schritt zeigt jetzt etwas anderes.
// v4 (19.09.2026): Neubau nach acht Entwurfsrunden – Monatsleiste statt Wochenstreifen, Abhakfeld je
// Termin mit „Speichern"-Leiste, Plus für Zeiträume, Seite „Einträge" mit „Früher". Alle drei
// Schritte zeigen andere Elemente als v3.
// v5 (20.09.2026, #400): neuer Schritt „Nur bestimmte Termine" für den Termin-Filter – er wird
// übersprungen, wenn es höchstens eine Termin-Art gibt (dann gibt es die Knöpfe nicht).
// 28.10.2026: Zeitraum- und Filter-Knopf wie im Dienstplaner statt Monats- und Filter-Kapseln – Ziele und Texte
// neu, Version BEWUSST NICHT erhöht (wie beim Liedblatt, Alwin 28.10.2026): nur neue Nutzer sehen die Einführung.
export const TOUR_VERFUEGBARKEIT = 'verfuegbarkeit-v5';

/**
 * Gruppe 6 – das **Stammdaten-Blatt eines Liedes** (#396), beim ersten Öffnen.
 *
 * Neu, weil dort seit #396 mehr steht als Name und Autor: die Arrangements mit allen Angaben, die
 * ChurchTools führt. Ohne einen Hinweis findet das niemand, der das Blatt bisher nur zum Umbenennen
 * geöffnet hat – und „zum Standard machen" steckt noch eine Ebene tiefer.
 */
export const TOUR_LIED_STAMMDATEN = 'lied-stammdaten-v1';

export function isTourDone(key: string): boolean {
  try {
    return localStorage.getItem(PREFIX + key) === '1';
  } catch {
    return true; // kein Speicher → Tour lieber nicht aufdrängen
  }
}

export function markTourDone(key: string): void {
  lokalSchreiben(PREFIX + key, '1'); // voll → dann eben erneut zeigen
}

/** Alle Touren zurücksetzen → erscheinen wieder („Einführung nochmal ansehen"). */
export function resetTours(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) localStorage.removeItem(k);
    }
  } catch {
    /* ignorieren */
  }
}

/** Gruppe 1 – Termine. Zielt auf `[data-tour="…"]`-Elemente; fehlende werden übersprungen. */
export const TERMINE_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="termine-liste"]',
    title: 'Eure Gottesdienste',
    body: 'Hier findest du die kommenden Gottesdienste mit ihrem Ablauf. Tippe einen an, um ihn zu öffnen.',
  },
  {
    selector: '[data-tour="termine-filter"]',
    title: 'Filter',
    body: 'Hier blendest du Kalender aus, die du nicht brauchst. Wo du Abläufe anlegen darfst, holt „auch ohne Ablauf“ auch Termine ohne Ablauf in die Liste – sie tragen das gestrichelte Feld „+ Ablauf anlegen“, damit legst du den Ablauf direkt hier an. Die Auswahl merkt sich dieses Gerät.',
  },
  {
    selector: '[data-tour="songbook"]',
    title: 'Liedblätter öffnen',
    body: 'Tippe auf das Notensymbol, um direkt alle Lieder als Akkord-Blätter zu öffnen. Die kleine Zahl zeigt, wie viele es sind.',
  },
  {
    selector: '[data-tour="setlist-geaendert"]',
    title: 'Was sich geändert hat',
    body: 'Der blaue Punkt erscheint, wenn sich der Ablauf geändert hat, seit du den Termin zuletzt geöffnet hast – wie bei ungelesenen Nachrichten. Er verschwindet, sobald du wieder reingeschaut hast.',
  },
  {
    selector: '[data-tour="offline"]',
    title: 'Auch ohne Netz da',
    body: 'Der nächste Gottesdienst wird automatisch für den Offline-Gebrauch vorbereitet. Die Wolke zeigt, dass er auch ohne Internet verfügbar ist.',
  },
  {
    selector: '[data-tour="tabbar"]',
    title: 'Die Bereiche',
    body: 'Unter „Lieder" durchsuchst du alle Lieder; findet der Titel nichts, kannst du darunter auch in den Liedtexten suchen. Über „Neues Lied" – am Rechner der grüne Knopf oben rechts, am Handy das grüne Plus unten – legst du eines an, wenn du in ChurchTools Lieder bearbeiten darfst. Unter „Einstellungen“ stellst du die App ein und kannst diese Einführung erneut starten. Die Ablaufvorlagen findest du hier bei den Terminen im Menü „Mehr“ (drei Punkte).',
  },
];

/** Gruppe 2 – Chart-Ansicht (beim ersten Öffnen eines Liedes). */
export const CHART_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="chart-blaettern"]',
    title: 'Blättern & Zoomen',
    body: 'Wische seitwärts – oder tippe unten auf „Weiter" und „Zurück" –, um zwischen den Seiten zu blättern. Mit zwei Fingern zoomst du rein und wieder heraus. Ein Tipp in die Mitte blendet die Leisten aus – dann hat das Blatt die ganze Fläche.',
  },
  {
    selector: '[data-tour="chart-lied"]',
    title: 'Lieder im Ablauf',
    body: 'Hier oben stehen alle Lieder des Ablaufs – wische seitwärts, um zu sehen, was kommt. Ein Tipp auf ein Lied springt hin; im Querformat wählst du so auch das zweite sichtbare Lied aus. Ein Tipp auf das gewählte (blau unterstrichen) öffnet sein Fenster: oben Tonart, Kapo und Arrangement, darunter der Ablauf als Kürzel (beim Scrollen springt ein Tipp zum Teil), die Anzeige – Akkorde, nur Text oder eine Datei – und unter „Bearbeiten" das Notenblatt, eigene Versionen, die Dateien sowie Lied und Arrangements (Name, Tonart, Autor). Einzelne Teile transponierst du unter „Tonart" › „Abschnitte transponieren". Unter „Kapo" stellst du den Bund ein und, ob der Akkord ohne Kapo daneben steht. Wer die Lied-Statistik sehen darf, sieht dort oben, wann das Lied zuletzt gesungen wurde. Bearbeitest du eine Version, arbeitet der Editor in der Tonart, die hier eingestellt ist – gespeichert wird, was du siehst.',
  },
  {
    selector: '[data-tour="chart-werkzeuge"]',
    title: 'Werkzeuge',
    body: 'Die Knöpfe wirken auf das gewählte Lied: „Aussehen" für Schriftgröße, Spalten, ein dunkles Blatt (weiß auf Schwarz, etwa für die Bühne) und „Größen und Farben …“ je Textart, „Tempo" (das Metronom, oft mit der Tempo-Zahl darunter oder daneben) mit Drehrad und Klick – ein Knopf zählt ein; du wählst, ob du ihn hörst oder siehst, ob der Takt danach weiterläuft und ob beim Weiterblättern das nächste Lied von selbst einzählt (in ChurchTools gespeichert wird ein anderes Tempo nur über den Knopf ganz unten), „Anmerken" zum Zeichnen und Schreiben auf der Seite (mit dem Lasso eingekreist lässt sich etwas verschieben, vergrößern, duplizieren oder löschen) und – wenn freigeschaltet – die geteilten Anmerkungen deines Teams: der kleine Pfeil neben „Anmerken" (beim Zeichnen der Personen-Knopf unten in der Leiste) öffnet „Notizen von …". Nach dem Zoomen steht ganz vorn „Zoom zurücksetzen" mit der Größe in Prozent. Läuft der Klick, ist „Tempo" blau umrandet; beim Zeichnen heißt der Knopf „Anmerken beenden".',
  },
];

/**
 * Der erste Schritt im Scroll-Modus (#551): Seitwärts wischen und Zoomen gibt es dort nicht – die
 * Einführung darf nichts erklären, was gar nicht geht.
 */
export const CHART_SCHRITT_SCROLLEN: CoachStep = {
  selector: '[data-tour="chart-blaettern"]',
  title: 'Teil für Teil',
  body: 'Die Lieder stehen untereinander, über jedem Teil ein Balken. Ein Pedal oder die Pfeiltasten holen den nächsten Teil nach oben; passt ein Teil nicht aufs Bild, geht es an einer ganzen Zeile weiter. Der blaue Strich links zeigt, wo ihr seid. Wischen geht weiterhin. Ein Tipp aufs Blatt blendet die Leisten aus – dann hat das Blatt die ganze Fläche. Zum Blättern zurück: unter „Einstellungen › Blättern und Tippen“ bei „Liedansicht“.',
};

/** Die Sprungleiste am Rand (OS2) – fehlt sie (ausgeblendet, nur Dokumente), überspringt `Coachmarks` den Schritt. */
export const CHART_SCHRITT_SPRUNGLEISTE: CoachStep = {
  selector: '[data-tour="sprungleiste"]',
  title: 'Sprungleiste',
  body: 'Am rechten Rand stehen die Teile des Lieds als Kürzel – ein Tipp springt hin, der Pfeil nach oben zum Liedanfang. Ausblenden, das Aufleuchten abschalten oder sofort statt gleitend weiterschalten: im Liedblatt unter „Aussehen“.',
};

/** Die Einführung der Chart-Ansicht passend zur Liedansicht dieses Geräts. */
export function chartSchritte(scrollen: boolean): CoachStep[] {
  return scrollen
    ? [CHART_SCHRITT_SCROLLEN, CHART_SCHRITT_SPRUNGLEISTE, ...CHART_STEPS.slice(1)]
    : CHART_STEPS;
}

/** Nur das Neue von „Teil für Teil“ – für alle, die die Einführung schon kennen und auf diesem Gerät scrollen (OS2). */
export const TEIL_FUER_TEIL_SCHRITTE: CoachStep[] = [
  CHART_SCHRITT_SCROLLEN,
  CHART_SCHRITT_SPRUNGLEISTE,
];

/**
 * „Live mitschalten“ (LK2): läuft einmal, wenn „Live“ am Liedblatt zum ersten Mal eingeschaltet wird – nicht als Schritt der
 * großen Einführung: Die meisten sehen den Knopf nie. Fehlt ein Ziel (Menü am Handy, Knopf beim Scrollen), fällt der Schritt weg.
 */
export const TOUR_LIVE = 'live-v1';
export function liveSchritte(scrollen: boolean): CoachStep[] {
  const knopf: CoachStep = {
    selector: '[data-tour="live-knopf"]',
    title: 'Live mitschalten',
    body: 'Roter Punkt heißt: Von diesem Gerät aus geht die Live-Ansicht mit. Ein Tipp schaltet es wieder aus. Beim nächsten Termin ist es erst einmal aus.',
  };
  return scrollen
    ? [
        knopf,
        {
          // Vor dem Start und bei „Gebet“ gibt es den roten Knopf noch nicht – dann zeigt die Blase auf „Live“ daneben.
          selector: '[data-tour="live-weiter"], [data-tour="live-knopf"]',
          title: 'Live weiter',
          body: 'Scrollen schaltet nie. Ist das Lied zu Ende, tippst du hier – der Knopf nennt schon, was als Nächstes kommt. Vertippt? 8 Sekunden lang geht „Rückgängig“.',
        },
      ]
    : [
        knopf,
        {
          selector: '[data-tour="chart-blaettern"]',
          title: 'Weiterblättern schaltet',
          body: 'Blätterst du vom laufenden Lied weiter, geht Live genau einen Punkt weiter. Kommt erst ein Gebet, steht oben ein Band – tippe dort auf „Lied beginnt“. Verblättert? Gleich zurückblättern, Live geht mit zurück.',
        },
        {
          selector: '[data-tour="live-ablauf"]',
          title: 'Der ganze Ablauf',
          body: 'Hier siehst du alle Punkte, auch Gebet und Predigt. Ein Tipp auf ein Lied öffnet nur das Blatt.',
        },
      ];
}

/** Gruppe 3 – Ablauf-Ansicht (beim ersten Öffnen eines Gottesdienstes). */
export const SETLIST_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="setlist-song"]',
    title: 'Lieder öffnen',
    body: 'Tippe die Lied-Karte im Ablauf an, um die Akkord-Blätter zu öffnen. Tippst du auf den Punkt daneben, siehst du alle Infos dazu – mit „Davor“ und „Danach“ blätterst du durch den Ablauf.',
  },
  {
    selector: '[data-tour="setlist-share"]',
    title: 'Teilen und Spalten',
    body: 'Im Menü „Mehr“ (drei Punkte): „Als PDF teilen“ schickt alle Lieder dieses Gottesdienstes auf einmal als PDF – z. B. per Mail oder zum Drucken. Vorher siehst du die Seiten, wählst, ob deine Anmerkungen mit hinein sollen, und kannst das PDF auch einfach herunterladen. „Spalten wählen“ zeigt die Infos der Dienstgruppen als Spalten.',
  },
  {
    selector: '[data-tour="setlist-edit"]',
    title: 'Ablauf bearbeiten',
    body: 'Reihenfolge ändern, Punkte hinzufügen oder anpassen. Tippe hier, um in den Bearbeiten-Modus zu wechseln.',
  },
];

/** Gruppe 4 – Ablauf-Bearbeiten (beim ersten Wechsel in den Bearbeiten-Modus). */
export const SETLIST_EDIT_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="edit-drag"]',
    title: 'Sortieren',
    body: 'Ziehe einen Punkt an diesem Griff, um die Reihenfolge zu ändern.',
  },
  {
    selector: '[data-tour="edit-item"]',
    title: 'Punkt bearbeiten',
    body: 'Tippe einen Eintrag an, um Titel, Dauer, Zuständige zu ändern oder ein Lied zu verknüpfen – auch eines, das ihr dort gerade erst anlegt. Läuft etwas vor dem Gottesdienst, etwa der Soundcheck, schalte „Vor Gottesdienstbeginn“ ein.',
  },
  {
    selector: '[data-tour="edit-info"]',
    title: 'Infos je Gruppe',
    body: 'Die gewählten Spalten (Technik, Musik …) bleiben beim Bearbeiten stehen. Klicke eine Zelle an, um die Info dieser Gruppe einzutragen – gespeichert wird, sobald du die Zelle verlässt; Esc verwirft.',
  },
  {
    selector: '[data-tour="edit-add"]',
    title: 'Hinzufügen',
    body: 'Hier legst du einen neuen Eintrag an: Wähle Programmpunkt, Lied oder Überschrift. Ein Lied suchst du nach Titel, Autor oder CCLI-Nummer – eure Lieder stehen oben, SongSelect darunter. Das Auge zeigt den Liedtext, das Plus wählt aus. Dauer und Zuständige setzt du im Fenster danach gleich mit.',
  },
  {
    selector: '[data-tour="edit-lock"]',
    title: 'Mehr: Abschließen, Vorlage, Neu aufsetzen',
    body: 'Im Menü „Mehr“ (drei Punkte) liegt das Seltene. „Ablauf abschließen …“ sperrt ihn in ChurchTools – dann kann ihn niemand mehr versehentlich ändern; das geht auch ohne „Bearbeiten“ im Menü „Mehr“ der Ansicht, und zum Ändern tippst du oben auf „Öffnen“. „Als Vorlage …“ speichert den Ablauf als Ablaufvorlage (nur, wenn du Vorlagen bearbeiten darfst), „Neu aufsetzen …“ ersetzt ihn durch eine Vorlage oder einen früheren Termin.',
  },
];

/** Gruppe 6 – Stammdaten-Blatt eines Liedes (#396). */
export const LIED_STAMMDATEN_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="arrangements"]',
    title: 'Arrangements',
    body: 'Hier stehen alle Arrangements des Liedes. Tippe eines an, um Tonart, Tempo, Takt, Länge, Quelle und Liednummer zu ändern – oder um es zum Standard zu machen. Unten legst du ein weiteres an.',
  },
  {
    selector: '[data-tour="notenblatt-bearbeiten"]',
    title: 'Notenblatt',
    body: 'Der Text mit den Akkorden, den alle sehen. Was du hier speicherst, gilt für das Team – eure eigenen Fassungen bleiben davon unberührt.',
  },
];

/**
 * Gruppe 7 – die Seite **„Ablaufvorlagen“** im „⋯“ der Termine (E10-V3b; bis 20.11.2026 eine Zeile in „Mehr“), beim ersten Öffnen der Liste. Neu, weil man die
 * Seite nur findet, wenn man im „⋯“ nachsieht – und weil „Neue Vorlage“ nur der sieht, der in ChurchTools Vorlagen
 * anlegen darf. Eigene Gruppe statt eines Schritts in `TERMINE_STEPS`: Die Termine-Einführung hätte allen erneut
 * gezeigt werden müssen, auch denen, die gar keine Vorlagen anfassen.
 */
export const TOUR_VORLAGEN = 'vorlagen-v1';
export const VORLAGEN_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="vorlagen-liste"]',
    title: 'Eure Ablaufvorlagen',
    body: 'Hier stehen die Vorlagen, nach Kalender sortiert – aus ihnen entstehen neue Abläufe. Tippe eine an, um ihren Ablauf zu sehen. Kalender mit „nur ansehen“ kannst du nur lesen, in den anderen darfst du auch ändern.',
  },
  {
    selector: '[data-tour="vorlagen-neu"]',
    title: 'Neue Vorlage',
    body: 'Legt eine leere Vorlage an: Du wählst Name und Kalender und füllst sie dann wie einen Ablauf. Den Knopf siehst du nur, wenn du in ChurchTools Vorlagen anlegen darfst.',
  },
];

/** Gruppe 8 – eine geöffnete Vorlage (E10-V3b), beim ersten Öffnen einer Vorlage. */
export const TOUR_VORLAGE = 'vorlage-v1';
export const VORLAGE_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="vorlage-bearbeiten"]',
    title: 'Vorlage bearbeiten',
    body: 'Ändere hier den Ablauf der Vorlage: Punkte umsortieren, hinzufügen, ändern oder löschen. Umbenennen und Löschen der ganzen Vorlage stehen dann oben rechts in der Hinweiszeile. Alles gilt sofort in ChurchTools – für alle, die diese Vorlage für einen neuen Ablauf nehmen.',
  },
];

/** Gruppe 5 – Verfügbarkeit: eigene Abwesenheiten (#177). */
export const VERFUEGBARKEIT_STEPS: CoachStep[] = [
  {
    selector: '[data-tour="verf-zeitraum"]',
    title: 'Zeitraum wählen',
    body: 'Hier wählst du, welche Termine du siehst: ab heute die nächsten vier Wochen, diesen oder den nächsten Monat – oder einen eigenen Zeitraum von–bis.',
  },
  {
    selector: '[data-tour="verf-filter"]',
    title: 'Nur bestimmte Termine',
    body: 'Unter „Filter" hakst du ab, welche Termin-Arten du siehst – etwa nur Gottesdienste. Die Zahl am Knopf zeigt, wie viele Arten gerade ausgeblendet sind. Die App merkt sich deine Wahl.',
  },
  {
    selector: '[data-tour="verf-termine"]',
    title: 'Abhaken, dann speichern',
    body: 'Setze bei einem Termin den Haken „Abwesend". Unten erscheint „Speichern" – erst damit landet es in ChurchTools, alle Haken auf einmal. Ein zweiter Tipp nimmt einen Haken zurück.',
  },
  {
    selector: '[data-tour="verf-plus"]',
    title: 'Zeiträume und Einträge',
    body: 'Der grüne Knopf „+ Zeitraum eintragen" – am Handy der grüne Kreis mit „+" unten rechts – trägt einen ganzen Zeitraum ein, etwa Urlaub. Unter „Einträge" siehst du alles – auch Vergangenes – und kannst Eigenes ändern oder löschen.',
  },
];
