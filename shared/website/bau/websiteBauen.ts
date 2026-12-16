/**
 * **Die Website bauen** (Bauplan Website W5-1) – aus dem Online-Stand (`bauStand`) die vollständige, **deterministische**
 * Dateiliste. Rein: kein Netz, kein ChurchTools, keine Dateien – der Text des Stylesheets und des Seiten-Skripts kommt über
 * `BauKontext`, gelesen und hochgeladen wird erst vom Bau-Dienst (W5-2 bis W5-4). Browserfrei: nichts aus `ui/`, `website/src/`,
 * DOM oder Vite.
 *
 * **Gleiche Eingabe, byte-gleiche Ausgabe.** Der Renderer (`renderSeite`) ist selbst rein – er liest keine Uhr (auch nicht für
 * „Termine ab heute“: `termineHtml` zeigt, was im Kontext steht). Darum gibt es hier **kein `jetzt`**: Wer nur kommende Termine
 * zeigen will, sortiert die vergangenen **vor** dem Bau aus (der Bau-Dienst, W5-2) – dann ändert sich das Ergebnis genau dann,
 * wenn sich die Eingabe ändert, und der `fingerabdruck` bleibt zwischen zwei Läufen gleich. Alle Listen sind sortiert, nichts
 * hängt von der Reihenfolge der Eingabe ab.
 *
 * **Pfade:** `dateien[].pfad`, `bilder[].pfad` und `schriften[].pfad` sind Dateipfade **relativ zur Wurzel des Webspace** (ohne
 * Schrägstrich am Anfang). Die **Adressen** im HTML sind absolut ab `/` – die Website liegt an der Wurzel ihrer Domain.
 *
 * | Datei                          | Inhalt                                                                              |
 * |--------------------------------|-------------------------------------------------------------------------------------|
 * | `index.html`                   | die Startseite (ohne Startseite: ein Hinweis, siehe unten)                          |
 * | `<pfad>/index.html`            | jede weitere Seite (Adresse `/<pfad>/`, `standardAdresse`)                          |
 * | `404.html`                     | „Seite nicht gefunden“ mit denselben Einstellungen und demselben Menü                |
 * | `assets/website-<hash8>.css`   | das Stylesheet; der Hash im Namen, damit der Zwischenspeicher nie Altes zeigt        |
 * | `assets/website-<hash8>.js`    | das Seiten-Skript (`shared/website/website.js`)                                     |
 * | `robots.txt`                   | `Disallow: /` bei `noindex`, sonst `Allow: /`                                       |
 * | `bilder/<dateiId>-<hash12>-<breite>.webp` | nur in `bilder` – die Dateien holt W5-2 aus ChurchTools                  |
 * | `beitraege/<id>/index.html`    | die Bildansicht eines Beitrags (W5-5-2) – siehe unten; `noindex`, ohne Skript       |
 * | `beitraege/<id>/<pfad>/index.html` | dieselbe Bildansicht für jede weitere Seite, die den Beitrag zeigt               |
 * | `schriften/<datei>.woff2`, `schriften/eigen-<nr>.woff2`, `schriften/<name>.LICENSE.txt` | nur in `schriften` |
 *
 * **Keine Startseite:** Es wird gewarnt, und `index.html` ist die „Seite nicht gefunden“ mit dem Hinweis, dass noch keine
 * Startseite festgelegt ist – nichts stürzt ab. **Mehrere Startseiten** (die Freigabe verhindert es nicht, wenn sie in
 * verschiedenen Bereichen liegen): Die erste (nach `pfad`, `id`) ist die Startseite, die anderen werden normale Seiten unter
 * ihrem Pfad. **Gleicher Pfad bei zwei Seiten:** Die erste gilt, die andere wird nicht ausgeliefert (sonst schrieben beide dieselbe
 * Datei). Beides steht in den Warnungen.
 *
 * **Bildansichten (W5-5-2, E-W58):** Zeigt eine Seite einen Beitrag mit Bildern, führen seine Bildkacheln auf eine eigene Seite, die die
 * Bilder groß zeigt (`renderBildansicht`). „×“ dort führt **zurück auf die Seite, von der man kam** (`#w-beitrag-<id>`) – darum gibt es je
 * Beitrag UND Seite eine Bildansicht: die erste Seite, die ihn zeigt (die Startseite zuerst, dann die Reihenfolge der Seiten), bekommt
 * `beitraege/<id>/index.html`, jede weitere `beitraege/<id>/<pfad der Seite>/index.html`. Der Bau legt nur an, wonach der Renderer
 * **tatsächlich fragt** (`bildansichtAdresse`); ein Beitrag ohne Bilder hat keine. Die ID wird Teil eines Dateipfads und darf deshalb nur
 * aus Ziffern bestehen, sonst gibt es keine Bildansicht und eine Warnung. Die Ordnernamen (`bilder`, `assets`, `schriften`, `beitraege`)
 * stehen in `BAU_ORDNER` (`modell.ts`) – dieselbe Liste, aus der `pruefeWebsite` die reservierten Seitenadressen nimmt.
 *
 * Nichts wird nachgebaut: Seiten rendert `renderSeite`, die Adresse bildet `standardAdresse`, die Schriften sagt das Theme
 * (`themeCss` fragt `schriftAdresse`), was ein ChurchTools-Bild ist, sagt `istCtBild`, die Lizenz einer Schrift `lizenzDatei`,
 * die Gesamtprüfung `pruefeWebsite`. Gesammelt wird nur, wonach der Renderer **tatsächlich fragt**.
 */
import { pruefsumme } from '../../ct/teile';
import { istCtBild } from '../bilder';
import {
  BAU_ORDNER,
  STANDARD_GESTALTUNG,
  pruefeWebsite,
  seiteSchema,
  type BildRef,
  type Seite,
} from '../modell';
import {
  beitragAnker,
  renderBildansicht,
  renderSeite,
  standardAdresse,
  type Beitrag,
  type Gruppe,
  type Livestream,
  type RenderKontext,
  type SliderFolie,
  type Termin,
} from '../render';
import { EIGENE_DATEI_MUSTER, lizenzDatei } from '../schriften';
import type { BauStandOk, BauWarnung } from './bauStand';

/** Was der Bau außer dem Online-Stand braucht. Texte kommen von außen (hier wird nichts gelesen). */
export interface BauKontext {
  /** Der Inhalt von `shared/website/website.css`. */
  cssText: string;
  /** Der Inhalt von `shared/website/website.js`. */
  skriptText: string;
  /** IANA-Zeitzone der Gemeinde für Datum und Uhrzeit. */
  zeitzone: string;
  /**
   * Erzwingt „nicht in Suchmaschinen“ (`<meta robots>` und `Disallow: /` in `robots.txt`), auch wenn die Einstellungen es erlauben –
   * für die Test-Adresse des Bau-Dienstes (`NOINDEX`). Nie nachträglich in `robots.txt` umschreiben: der Schalter wirkt hier, vor
   * dem Rendern, damit Seiten und `robots.txt` übereinstimmen und der Fingerabdruck beides trägt.
   */
  noindex?: boolean;
  /** Daten der dynamischen Bausteine – neutrale Formen aus `render.ts`, durchgereicht. Vergangene Termine sortiert der Aufrufer aus. */
  beitraege?: Beitrag[];
  termine?: Termin[];
  sliderFolien?: SliderFolie[];
  livestream?: Livestream;
  gruppen?: Gruppe[];
}

export interface BauDatei {
  /** Relativ zur Wurzel des Webspace, ohne Schrägstrich am Anfang. */
  pfad: string;
  inhalt: string;
}
/** Ein Bild, das der Renderer in dieser Breite anfragt – W5-2 holt es aus ChurchTools und legt es unter `pfad` ab. */
export interface BauBild {
  bild: BildRef;
  breite: number;
  pfad: string;
}
/** Eine Schriftdatei (`auswahl`: aus `shared/website/schriften/`, `eigene`: ChurchTools-Dateinummer) oder ein Lizenztext. */
export type BauSchrift =
  | { art: 'auswahl'; datei: string; pfad: string }
  | { art: 'eigene'; datei: string; pfad: string }
  /** `datei`: der Name in `shared/website/schriften/` (`inter.LICENSE.txt`) – muss mit der Schrift weitergegeben werden. */
  | { art: 'lizenz'; datei: string; pfad: string };

export interface BauErgebnis {
  /** Nach `pfad` sortiert. */
  dateien: BauDatei[];
  /** Ohne Doppelte, nach `pfad` sortiert. */
  bilder: BauBild[];
  /** Ohne Doppelte, nach `pfad` sortiert. */
  schriften: BauSchrift[];
  /** Ohne Doppelte (nach Text). `istBlockierend` (`bauStand.ts`) sagt, welche den Bau-Dienst vom Schreiben abhalten. */
  warnungen: BauWarnung[];
  /** Hash über alles Erzeugte samt Bild- und Schriftliste: Ändert er sich, hat sich etwas geändert. */
  fingerabdruck: string;
}

/** Aufsteigend, ohne `localeCompare` (nie von der Sprache des Rechners abhängig). */
const vergleiche = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const ohneDoppelte = (liste: readonly BauWarnung[]): BauWarnung[] => {
  const gesehen = new Set<string>();
  return liste.filter((w) => !gesehen.has(w.text) && gesehen.add(w.text));
};

/** Eine Seite mit Überschrift, Text und – wenn es eine Startseite gibt – einem Knopf dorthin. Besteht das Schema (geprüft). */
export function hinweisSeite(titel: string, text: string, startseite: Seite | undefined): Seite {
  return seiteSchema.parse({
    id: 'w-bau-hinweis',
    titel,
    pfad: 'seite-nicht-gefunden',
    abschnitte: [
      {
        id: 'w-bau-hinweis-a',
        gestaltung: STANDARD_GESTALTUNG,
        aufteilung: '1',
        spalten: [
          {
            id: 'w-bau-hinweis-s',
            bausteine: [
              {
                typ: 'ueberschrift',
                id: 'w-bau-hinweis-u',
                text: titel,
                ebene: 1,
                groesse: 'normal',
              },
              { typ: 'text', id: 'w-bau-hinweis-t', markdown: text },
              ...(startseite
                ? [
                    {
                      typ: 'knoepfe',
                      id: 'w-bau-hinweis-k',
                      knoepfe: [
                        {
                          text: 'Zur Startseite',
                          ziel: { art: 'seite', seiteId: startseite.id },
                          art: 'haupt',
                        },
                      ],
                    },
                  ]
                : []),
            ],
          },
        ],
      },
    ],
  });
}

/** Die Seiten so ordnen, dass jede Datei genau einmal geschrieben wird (siehe Kopf). Meldet, was dabei wegfällt. */
function seitenOrdnen(
  seiten: readonly Seite[],
  warnungen: BauWarnung[],
): { start: Seite | undefined; weitere: Seite[] } {
  let start: Seite | undefined;
  const weitere: Seite[] = [];
  const pfade = new Map<string, Seite>();
  for (const s of seiten) {
    let seite = s;
    if (s.startseite) {
      if (!start) {
        start = s;
        continue;
      }
      warnungen.push({
        art: 'startseite',
        text: `Es gibt mehr als eine Startseite: „${s.titel}“ ist keine und liegt unter „/${s.pfad}/“ (Startseite ist „${start.titel}“).`,
      });
      const { startseite: _weg, ...rest } = s;
      seite = rest;
    }
    const schonDa = pfade.get(seite.pfad);
    if (schonDa) {
      warnungen.push({
        art: 'pfad',
        text: `Der Pfad „${seite.pfad}“ wird von „${schonDa.titel}“ und „${seite.titel}“ benutzt – „${seite.titel}“ wird nicht ausgeliefert.`,
      });
      continue;
    }
    pfade.set(seite.pfad, seite);
    weitere.push(seite);
  }
  return { start, weitere };
}

/** Die Dateinummer und die ersten zwölf Zeichen des Hashs einer ChurchTools-Bildkennung (`<dateiId>/<hash>`). */
function bildDateiname(bild: BildRef, breite: number): string {
  const [dateiId, hash] = bild.id.split('/');
  return `${dateiId}-${hash.slice(0, 12)}-${breite}.webp`;
}

/**
 * **Die Website bauen.** `stand` kommt von `bauStand` (nur das gültige Ergebnis – bei `ok: false` wird nichts gebaut).
 * Wirft nicht wegen Inhalten: Was nicht passt (Bild ohne ChurchTools-Kennung, doppelter Pfad, fehlende Startseite), ist eine
 * Warnung.
 */
export function websiteBauen(stand: BauStandOk, k: BauKontext): BauErgebnis {
  const warnungen: BauWarnung[] = [...stand.warnungen];
  const { menue } = stand;
  // `noindex` aus dem Kontext erzwingt den Schutz vor Suchmaschinen (Test-Adresse), sonst gelten die Einstellungen.
  const einstellungen = k.noindex ? { ...stand.einstellungen, noindex: true } : stand.einstellungen;
  const { start, weitere } = seitenOrdnen(stand.seiten, warnungen);
  const alleSeiten = start ? [start, ...weitere] : weitere;

  // Die Gesamtprüfung der Website – ihre Hinweise sind Warnungen. Zur Startseite sagt der Bau es selbst (siehe unten).
  for (const h of pruefeWebsite(alleSeiten, menue, einstellungen))
    if (h.art !== 'startseite') warnungen.push({ art: 'pruefung', text: h.meldung });
  if (!start)
    warnungen.push({
      art: 'startseite',
      text: 'Es ist keine Startseite festgelegt – die Adresse „/“ zeigt „Seite nicht gefunden“ mit einem Hinweis.',
    });

  const cssName = `${BAU_ORDNER.assets}/website-${pruefsumme(k.cssText)}.css`;
  const jsName = `${BAU_ORDNER.assets}/website-${pruefsumme(k.skriptText)}.js`;

  // Gesammelt wird, wonach der Renderer fragt.
  const bilder = new Map<string, BauBild>();
  const schriften = new Map<string, BauSchrift>();
  const bildWarnungen = new Set<string>();
  const schriftWarnungen = new Set<string>();
  let aktuell = '';
  let aktuelleSeite: Seite | undefined;
  // Bildansichten: je Beitrag UND Seite eine (Schlüssel `<beitrag>\0<seite>`); `vergeben` = Beiträge, die ihre erste Ansicht haben.
  const ansichten = new Map<string, { pfad: string; beitrag: Beitrag; zurueck: string }>();
  const vergeben = new Set<string>();

  const kontext: RenderKontext = {
    einstellungen,
    menue,
    seiten: alleSeiten,
    adresseVon: standardAdresse,
    bildAdresse: (bild, breite) => {
      if (!istCtBild(bild)) {
        bildWarnungen.add(
          `Auf der Seite ${aktuell} steht ein Bild („${bild.id}“), das kein Bild aus ChurchTools ist – es fehlt auf der Website.`,
        );
        return '';
      }
      const b = Math.round(breite);
      const pfad = `${BAU_ORDNER.bilder}/${bildDateiname(bild, b)}`;
      if (!bilder.has(pfad)) bilder.set(pfad, { bild, breite: b, pfad });
      return `/${pfad}`;
    },
    bildansichtAdresse: (beitrag) => {
      if (!/^\d+$/.test(beitrag.id)) {
        bildWarnungen.add(
          `Ein Beitrag hat eine unbrauchbare Nummer („${beitrag.id.slice(0, 30).replace(/[^\x20-\x7e]/g, '?')}“) – seine Bildansicht fehlt, die Bilder sind nicht anklickbar.`,
        );
        return '';
      }
      if (beitrag.bilder.length === 0 || !aktuelleSeite) return '';
      const schluessel = `${beitrag.id}\0${aktuelleSeite.id}`;
      let ansicht = ansichten.get(schluessel);
      if (!ansicht) {
        const erste = !vergeben.has(beitrag.id);
        vergeben.add(beitrag.id);
        const ordner = `${BAU_ORDNER.beitraege}/${beitrag.id}${erste ? '' : `/${aktuelleSeite.pfad}`}`;
        ansicht = {
          pfad: `${ordner}/index.html`,
          beitrag,
          zurueck: `${standardAdresse(aktuelleSeite)}#${beitragAnker(beitrag.id)}`,
        };
        ansichten.set(schluessel, ansicht);
      }
      return `/${ansicht.pfad.slice(0, -'index.html'.length)}`;
    },
    stylesheet: `/${cssName}`,
    skriptAdresse: `/${jsName}`,
    schriftAdresse: (datei) => {
      if (datei.endsWith('.woff2')) {
        const pfad = `${BAU_ORDNER.schriften}/${datei}`;
        schriften.set(pfad, { art: 'auswahl', datei, pfad });
        const lizenz = lizenzDatei(datei);
        schriften.set(`${BAU_ORDNER.schriften}/${lizenz}`, {
          art: 'lizenz',
          datei: lizenz,
          pfad: `${BAU_ORDNER.schriften}/${lizenz}`,
        });
        return `/${pfad}`;
      }
      if (EIGENE_DATEI_MUSTER.test(datei)) {
        const pfad = `${BAU_ORDNER.schriften}/eigen-${datei}.woff2`;
        schriften.set(pfad, { art: 'eigene', datei, pfad });
        return `/${pfad}`;
      }
      schriftWarnungen.add(`Eine Schrift hat eine unbrauchbare Kennung („${datei}“) und fehlt.`);
      return '';
    },
    zeitzone: k.zeitzone,
    beitraege: k.beitraege,
    termine: k.termine,
    sliderFolien: k.sliderFolien,
    livestream: k.livestream,
    gruppen: k.gruppen,
  };

  const dateien: BauDatei[] = [];
  const schreibe = (pfad: string, seite: Seite) => {
    aktuell = `„${seite.titel}“`;
    aktuelleSeite = seite;
    dateien.push({ pfad, inhalt: renderSeite(seite, kontext) });
  };
  if (start) schreibe('index.html', start);
  for (const s of weitere) schreibe(`${s.pfad}/index.html`, s);
  schreibe(
    '404.html',
    hinweisSeite('Seite nicht gefunden', 'Diese Seite gibt es nicht (mehr).', start),
  );
  if (!start)
    schreibe(
      'index.html',
      hinweisSeite(
        'Seite nicht gefunden',
        'Für diese Website ist noch keine Startseite festgelegt.',
        undefined,
      ),
    );
  // Die Bildansichten – erst nach allen Seiten, denn erst dann steht fest, wonach der Renderer gefragt hat.
  aktuelleSeite = undefined;
  for (const a of ansichten.values()) {
    aktuell = `die Bildansicht eines Beitrags`;
    dateien.push({ pfad: a.pfad, inhalt: renderBildansicht(a.beitrag, a.zurueck, kontext) });
  }
  dateien.push(
    { pfad: cssName, inhalt: k.cssText },
    { pfad: jsName, inhalt: k.skriptText },
    {
      pfad: 'robots.txt',
      inhalt: `User-agent: *\n${einstellungen.noindex ? 'Disallow' : 'Allow'}: /\n`,
    },
  );

  dateien.sort((a, b) => vergleiche(a.pfad, b.pfad));
  const bilderListe = [...bilder.values()].sort((a, b) => vergleiche(a.pfad, b.pfad));
  const schriftenListe = [...schriften.values()].sort((a, b) => vergleiche(a.pfad, b.pfad));

  // Alles Erzeugte in fester Reihenfolge – auch, was nur in einer Liste steht (Bilder, Schriften).
  const fingerabdruck = pruefsumme(
    [
      ...dateien.map((d) => `D\0${d.pfad}\0${d.inhalt}`),
      ...bilderListe.map((b) => `B\0${b.pfad}\0${b.bild.id}`),
      ...schriftenListe.map((s) => `S\0${s.art}\0${s.pfad}\0${s.datei}`),
    ].join('\u0001'),
  );

  return {
    dateien,
    bilder: bilderListe,
    schriften: schriftenListe,
    warnungen: [
      ...ohneDoppelte(warnungen),
      ...[...bildWarnungen].sort().map((text): BauWarnung => ({ art: 'bild', text })),
      ...[...schriftWarnungen].sort().map((text): BauWarnung => ({ art: 'schrift', text })),
    ],
    fingerabdruck,
  };
}
