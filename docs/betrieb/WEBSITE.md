# Website – ChurchTools-Erweiterung

> **Stand: W3b-4c (10.12.2026) – noch kein Release.** Gebaut: Grundgerüst (Einrichten, Seitenliste, Vorschau, Seiten anlegen und
> löschen – W3a), **Aussehen** und **Einstellungen** (W3a-3), **Wer darf was** und **Freigabe** für Redakteure und Leitung (W3b-1/-2),
> **Mails im Freigabe-Weg** (W3b-3: Einreichen, Löschen anfragen, Zurückgeben, Freigeben), **Untergruppen einrichten** (W3b-4a: Kategorie
> und Rechte je Untergruppe, „Wer darf was“, Hinweis beim Start – Abschnitt „Untergruppen – Stand W3b-4a“), **Bereiche** (W3b-4b: Bereich
> je Seite, Untergruppen sehen nur ihre Seiten, Freigeben und Verschieben je Bereich – Abschnitt „Bereiche – Stand W3b-4b“), **Mails je
> Bereich** (W3b-4c: an die Leitung der Untergruppe und der Website, Text nennt den Bereich – Abschnitt „Mails im Freigabe-Weg“) und
> der neue **Designer in der Vorschau** (W3c): Text direkt tippen, Bausteine und Abschnitte ziehen, Spaltenbreite und Abstand ziehen,
> Rückgängig/Wiederholen für die Seite – Abschnitte „Wer darf was“, „Freigabe“ und „Bearbeiten in der Vorschau“ unten. Noch **nicht**
> da: siehe „Was noch fehlt“. Das Bild der ganzen Website: Bauplan „Neue Website“
> (Second Brain, `ecg-donrath/website/bauplan-neue-website.md`).

Die Website einer Gemeinde wird in ChurchTools gepflegt – ohne Code. Die Erweiterung speichert Seiten, Menü und
Einstellungen im Speicher von ChurchTools; später baut ein Bau-Dienst daraus die fertigen Seiten für den Webspace. Es gibt
**keinen eigenen Server** in der Erweiterung. Die Vorschau erzeugt das HTML mit **demselben Code** (`shared/website/`), den
später der Bau-Dienst benutzt – so sieht die Vorschau aus wie die Website.

## Installieren

> **Vorher einmalig:** Erweiterungen muss der ChurchTools-Support für eure Instanz freischalten – siehe
> [Erweiterungen freischalten](ERWEITERUNG.md#erweiterungen-freischalten).

1. Das Paket bauen (`npm run build -w website && npm run paket -w website`, ergibt `website/releases/website-<Version>.zip`)
   oder – sobald es einen Release gibt – bei den [Releases](https://github.com/FAlwin/churchtools-gemeinde-apps/releases)
   die Datei **`website-v….zip`** herunterladen (nicht entpacken).
2. In ChurchTools: **Administration → Erweiterungen → Erweiterung hinzufügen**.
3. Ausfüllen:
   - **Name:** z. B. „Website“ – so heißt der Menüpunkt.
   - **Kürzel:** genau **`website`**. Die Erweiterung ist für diese Adresse gebaut (`/ccm/website/`); mit einem anderen
     Kürzel lädt sie nicht.
   - **Im Menü anzeigen:** an.
   - **ZIP-Datei:** die Datei aus Schritt 1.
4. **Speichern.**

**Aktualisieren:** beim Eintrag auf den Stift und die neue ZIP hochladen. ChurchTools speichert die Dateien einer Erweiterung
**7 Tage** im Browser zwischen; die Dateinamen tragen deshalb einen Fingerabdruck – unten auf der Seite steht die Version.

## Einrichten

Einmal, von einem **Admin** (Recht „Gruppen verwalten“, dazu bei der Erweiterung „Kategorien erstellen“):

1. In ChurchTools eine **Gruppe „Website“** anlegen (oder eine vorhandene wählen) – dort arbeitet das Website-Team. Wer dort
   eine Rolle mit Stufe „Redakteur“ oder „Leitung“ hat (Schritt 3), darf die Website bearbeiten.
2. Die Erweiterung öffnen. Sie zeigt „Website einrichten“ mit einer Auswahl der Gruppen (eine Gruppe namens „Website“ ist
   vorgewählt) und dem Knopf **Einrichten**.
3. **Einrichten** legt zwei Kategorien im Speicher der Erweiterung an – nacheinander, jede erst nach Nachsehen und danach
   nachgelesen:
   - **„Website: Entwürfe · <Gruppe>“** (Kürzel `entwuerfe-g<ID>`) – die Arbeitsfassung.
   - **„Website: Veröffentlicht · <Gruppe>“** (Kürzel `veroeffentlicht-g<ID>`) – die freigegebene Fassung; sie wird allein durch
     „Freigeben“ beschrieben (siehe „Freigabe“).

   Die **Gruppe steckt im Kürzel**: So erfährt die Erweiterung, welche Gruppe gewählt wurde, ohne etwas Zusätzliches zu
   speichern. Gibt es mehrere solcher Kategorien, gilt die mit der kleinsten Kategorie-ID.

4. Ist nur eine der beiden Kategorien da (ein früherer Versuch ist abgebrochen), ergänzt **Einrichten** die fehlende – die
   Gruppe steht dann fest.
5. **Rechte (W3b-1):** Wer in ChurchTools **„Personen administrieren“** hat, sieht vor dem Knopf **Einrichten** die Rollen der
   Gruppe mit einer Stufe je Rolle: **Kein Zugriff · Redakteur · Leitung** (vorbelegt: Rollen mit Leiter-Kennzeichen = Leitung, alle
   anderen = Redakteur; der Gruppentyp „Dienst“ hat Leiter, Co-Leiter, Mitarbeiter, Coach, Organisator). **Einrichten** legt die
   Kategorien an und **setzt danach die Rechte** – jeder Schritt nachgelesen. Scheitert das Setzen, stehen die Kategorien schon;
   „Erneut versuchen“ wiederholt beides gefahrlos. Wer das Recht nicht hat, richtet nur die Kategorien ein; die Rechte setzt später ein
   Admin mit diesem Recht (siehe „Wer darf was“).

## Wer darf was – Stand W3b-1

**Die Stufen** (je Rolle der Gruppe, vergibt ein Admin beim Einrichten und später unter Einstellungen → „Wer darf was“):

| Stufe                           | ChurchTools-Rechte der Rolle                                                                                                      | In der Oberfläche                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Kein Zugriff**                | nichts an den Kategorien der Website                                                                                              | Hinweis statt Editor                                                                                        |
| **Redakteur**                   | Modul sehen · **Entwürfe:** Kategorie sehen, Daten sehen/anlegen/ändern/löschen · **Veröffentlicht:** nur Kategorie + Daten sehen | Reiter „Seiten“ und „Freigaben“; **kein** Aussehen, **keine** Einstellungen, kein Menü, kein „Eigenes HTML“ |
| **Leitung**                     | wie Redakteur, dazu **Veröffentlicht** anlegen/ändern/löschen                                                                     | alles, auch Aussehen, Einstellungen, Menü, „Eigenes HTML“                                                   |
| **Admin** („Gruppen verwalten“) | unabhängig von der Rolle                                                                                                          | alles, dazu Einrichten                                                                                      |

**Online geht technisch nur, was eine Leitung in „Veröffentlicht“ schreibt** (der spätere Bau-Dienst liest nur diese Kategorie).
Redakteure lesen „Veröffentlicht“, damit die Oberfläche „online / geändert seit der Freigabe“ zeigen kann (gemessen W3b-0:
lesen `200`, schreiben `401`). Seit W3b-2 tut sie das (Abschnitt „Freigabe“).

**Wie die Oberfläche den Zugang bestimmt** (`shared/website/zugang.ts`, `website/src/start.ts`): aus den **eigenen Rechten** der
Person, `GET /permissions/global` → Block `website`. Wer in „Entwürfe“ **und** „Veröffentlicht“ schreiben darf (anlegen, ändern **und**
löschen – Speichern braucht alle drei), ist **Leitung**; nur in „Entwürfe“ = **Redakteur**; sonst hat sie keinen Zugang. Rechte an
fremden Kategorien zählen nicht. Die Gruppenrolle (Leiter-Kennzeichen) spielt dabei **keine** Rolle mehr; sie bestimmt nur die
Vorbelegung beim Einrichten und den Hinweis „Die Rechte für die Website sind noch nicht eingerichtet“, wenn jemand die Gruppe leitet,
aber keine Rechte hat. Auch das ist die Regel der Oberfläche; **den Schutz der Daten bilden die Rechte in ChurchTools**.

**„Wer darf was“ im Fenster „Einstellungen“** (nur sichtbar, wenn die Person „Personen administrieren“ hat):
`website/src/WerDarfWas.tsx` zeigt je aktiver Rolle die Stufe, **abgeleitet aus den Rechten in ChurchTools** (`stufeAus`) – die Stufe
wird nirgends zusätzlich gespeichert. Entspricht eine Rolle keiner Stufe genau (von Hand verändert, ein früherer Versuch ist
abgebrochen), steht dort „Weicht ab“; gewählt ist dann der Vorschlag der Rolle. **Rechte setzen** wirkt sofort (unabhängig vom
„Speichern“ der Einstellungen), richtet Soll gegen Ist aus (setzen, entziehen, ein Recht nachschieben, nachlesen) und meldet erst
nach dem Nachlesen „gesetzt“. **Entzogen wird nur, was auf die Kategorien der Website zeigt** (Entwürfe, Veröffentlicht und seit W3b-4a die Kategorien der
Untergruppen); Rechte an anderen Kategorien
oder Zusatzrechte bleiben. Berührt werden nur Rollen, die die Wahl nennt und die zur Gruppe gehören.

**Prüfung beim Start** (nur für diese Admins, `website/src/RechteHinweis.tsx`): Haben die Rollen keine Rechte an der Website oder
weicht eine von ihrer Stufe ab, steht oben ein ruhiger Hinweis mit dem Knopf „Wer darf was“. Lässt sich das nicht lesen, erscheint
kein Hinweis.

**Die Mechanik** (Rechte an Rollen lesen, Nummern aus `/permissions/definitions`, Soll gegen Ist, `nachschieben`, Nachlesen) steht in
`shared/ct/rollenRechte.ts` – gemeinsam mit den Protokollen (`shared/protokolle/einrichten.ts` hat nur noch deren Stufen und
Zusatzrechte). Die Website-Regeln (Stufen, Soll, Stufe aus Rechten, Hinweis) stehen in `shared/website/rechte.ts`, der Schreibteil in
`website/src/rechte.ts`. Bewusst getrennt bleibt `shared/ct/gruppenart.ts` (Rechte an **Gruppenart**-Rollen, `group_type_role`): Dort
wird nur ergänzt, nie entzogen; die Nummern-Suche (`modulRechtAus`) und der Schlüssel werden von dort benutzt.

„Eigenes HTML“ (wird unverändert auf die Website übernommen) und **Aussehen, Einstellungen, Menü** (eigenes CSS gilt für die ganze
Website) dürfen nur Leitung und Admin: `darfEigenesHtml` und `darfAussehenUndMenue` (`shared/website/zugang.ts`). Auch das ist die
Regel der Oberfläche, nicht der Schutz der Daten.

**Von Hand gesetzte Rechte (frühere Einrichtungen, z. B. die Test-Instanz):** Sie genügen weiter. Wer sie auf die neue Einrichtung
überführen will, öffnet „Wer darf was“, prüft die Stufen und drückt **Rechte setzen**. Stehen bei einer Rolle zusätzlich Rechte an
den beiden Kategorien, die zu keiner Stufe gehören, zeigt „Weicht ab“ das; „Rechte setzen“ entzieht sie.

## Untergruppen – Stand W3b-4a

**Was eine Untergruppe ist** (E-W28): jede **direkte** Untergruppe der Gruppe „Website“ in `GET /groups/hierarchies` – Kinder über `parents`
**und** `children` (die Auswertung des Organigramms: `elternAus`/`kinderVon` in `shared/organigramm/gruppen.ts`, für die Website
`untergruppenAus` in `shared/website/einrichten.ts`). **Enkel zählen nicht.** Eine neue Untergruppe erscheint unter „Wer darf was“ als
„noch nicht eingerichtet“; erst wenn der Admin dort ihre Stufen setzt, bekommt sie Kategorie und Rechte.

**Je Untergruppe eine Kategorie** `veroeffentlicht-g<Untergruppe>` („Website: Veröffentlicht · <Name der Untergruppe>“,
`untergruppenKategorie`) – **keine** eigene Entwürfe-Kategorie (E-W19: alle teilen sich „Entwürfe“). Eingerichtet heißt: diese Kategorie gibt
es (`untergruppenKategorienAus`). Eine schon angelegte (Test-Instanz: 117 aus der Messung W3b-4-0) wird wiederverwendet
(`kategorieSicherstellen`).

**Welche Website man sieht, bestimmt nur `entwuerfe-g<ID>`** (`einrichtungAus`): Neben `veroeffentlicht-g344` steht jetzt
`veroeffentlicht-g347`; eine Veröffentlicht-Kategorie wird deshalb **nie** als Website gewählt – auch nicht, wenn ihre ID kleiner ist. Wer nur
eine Veröffentlicht-Kategorie sieht, sieht keine Website (ein Admin richtet dann ein; vorhandene Kategorien werden wiederverwendet).

**Die Rechte** (`shared/website/rechte.ts`, eine Funktion `sollRechte` für alle – mit `unter` für die Rollen einer Untergruppe):

| Rollen der …      | Stufe     | Entwürfe  | Veröffentlicht der Website   | Veröffentlicht einer Untergruppe |
| ----------------- | --------- | --------- | ---------------------------- | -------------------------------- |
| Gruppe „Website“  | Redakteur | schreiben | lesen                        | **alle** lesen                   |
| Gruppe „Website“  | Leitung   | schreiben | schreiben                    | **alle** schreiben               |
| einer Untergruppe | Redakteur | schreiben | lesen (neu, Messung W3b-4-0) | nur die **eigene** lesen         |
| einer Untergruppe | Leitung   | schreiben | lesen                        | nur die **eigene** schreiben     |

Dazu jeweils „Modul sehen“. Eine Rolle einer Untergruppe schreibt **nie** in „Veröffentlicht“ der Website oder einer anderen Untergruppe.
**Uns gehören** (`verwaltetVon`, nur deren Daten-Rechte werden entzogen): Entwürfe, Veröffentlicht der Website und die Kategorien **aller**
eingerichteten Untergruppen. Die Untergruppen samt Kategorien werden bei jedem Lesen und Setzen **frisch** gelesen (`untergruppenLesen` in
`website/src/rechte.ts`) – darum gehören die Rechte der Website-Rollen an den Untergruppen immer zum Soll, und „Rechte setzen“ bei der Website
entzieht sie nicht. Eine Kategorie einer früheren Untergruppe (aus der Hierarchie gelöst) gehört nicht mehr dazu; ihre Rechte bleiben stehen.

**Einrichten einer Untergruppe** (`untergruppeRechteSetzen`, „Rechte setzen“ in ihrem Abschnitt – auch später zum Ändern der Stufen):

1. Ist sie noch direkte Untergruppe? (sonst `409`, nichts geschieht)
2. Kategorie sicherstellen (nachgelesen).
3. Rechte ihrer Rollen ausrichten (nachgelesen).
4. **Danach die Rollen der Website nachziehen** – mit ihren **heutigen** Stufen (`stufenZumNachziehen`: abgeleitet nur aus Entwürfe und
   Veröffentlicht der Website, nicht neu vorbelegt). Eine Rolle, die dort schon abweicht, bleibt unberührt (Hinweis „weicht ab“ bleibt).
5. Ihre Leitung festhalten (`website-leitung` mit `gruppe`).

Scheitert 3, ist die Untergruppe nicht eingerichtet („Noch nicht gesetzt – …“). Scheitert 4, sagt `WebsiteNichtNachgezogen`: „Die Untergruppe
„…“ ist eingerichtet. Die Rollen der Website haben ihre Rechte daran aber noch nicht bekommen …“; ein zweites „Rechte setzen“ holt es nach
(Soll gegen Ist ändert nur, was fehlt). Während ein Abschnitt setzt, warten die anderen.

**„Wer darf was“** (`website/src/WerDarfWas.tsx`): unter der Liste der Website je Untergruppe ein Abschnitt mit ihrem Namen (aus
`/groups/{id}`), dieselben Bausteine (`StufenBereich`, `RollenStufen`). **Hinweis beim Start** (`RechteHinweis.tsx`, `pruefeRechte`): auch für
jede nicht eingerichtete Untergruppe und jede, deren Rechte abweichen; eine eingerichtete Untergruppe, deren Rollen alle „Kein Zugriff“ haben,
ist eine Entscheidung und kein Hinweis. Lesefehler → kein Hinweis.

**`website-leitung` je Gruppe:** Der Wert der Website trägt **kein** `gruppe` (wie seit W3b-3 – abwärtskompatibel, die Mails der Website lesen
ihn unverändert); der Wert einer Untergruppe trägt `"gruppe": <ID>`. Die Rollen sind `group_role`-IDs der jeweiligen Gruppe. Gelesen wird
der Wert einer Untergruppe für die Mails je Bereich (W3b-4c, Abschnitt „Mails im Freigabe-Weg“).

**Seit W3b-4b** sieht und bearbeitet eine Untergruppe nur ihre Seiten – nächster Abschnitt.

## Bereiche – Stand W3b-4b

**Bereich einer Seite:** Feld `bereich` an der Seite (`seiteSchema`, Gruppen-ID einer Untergruppe, steht am Ende des Seiten-Texts). **Fehlt
es, gehört die Seite der Gruppe „Website“** – alle Seiten von vor W3b-4b bleiben unverändert gültig. Ändern darf es nur die Leitung der Website
(**Seite einstellen → Bereich**: „Website“ und alle **eingerichteten** Untergruppen mit Namen; nicht eingerichtete stehen nicht zur Wahl;
„Website“ entfernt das Feld). Das Feld erscheint nur, wenn es eingerichtete Untergruppen gibt. Steht die Seite schon online, wandert die
veröffentlichte Fassung sofort mit (siehe „Bereich wechseln“ unten).

**Wer bin ich?** (`zugangFuer` in `shared/website/zugang.ts`, Ergebnis `{ sieht, leitet }` – je „alle“ oder eine Liste von Untergruppen):

| Wer                                                                   | sieht                       | gibt frei   |
| --------------------------------------------------------------------- | --------------------------- | ----------- |
| Admin; schreibt in Entwürfe **und** „Veröffentlicht“ der Website      | alle Seiten                 | alle Seiten |
| schreibt in Entwürfe und in die Kategorie einer/mehrerer Untergruppen | ihre + aus Mitgliedschaften | nur ihre    |
| schreibt nur in Entwürfe, Mitglied der Gruppe „Website“               | alle Seiten                 | –           |
| schreibt nur in Entwürfe, Mitglied eingerichteter Untergruppen        | Seiten dieser Untergruppen  | –           |
| schreibt nur in Entwürfe, in keiner dieser Gruppen                    | **keine** – Hinweis         | –           |

Den Bereich eines Redakteurs liefern die **eigenen Mitgliedschaften** (`/persons/{ich}/groups`, `group.domainIdentifier`, ausgewertet mit
`meineGruppen`); **die Website geht vor**. Wer in keiner Gruppe ist, sieht statt des Editors: „Du darfst an der Website mitarbeiten, bist
aber in keiner ihrer Gruppen eingetragen …“. Ist die Hierarchie oder sind die Mitgliedschaften nicht lesbar, zeigt der Start „Erneut
versuchen“ – es wird nie „kein Bereich“ geraten. Die Untergruppen beim Start: direkte Kinder (`/groups/hierarchies`), deren
`veroeffentlicht-g<ID>` man sieht; ihr Name kommt für die Leitung der Website frisch aus der Gruppe (wie in „Wer darf was“), sonst aus dem
Namen der Kategorie.

**Was jemand sieht und darf** (je eine Funktion in `zugang.ts`):

- **Seitenliste, „Im Menü“, „Freigaben“, Zähler:** nur Seiten der eigenen Bereiche (`sichtbareSeiten`, `freigabeListe`). Die **Vorschau**
  rendert mit allen Seiten, dem ganzen Menü und dem Aussehen – die Seite sieht aus wie online.
- **Aussehen, Einstellungen, Menü, eigenes HTML, „Startseite anlegen“, Bereich ändern:** nur Admin und Leitung der Website
  (`darfAussehenUndMenue`). Den Knopf „Startseite anlegen“ hatten bis W3b-4a auch Redakteure; jetzt lesen sie „Die Startseite legt die
  Leitung der Website an.“, Untergruppen sehen den Hinweis gar nicht.
- **Freigeben, direkt veröffentlichen, zurückgeben, „Löschen angefragt“ bestätigen, Seite löschen:** die Leitung der Website für alle Seiten,
  die Leitung einer Untergruppe nur für Seiten **ihres** Bereichs (`darfFreigeben(zugang, bereich)` – je Seite). Menü und Einstellungen stehen
  nur bei der Leitung der Website in „Freigaben“. Wer eine Untergruppe leitet und zugleich Mitglied der Website ist, sieht alle Seiten, ist für
  Website-Seiten aber Redakteur (einreichen).
- **Einreichen, Löschen anfragen:** Redakteure für die Seiten, die sie sehen (wie bisher).

**Neue Seite:** erbt den Bereich ihres Anlegers – wer alle Seiten sieht, legt für die Website an; wer nur über eine Untergruppe dabei ist, für
diese; wer in mehreren ist, wählt im Fenster „Neue Seite“ (`bereicheFuerNeueSeite`). **Adressen sind über alle Bereiche eindeutig** (E-W30):
„Neue Seite“ und die Prüfung vor dem Speichern bekommen **alle** Seiten, nicht nur die sichtbaren.

**Freigeben je Bereich** (`gibFrei` in `shared/website/freigabe.ts`): Menü und Einstellungen in die Kategorie der Website, eine Seite in die
Kategorie **ihres** Bereichs (`kategorieDesBereichs`). Ist ihr Bereich nicht eingerichtet (oder sieht man seine Kategorie nicht): „Die Seite
„…“ gehört zu einer Untergruppe, die noch nicht eingerichtet ist – es wurde nichts veröffentlicht …“, **nichts** geschrieben.

**Bereich wechseln (W3b-4b-2, E-W32):** Ändert die Leitung der Website in „Seite einstellen“ den Bereich einer Seite, die online steht, wird
**erst der Entwurf gespeichert und dann sofort die veröffentlichte Fassung verschoben** (`bereichWechseln` in `shared/website/freigabe.ts`,
ausgelöst von `Seitenarbeit` → `onBereichGewechselt`, nur nach einem gelungenen Speichern mit geändertem Bereich – nie beim Übernehmen eines
fremden Stands). Anlass: Bis dahin blieb die Seite online im alten Bereich; gab danach die Leitung der Untergruppe frei, landete sie in deren
Kategorie, die alte Kopie bei der Website durfte sie nicht löschen – die Seite stand **doppelt online**, und nur die Leitung der Website
hätte aufräumen können. Der Ablauf:

1. Alle Veröffentlicht-Kategorien **frisch** lesen (eine ohne Leserecht wird übersprungen; jeder andere Lesefehler bricht ab – „unbekannt“
   ist nie „nicht online“). Steht die Seite in keiner anderen als der des neuen Bereichs: nichts zu tun.
2. Die **Online-Fassung** nehmen (die Kopie im alten Bereich, sonst die jüngste), **nur `bereich` ändern** (`bereichSetzen` – dieselbe Regel
   wie der Entwurf, das Feld steht am Ende) und den Text sonst Zeichen für Zeichen lassen. **Nicht den Entwurf veröffentlichen** – der kann
   ungeprüfte Änderungen tragen. Nicht vollständig lesbar → nichts tun, Meldung.
3. Derselbe Ablauf wie beim Freigeben (`inBereichSchreiben`): neue Kategorie schreiben → nachlesen → **erst dann** aus allen anderen löschen.
   Der Status der Seite bleibt unberührt – freigegeben ist damit nichts.
4. Den Online-Stand neu lesen: Ist der Entwurf bis auf den Bereich gleich der Online-Fassung, steht danach „Online“.

**Fehler:** Scheitert Lesen oder Schreiben, bleibt online alles, wie es war; der Entwurf trägt den neuen Bereich (das Speichern gilt als
gelungen – eigene Meldung): „Der neue Bereich von „…“ ist gespeichert. Online steht die Seite aber vorerst noch im Bereich „…“ –
„Veröffentlichen“ verschiebt sie.“ Gelingt das Schreiben, aber das Löschen der alten nicht, steht die Seite in beiden – dieselbe Meldung wie
beim Freigeben (`bleibtHinweis`), und „Freigaben“ zeigt sie weiter als „Geändert“ (`verschieben`).

**Verschieben beim Freigeben:** Liegt eine Seite online noch in einer anderen Kategorie (das Verschieben beim Bereichswechsel scheiterte,
oder sie wurde vor W3b-4b-2 umgestellt), verschiebt sie das nächste Freigeben: in die neue Kategorie schreiben → nachlesen (Stand gleich) → **erst dann** aus jeder anderen Kategorie löschen, in der sie liegt
(`einheitLoeschen` liest selbst nach) → Status entfernen. Scheitert das Löschen der alten (z. B. die Leitung von Jugend darf in „Veröffentlicht“
der Website nicht schreiben), ist die Seite im neuen Bereich online, und die Meldung sagt: „„…“ steht zusätzlich noch online im Bereich
„Website“ – dort ließ sie sich gerade nicht entfernen …“. Das ist **kein** Fehler der Freigabe; unter „Freigaben“ bleibt die Seite als
„Geändert“ mit der Zeile „Steht online noch in einem anderen Bereich – Freigeben verschiebt sie“. Eine Kategorie ohne Leserecht wird
übersprungen.

**Regel für den Bau-Dienst (W5): eine Seite, mehrere Kopien.** Steht dieselbe Seiten-ID in mehreren Veröffentlicht-Kategorien (z. B. nach
einem halb gescheiterten Verschieben), gilt **nur die jüngste Kopie** (die Zeit im Kopf, `zeit`); die andere wird **nie ausgeliefert** und
als Warnung gemeldet. Das Feld `bereich` allein reicht zur Entscheidung nicht: Die alte Kopie bei der Website hat gar keins.

**Löschen und offline nehmen** (`seiteEntfernen`): aus **jeder** Veröffentlicht-Kategorie, in der die Seite steht, dann erst den Entwurf. Fehlt
das Recht in der Kategorie des **eigenen** Bereichs: „kein Recht“, nichts gelöscht. Fehlt es in einer **fremden** Kategorie, bleibt die Seite
dort; die Meldung nennt den Bereich, und die Leitung der Website sieht sie als „nur noch online“.

**Online-Vergleich je Bereich** (`onlineSicht`): gelesen werden alle Veröffentlicht-Kategorien, die man kennt (`ladeOnline` – eine ohne
Leserecht fehlt einfach, jeder andere Fehler heißt „Online-Stand unbekannt“). Der Stand einer Seite kommt aus der Kategorie ihres Bereichs;
liegt sie (auch) in einer anderen, gilt sie als „Geändert“ (`falsch`). Menü und Einstellungen kommen aus der Kategorie der Website.

**Mails je Bereich (W3b-4c, E-W29):** Einreichen und Löschen anfragen einer Seite einer Untergruppe gehen an die Leitung der Untergruppe
**und** an die Leitung der Website; der Text nennt den Bereich. Einzelheiten im Abschnitt „Mails im Freigabe-Weg“.

**Demo:** `?demo=jugend-redakteur` (nur Jugend-Seiten, einreichen), `?demo=jugend-leitung` (Jugend-Seiten freigeben; „Freizeit 2027“
verschieben scheitert am Recht in der Website-Kategorie → Meldung), `?demo=bereiche` (Leitung der Website: Bereich-Feld, Verschieben gelingt; den Bereich einer online stehenden Seite wie „Impressum“ auf
„Website – Jugend“ stellen → sie wandert sofort mit, die Meldung sagt es).

## Freigabe – Stand W3b-2

**Der Weg einer Seite:** Ein Redakteur ändert sie in „Entwürfe“ und **reicht sie zur Prüfung ein**; die Leitung sieht sie im Reiter
**Freigaben**, schaut sich die Vorschau an und **gibt frei** – oder **gibt sie mit einer Anmerkung zurück**. Freigeben heißt: der Entwurf
wird **unverändert** nach „Veröffentlicht“ geschrieben. Die Leitung kann auch **direkt veröffentlichen** (Reiter „Seiten“, Menü „⋯“ →
„Veröffentlichen“). Die **Mails** in diesem Weg stehen im Abschnitt „Mails im Freigabe-Weg – Stand W3b-3“, die Untergruppen folgen mit W3b-4.

**Der Status** (`shared/website/status.ts`): je Seite ein **eigener Wert** `website-status` in „Entwürfe“ – wie die Sperre, damit das
Speichern der Seite und der Status nicht um denselben Wert streiten (der Kopf der Seite wird bei jedem Speichern neu geschrieben).
**Kein Wert = Entwurf.** Zustände: `eingereicht` · `zurueck` (mit Anmerkung, höchstens 1000 Zeichen, und wer eingereicht hatte) ·
`loeschenAngefragt`; jeweils mit **wer** (Person-ID + Name) und **wann**. Der Status wird vor dem Schreiben frisch gelesen und danach
**nachgelesen** – ein `201` ist kein Beleg. Ein Status, der auf eine nicht mehr vorhandene Seite zeigt, wird ignoriert (`websiteAusWerten`)
und beim nächsten Setzen eines Status aufgeräumt; beim Löschen einer Seite geht der Status mit. Das Lesen der Website meldet den
Status-Wert **nicht** als Problem.

**Der Online-Stand** (`shared/website/freigabe.ts`, `onlineVergleich`): Die Kategorie „Veröffentlicht“ wird wie „Entwürfe“ gelesen (alle
Rollen dürfen das), und je Einheit (Seite, Menü, Einstellungen) wird die **Prüfsumme** (`stand` im Kopf) verglichen – nicht die Zeit:
Wer eine Seite speichert, ohne etwas zu ändern, macht sie nicht „geändert“.

| Lage                          | Etikett     | Bedeutung                                              |
| ----------------------------- | ----------- | ------------------------------------------------------ |
| nie veröffentlicht            | Entwurf     | gibt es nur in „Entwürfe“                              |
| online, unverändert           | Online      | dieselbe Prüfsumme                                     |
| geändert seit der Freigabe    | Geändert    | online steht noch die frühere Fassung                  |
| online, aber Entwurf gelöscht | (Freigaben) | „Online, Entwurf gelöscht“ – Leitung nimmt sie offline |

Ein Status hat immer Vorrang vor dem Etikett der Lage („Eingereicht“, „Zurück“, „Löschen angefragt“). Ist „Veröffentlicht“ nicht
lesbar, zeigt die Oberfläche **nichts** an („nichts Falsches sagen“); Einreichen geht trotzdem.

**Redakteur** (Reiter „Seiten“): Etikett an der Seite; **„Zur Prüfung einreichen“** – nur, wenn sie vom Online-Stand abweicht oder nie
online war und nicht schon eingereicht ist; nach „zurück“ steht die **Anmerkung** der Leitung als Band an der Seite, und die Seite
lässt sich erneut einreichen. **Ändern nach dem Einreichen ist erlaubt** (E-W24): Der Status bleibt „eingereicht“, die Leitung sieht und
gibt immer den **neuesten** Entwurf frei. Einreichen geht nicht, solange an der Seite etwas nicht gespeichert ist. **Löschen:** Statt
„Seite löschen“ steht in „Seite einstellen“ **„Löschen anfragen“** (E-W23) – die Seite bleibt unverändert, der Menüeintrag auch; die Leitung
entscheidet. Redakteure löschen nie selbst; „Seite löschen“ (samt Menüeintrag entfernen) gibt es nur für Leitung und Admin.
Im Reiter **Freigaben** sieht ein Redakteur **nur seine eigenen** eingereichten, zurückgegebenen und zum Löschen angefragten Seiten
– zum Ansehen, ohne Knöpfe. Der **Zähler** am Reiter zählt seine zurückgegebenen Seiten.

**Leitung und Admin** (Reiter „Freigaben“, `website/src/Freigaben.tsx`): links alles, was vom Online-Stand abweicht, **gruppiert in
dieser Reihenfolge:** Eingereicht (die älteste Bitte oben) · Löschen angefragt · Zurückgegeben · Änderungen (eigene geänderte oder
neue Seiten – auch **nicht eingereichte Entwürfe**, die vielleicht noch nicht fertig sind) · Menü und Aussehen (Menü, Einstellungen) ·
Nur noch online. Rechts die **Vorschau** mit dem echten Renderer (Computer | Handy) und die Knöpfe:

- **Freigeben** (eingereicht) / **Veröffentlichen** (alles andere), **Mit Anmerkung zurück** (nur eingereichte; die Anmerkung ist Pflicht).
- **Löschen angefragt:** **Löschen und offline nehmen** (mit Rückfrage; erst das Menü ohne die Seite, dann aus „Veröffentlicht“
  entfernen, dann der Entwurf samt Status) oder **Ablehnen** (nur der Status geht, die Seite bleibt).
- **Online, aber Entwurf gelöscht:** **Offline nehmen** (mit Rückfrage).
- **Alles freigeben** (mit Rückfrage): nacheinander **die eingereichten Seiten, das Menü und die Einstellungen** – Seiten zuerst, damit das
  Menü nie auf eine Seite zeigt, die noch nicht online ist. **Nicht eingereichte Entwürfe gehören bewusst nicht dazu** (sie hat noch
  niemand zur Prüfung gegeben). Es **bricht beim ersten Fehler ab** und sagt, wie viele schon online sind und wie viele nicht mehr versucht wurden.
  Das Menü warnt vor dem Veröffentlichen, wenn es auf Seiten verweist, die noch nicht online sind.

Der **Zähler am Reiter** „Freigaben“: Leitung = eingereichte Seiten + „Löschen angefragt“; Redakteur = seine zurückgegebenen Seiten.
Er wird beim Öffnen, beim Wechsel des Reiters und nach jeder Handlung neu gelesen.

**Wie Freigeben schreibt** (`gibFrei`): (1) „Entwürfe“ frisch lesen, den **Text** der Einheit zusammensetzen (nicht lesbar → Abbruch);
(2) mit dem Schema prüfen – **Ungültiges geht nie nach „Veröffentlicht“**; (3) mit **demselben Anschluss wie das Speichern**
(`einheitSpeichern`: neue Teile → nachlesen → Kopf → nachlesen → alte Teile weg) nach „Veröffentlicht“ schreiben; (4) „Veröffentlicht“
**nachlesen: derselbe `stand`, vollständig lesbar?** – sonst Fehler, nichts gilt als online; (5) **erst dann** den Status entfernen, und nur,
wenn der Entwurf sich inzwischen **nicht weitergeändert** hat (sonst bleibt „eingereicht“ und die Meldung sagt es – E-W24). Kann der Status
nach erfolgreicher Freigabe nicht entfernt werden, ist die Seite trotzdem online; die Meldung sagt, dass er geblieben ist, ein neuer
Versuch räumt auf.

**Fehlerzweige:** Netz, 5xx, Bremse → Fehler; **nichts wird als „online“ gemeldet, der Status bleibt**, ein neuer Versuch ist möglich.
`401`/`403` beim Schreiben (oder Lesen) von „Veröffentlicht“ → die klare Meldung „Dafür fehlt dir das Recht …“ (nicht „abgemeldet“).
Bricht eine Freigabe mitten im Schreiben ab (Teile geschrieben, Kopf nicht), **bleibt der alte Online-Stand gültig** (Schreibreihenfolge
des Speichers); der nächste Versuch nutzt oder räumt die liegengebliebenen Teile.

**Der Rahmen** (`website/src/App.tsx`) liest „Entwürfe“ und „Veröffentlicht“ zusammen für Liste und Zähler (`ladeFreigaben`) – beim
Öffnen, beim Wechsel des Reiters und nach jeder Handlung; die bisherigen Daten bleiben stehen, bis neue da sind.

**Offen / bewusst noch nicht:** Untergruppen und „Seite einem Bereich zuordnen“ (W3b-4: die Regel
`freigabeListe` und `darfFreigeben` sind die Stellen, an denen der Bereich ergänzt wird). Nimmt die Leitung eine Seite offline, bleibt der
**veröffentlichte Menüpunkt** bestehen, bis das Menü unter „Freigaben“ veröffentlicht wird (der Entwurf des Menüs ist schon ohne die Seite).

## Mails im Freigabe-Weg – Stand W3b-3

**Wer bekommt wann eine Mail?** (Bauplan E-W20, Alwins Entscheidung 23.11.2026)

| Was geschieht                                 | Mail an                                                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Redakteur **reicht eine Seite ein**           | die **Leitung** der Website-Gruppe – bei einer Seite einer Untergruppe deren Leitung **und** die der Website (W3b-4c) |
| Redakteur **fragt das Löschen an**            | wie beim Einreichen                                                                                                   |
| Leitung **gibt mit Anmerkung zurück**         | die Person, die **eingereicht** hatte (steht im Status) – die Mail nennt die Anmerkung                                |
| Leitung **gibt eine eingereichte Seite frei** | die Person, die **eingereicht** hatte („ist jetzt freigegeben“)                                                       |

- **Bei „Alles freigeben“ eine Mail je Person**, die alle ihre jetzt freigegebenen Seiten nennt – nicht eine je Seite.
- **Nie an sich selbst:** Wer handelt, wird aus den Empfängern genommen (die Leitung, die selbst eingereicht hat und selbst freigibt,
  bekommt nichts). Bleibt niemand übrig, gibt es **keine Mail und keinen Fehler**. Freigeben ohne Einreichenden (eine Änderung, die nie
  eingereicht war) und „Veröffentlichen“ von Menü und Einstellungen schicken nichts.
- **Der Text ist kurz mit Link:** Betreff z. B. `Website: „Jugendabend“ wartet auf Freigabe` / `… zurückgegeben` / `… ist freigegeben` /
  `… – Löschen angefragt`; im Text wer, welche Seite, beim Zurückgeben die Anmerkung, dazu ein Link auf die Erweiterung
  (`erweiterungsLink`, `ui/erweiterung/kuerzel.ts`). **Der Reiter „Freigaben“ hat keine eigene Adresse** (Reiter sind ein Zustand der
  Seite, nicht der Adresse) – der Link führt auf die Startseite der Erweiterung, der Text sagt, wo man den Reiter findet. Seitentitel,
  Namen und Anmerkung gehen durch `htmlText` (`shared/website/html.ts`); der Betreff ist reiner, einzeiliger Text.
- **Die Regeln stehen rein in `shared/website/mail.ts`** (Empfänger, Bündeln, Texte – getestet in `mail.test.ts`), das **Senden** in
  `website/src/mailVersand.ts`, der **Versand selbst** im gemeinsamen Baustein `ui/ct/mailSenden.ts` (derselbe wie im Anmelde-Tool:
  `sendEMailToPersonIds`, danach im ChurchTools-Protokoll nachgelesen).

**Wer ist „Leitung“?** Die Stufe je Rolle steht nur in den ChurchTools-Rechten, die nur ein Admin lesen kann – ein Redakteur, der
einreicht, könnte also nicht wissen, wen er benachrichtigt. Darum gibt es den **eigenen Wert `website-leitung`** in „Entwürfe“
(`shared/website/mailWerte.ts`): die Rollen-IDs mit Stufe Leitung. **Einziger Schreiber ist der Admin, wo er die Stufen festlegt**
(Einrichten und „Wer darf was“ – beide über `rechteSetzen` in `website/src/rechte.ts`), **nach** dem erfolgreichen Setzen und Nachlesen
der Rechte. Fehlt der Wert (bestehende Installationen), gilt dieselbe **Vorbelegung** wie in „Wer darf was“ (`vorschlag` in
`shared/website/rechte.ts`: Rollen mit Leiter-Kennzeichen). Ein leerer Wert ist eine echte Aussage („niemand“) und wird nicht durch die
Vorbelegung ersetzt. Empfänger sind die aktiven Mitglieder der Website-Gruppe mit einer dieser Rollen (Mitglieder samt Rollen der
eigenen Gruppe sind auch für Redakteure lesbar – gemessen W3b-0). Gelingt das Setzen der Rechte, aber nicht das Festhalten, sagt die
Meldung das („Die Rechte sind gesetzt. …“); ein zweites „Rechte setzen“ holt es nach. **W3b-4 (Untergruppen):** Seit W3b-4a gibt es den Wert
je Gruppe (der Wert der Website bleibt ohne `gruppe`); seit W3b-4c kommt die Leitung des Bereichs der Seite dazu (nächster Absatz).

**Mails je Bereich (W3b-4c, E-W29, Alwins Entscheidung 10.12.2026):** Gehört die Seite einer Untergruppe U (`bereich`), gehen Einreichen
und Löschen anfragen an die **Leitung von U und die Leitung der Website**. Erst werden beide Listen vereinigt, dann je Person einmal, dann
der Handelnde herausgenommen (`leitungVon` + `ohneMich` in `shared/website/mail.ts`; `leitungEmpfaenger` ist nur noch eine Hülle). Der Text
nennt dann den Bereich – z. B. „Spike hat die Seite „Jugendabend“ im Bereich „Website – Jugend“ zur Prüfung eingereicht.“ –, der Betreff
bleibt; Seiten ohne Bereich bekommen den Text wie bisher. Zurückgeben und Freigeben gehen weiter an den Einreichenden.

- **Leitung von U:** live gelesen wie bei der Website – Rollen von U (`GET /groups/{U}/roles`), Wert `website-leitung` mit `gruppe` = U
  (sonst Vorbelegung), Mitglieder von U.
- **Leitung der Website:** ein Redakteur, der nur in U ist, sieht die Mitglieder der Website-Gruppe nicht (CT liefert `200 []`, Messung
  W3b-4-0). Darum gibt es den **dritten eigenen Wert `website-empfaenger`** in „Entwürfe“: die **Personen-IDs** der Leitung der Website.
  **Schreiber:** wer die Website leitet (oder Admin), **beim Öffnen der Erweiterung** (`empfaengerNachziehen` in
  `website/src/mailVersand.ts`, aufgerufen aus `App.tsx`, einmal je Start, nebenher – der Start wartet nicht darauf, ein Fehler wird nie
  sichtbar). Die Leitung wird dabei live bestimmt (wie oben, **einschließlich** der öffnenden Person) und nur geschrieben, wenn es abweicht.
  **Nie nach einem Lesefehler** (Werte, Rollen, Mitglieder – vorübergehend ist nicht leer) und **nie bei leerer Mitgliederliste** (eine
  sichtbare Website-Gruppe hat Mitglieder; leer heißt „unsichtbar“). Fehlt der Wert, bekommt nur die Leitung von U die Mail – kein Fehler.
  Bei Seiten eines Bereichs kommt die Leitung der Website **immer** aus diesem Wert, auch wenn die handelnde Person sie live lesen könnte.
- **Absender-Gruppe (`group_id`, `mailGruppe`):** `sendEMailToPersonIds` nahm Empfänger an, die der Absender nicht sieht – gemessen aber
  nur mit `group_id` = einer Untergruppe, in der der Absender Mitglied ist (`l-w3b4-messung.cjs`). Darum sendet jede Mail im Freigabe-Weg
  (Einreichen, Löschen anfragen, Zurückgeben, Freigeben, Alles freigeben) mit einer Gruppe, in der der Handelnde Mitglied ist: Wer alle
  Seiten sieht → Website-Gruppe; sonst der Bereich der Seite (wenn er ihn sieht), sonst sein erster Bereich, sonst die Website-Gruppe. Bei
  „Alles freigeben“ zählt je Person der Bereich ihrer ersten Seite.
- **Offene Lücken (ungemessen):** (1) Ob ein Website-Redakteur, der **nicht** in U ist, Mitglieder und Rollen von U lesen darf. Liefert
  ChurchTools dort `[]`, bekommt nur die Leitung der Website die Mail. Ein echter Lesefehler (Netz, 5xx, 401/403) lässt die Planung
  scheitern → „nicht verschickt“ mit Grund; die Handlung selbst bleibt gültig. (2) Ob `sendEMailToPersonIds` mit `group_id` = Website
  einen Empfänger annimmt, der nicht in der Website-Gruppe ist (die Leitung von U) – gemessen ist nur der umgekehrte Fall (Absender in U,
  `group_id` = U). Beides prüft TF-WEBSITE-20, Schritt 4.

**Der Schalter** „Mails im Freigabe-Weg“ steht im Fenster **Einstellungen** (nur Leitung und Admin, E-W22), als Haken, und **wirkt
sofort**: eigener Wert `website-mail` in „Entwürfe“, **nicht** in der Einheit „Einstellungen“ (die geht erst über „Freigeben“ online).
**Kein Wert = an.** Er hat einen eigenen Speicher-Weg und eine eigene Meldung: Ein Fehler beim Schalter meldet die Einstellungen nie als
gescheitert und umgekehrt. Ist er aus, gibt es gar keinen Mail-Aufruf und keinen Hinweis.

**Ablauf und Hinweis:** Die Mail geht **erst, nachdem der Status geschrieben bzw. die Seite freigegeben und nachgelesen ist**. Scheitert
die Handlung, geht keine Mail. **Scheitert die Mail, gilt die Handlung trotzdem** – ein kurzer Hinweis unter der Werkzeugleiste bzw. in
der Meldung des Reiters „Freigaben“ nennt drei Ausgänge:

- **gesendet** – „Die Leitung ist per Mail benachrichtigt.“ (bzw. „Wer eingereicht hatte, …“);
- **nicht verschickt** (abgelehnt, kein Recht, gebremst, oder schon das Vorbereiten ist gescheitert) – mit Grund, und dass die Handlung
  trotzdem gilt;
- **unklar** (ChurchTools antwortet nicht, im Protokoll steht nichts) – „Ob die Mail … rausging, ist unklar. Bitte nicht noch einmal
  einreichen – die Leitung sieht die Seite auch im Reiter „Freigaben“.“ **Nichts wird automatisch wiederholt** (doppelte Mails).

**Rollen-Nummern (gemessen 23.11.2026):** Der Wert hält die `group_role`-IDs (z. B. 3290, daran hängen die Rechte), die Mitglieder
tragen die Rolle der Gruppenart (`groupTypeRoleId`, z. B. 16). `leitungsTypen` (`shared/website/mail.ts`) übersetzt über
`GET /groups/{id}/roles`, das beides je Zeile liefert. Die Mitgliederliste liefert **keine** Mail-Adressen (auch nicht dem Admin).
Weiß die Erweiterung die Adresse der Empfänger nicht (das ist der Normalfall), kann das Protokoll nicht nach der
Adresse durchsucht werden; dann bleibt „gesendet“ ohne Beleg (und bei fehlender Antwort „unklar“). **Das Mitlesen im Protokoll braucht
ein Recht, das nicht jeder hat** – ohne es gilt ebenfalls „gesendet, nicht belegt“.

## Wie die Daten im Speicher liegen

Alle Seiten, das Menü und die Einstellungen liegen in der Kategorie „Entwürfe“. **Ein Wert fasst höchstens 10.000 Zeichen**
(gemessen W0, 19.11.2026; Zeichen, nicht Bytes). Deshalb besteht jede **Einheit** (eine Seite, das Menü, die Einstellungen)
aus einem **Kopf** und **Teilen**:

- **Kopf** (`website-kopf`): Art der Einheit (`seite`, `menue`, `einstellungen`), ihre Kennung (bei Seiten die Seiten-ID, sonst
  fest `menue` / `einstellungen`), der **Stand** (Prüfsumme des Inhalts) und die Zeit der letzten Speicherung.
- **Teile** (`website-teil`): der Inhalt – der Text aus `shared/website/modell.ts` mit der Kennung `website:v1:` –, gepackt
  (deflate + Base64url) und in Stücke von höchstens 9.500 Zeichen geschnitten. Jeder Teil trägt Einheit, Kennung und denselben
  Stand wie der Kopf. Die Aufteilung ist dieselbe wie bei den Protokollen (`shared/ct/teile.ts`).

**Lesen:** die **ganze Kategorie mit einem Aufruf** (gemessen: 156 Werte in 81 ms, kein Blättern), daraus setzt die Erweiterung
alles zusammen. Zu einem Kopf gehören nur die Teile mit **seinem Stand** – ein halb abgebrochenes Speichern ist so nie sichtbar.
Was nicht passt (fremder oder beschädigter Wert, Teile fehlen, ein zweiter Kopf, ungültiger Inhalt, neuere Formatversion),
steht oben in der Seitenliste als Hinweis **„Mit manchen Daten stimmt etwas nicht“** – es wird **gemeldet, nie still verworfen
und nie gelöscht**.

**Schreiben** (Reihenfolge wie bei den Protokollen): neue Teile → nachlesen → Kopf umstellen → nachlesen → alte Teile löschen.
Bricht es unterwegs ab, zeigt der Kopf weiter auf einen vollständigen Stand; nur das Aufräumen darf scheitern (das nächste
Speichern räumt mit auf). Ein „201 Erstellt“ gilt nicht als Beleg: Jeder Schritt wird nachgelesen, sonst wirft die Erweiterung
einen Fehler.

**Vorübergehend ist nicht ungültig:** Ein Fehler beim Lesen (Netz, 502/503/504) zeigt „Erneut versuchen“ und verändert nichts;
ein Fehler beim Speichern lässt den bisherigen Stand unberührt, und das Fenster bleibt mit der Eingabe offen.

**Löschen einer Seite:** erst das Menü ohne ihren Eintrag speichern (falls sie im Menü steht), dann der Kopf der Seite, dann
ihre Teile. Bleiben Teile liegen, sind sie unschädlich („verwaist“).

**Gleichzeitiges Bearbeiten – die Sperre (W3a-2):** Der Speicher von ChurchTools kennt keine Versionen; speichern zwei Personen
dieselbe Seite gleichzeitig, gewinnt die spätere. Deshalb gilt je Seite: **eine Person bearbeitet, alle anderen sehen zu.**

- Die Regel (`sperreLage`, zehn Minuten ohne Lebenszeichen = verlassen, dieselbe Person in zwei Fenstern sperrt sich selbst) ist
  die der Protokolle und steht in `shared/ct/sperre.ts`.
- **Wo sie liegt:** als eigener Wert je Seite (`website-sperre`, `shared/website/sperre.ts`) in der Kategorie „Entwürfe“ – nicht
  im Kopf der Seite wie bei den Protokollen. Der Kopf wird bei **jedem Speichern** neu geschrieben; ein Lebenszeichen, das im
  selben Wert läge, würde mit diesem Schreiben um den Wert streiten (das spätere gewinnt, das andere ist still weg). Der eigene
  Wert hat genau einen Schreiber. Freigegeben wird, indem `sperre` auf `null` gesetzt wird; wird eine Seite gelöscht, geht ihr
  Sperr-Wert mit. Das Lesen der Website kennt die Werte und meldet sie nicht als Problem.
- **Genommen** wird die Sperre beim ersten Handgriff (nicht schon beim Ansehen), **erneuert** jede Minute und unmittelbar vor
  **jedem** Speichern, **freigegeben** beim Verlassen der Seite (so gut es geht – sonst verfällt sie nach zehn Minuten).
  Immer erst frisch lesen und prüfen, danach nachlesen (zwei fast gleichzeitige Nehmer: wessen Wert nachher dasteht, gewinnt).
- **Fremd gesperrt:** Hinweis „Gerade bearbeitet von <Name>“, nur ansehen (keine Bearbeiten-Ebene, „Seite einstellen“ gesperrt),
  „Erneut prüfen“.
- **Hat jemand die Seite inzwischen geändert** (etwa weil die eigene Sperre verfallen war), wird **nicht darüber geschrieben**:
  Der Hinweis bietet „Neu laden“ an (die eigenen, nicht gespeicherten Änderungen gehen dann bewusst verloren).
- Nicht gesperrt ist das **Menü**: Die Reihenfolge ändert man in „Seite einstellen“, gespeichert wird es zusammen mit der Seite;
  zwei Personen, die zugleich das Menü ändern (an verschiedenen Seiten), könnten sich überschreiben – die Menü-Sperre kommt,
  wenn das in der Praxis vorkommt.

**Drei weitere eigene Werte (W3b-3, W3b-4c):** `website-leitung` (welche Rollen die Leitung sind), `website-mail` (der Schalter für die
Mails) und `website-empfaenger` (die Personen-IDs der Leitung der Website, W3b-4c) – je ein Wert in „Entwürfe“, je ein Schreiber, vorher
frisch lesen, nachher nachlesen (`shared/website/mailWerte.ts`). Beschädigt gilt wie fehlend und wird – wie ein beschädigter Status –
gemeldet, nie gelöscht. Das Lesen der Website überspringt alle drei (wie Status und Sperre); siehe „Mails im Freigabe-Weg“.

**Der eine Anschluss:** Alles, was die Erweiterung vom Speicher von ChurchTools braucht, steht in
`shared/website/speicher.ts` (und dort über `shared/ct/modulDaten.ts`). Ändert ChurchTools die Ablage (Dev-Plattform, Bauplan
§5), ist es genau diese Datei.

## Die Oberfläche

- **Reiter:** Seiten | Aussehen | Freigaben (am Computer oben, am Handy unten), „Freigaben“ mit Zähler (siehe „Freigabe“).
  **Redakteure** sehen nur Seiten und Freigaben (kein Aussehen, kein Reiter „Einstellungen“).
- **Seiten:** links die Liste („Im Menü“ in der Reihenfolge des Menüs, „Weitere Seiten“; die Startseite ist markiert), rechts
  die **Vorschau** mit dem Umschalter **Computer | Handy** (390 px).
- **Neue Seite** (grüner Knopf unter der Seitenliste, am Handy das runde grüne Plus unten rechts): Titel eingeben; der Pfad (die Adresse) entsteht daraus (Umlaute ausgeschrieben, bei Streit `-2`). Die Seite
  ist leer.
- **Seite löschen:** steht im Fenster „Seite einstellen“ (nur Leitung und Admin); mit Rückfrage, steht sie im Menü, wird der Menüpunkt mit
  entfernt. Eine Seite, die schon online steht, bleibt dort, bis sie unter „Freigaben“ offline genommen wird. **Redakteure** sehen dort
  „Löschen anfragen“ (siehe „Freigabe“).
- **Startseite anlegen:** Hat die Website keine Startseite, steht ein Hinweis mit dem Knopf „Startseite anlegen“ (Vorlage
  `start-schriftzug`). Angelegt wird **nie von selbst**.
- Demo ohne ChurchTools (nur beim Entwickeln): `npm run dev -w website`, dann `…/ccm/website/?demo` (Fälle: siehe
  `website/src/demo.ts`; u. a. `?demo=seiten` zum Durchspielen des Bearbeitens, `?demo=gesperrt` – jemand anderes bearbeitet die
  Startseite –, `?demo=wackelt` – das erste Speichern scheitert vorübergehend; Rollen seit W3b-1: `?demo=redakteur` (mit einer zurückgegebenen Seite), `?demo=leitung` (mit zwei eingereichten Seiten und einer
  Löschen-Anfrage, Zähler 3),
  `?demo=leitung-ohne-rechte`, `?demo=rechte-leer`, `?demo=rechte-abweicht` – die Admin-Ansicht zeigt `?demo=seiten`). Im Demo-Modus geht **keine** Anfrage ins Netz:
  `fetch` wird ersetzt, was unbekannt ist, bekommt 404 und eine Warnung (`website/src/demo.test.ts`).

### Bearbeiten in der Vorschau (W3a-2, neu gestaltet in W3c-1)

Die Vorschau ist zugleich die Arbeitsfläche. **Am Computer** (W3c-1) liegt alles Bedienbare in **einer Schicht über der Seite**
und erscheint nur, wo die Maus ist – nie über Text und nie übereinander:

- **Abschnitt-Leiste** auf der Oberkante des Abschnitts (rechts am Inhaltsrand): Griff · Gestalten · kopieren · löschen. Der **Griff**
  verschiebt den Abschnitt durch **Ziehen** (siehe „Ziehen“), mit den **Pfeiltasten hoch/runter** am fokussierten Griff eine Stelle weiter.
  (Die Knöpfe „nach oben/unten“ gibt es am Computer nicht mehr; am **Handy** bleiben sie, dort gibt es kein Ziehen.)
- **Baustein-Leiste** (nur eine, hell): der **Griff** verschiebt den Baustein, der **Stift** öffnet das bisherige Fenster des Bausteins. Für
  „Eigenes HTML“ gibt es die Leiste – und damit den Griff – nur für die Leitung. Text-Bausteine tippt man direkt (siehe unten);
  alle anderen öffnen mit einem Klick auf den Baustein das Fenster.
- **Abstand-Pille** unten mittig („Abstand oben & unten: Normal“): **senkrecht ziehen** rastet auf Kein · Klein · Normal · Groß ein (siehe „Maße ziehen“),
  ein **Klick** ohne Ziehen öffnet das Fenster „Gestalten“.
- **Spalten-Griff** mittig in der Lücke zwischen zwei Spalten (nur am Abschnitt unter der Maus, nur wenn die Spalten nebeneinander stehen): siehe „Maße ziehen“.
- **Abschnitt einfügen** an der Grenze zwischen zwei Abschnitten (und auf einer leeren Seite), **+** in einer Lücke zwischen Bausteinen und
  **Baustein hinzufügen** in einer leeren Spalte öffnen das bisherige Hinzufügen.
- **Ziehen (W3c-2).** Den Griff greifen und ziehen (erst ab 4 px, sonst ist es ein Klick). Eine **Einfügelinie** zeigt die Stelle, vor der
  etwas landet; ein **Geist** neben dem Zeiger nennt „Typ: Anfang des Texts“; beim Baustein ist die **Zielspalte gestrichelt** markiert (auch
  eine leere Spalte ist ein Ziel), die Quelle ist abgeblendet. Am oberen und unteren Rand scrollt die Seite von selbst. **Esc** bricht ab
  (der Griff nimmt dazu den Fokus ins `iframe`). Beim Loslassen geht **eine** Nachricht `verschieben` raus. Die Rechnung dahinter steht
  an **einer** Stelle, `shared/website/bearbeiten.ts`: `abschnittVerschiebenNach(seite, von, nach)` und `bausteinVerschieben(seite, von, nach)`
  (`von` = wo er steht, `nach` = eine **Stelle** vor dem Herausnehmen gezählt: 0 … Anzahl; Baustein: `{ i, j, k }`, `k` = vor welchem Baustein der
  Zielspalte, bei einer leeren Spalte 0). Die Stelle direkt über und unter dem Element lässt es, wo es ist; ungültige Stellen ändern nichts.
  `abschnittVerschieben(hoch/runter)` rechnet darüber (`nach = i − 1` / `i + 2`). Nach dem Verschieben zeichnet die Vorschau neu – der Fokus am
  Griff geht dabei verloren; für die nächste Pfeiltaste muss man den Griff neu fokussieren.
- **Maße ziehen (W3c-3).** _Spaltenbreite:_ Der Griff rastet **nur** auf Aufteilungen mit **derselben Spaltenzahl** ein – die Liste `AUFTEILUNGEN`, gruppiert
  nach `spaltenAnzahl` (heute bei zwei Spalten `1-1`, `2-1`, `1-2`; bei drei und vier Spalten gibt es je nur eine, dort ist der Griff **gedämpft**, ohne Ziehen, mit
  kurzem Hinweis „nur eine Aufteilung – die Spaltenzahl änderst du über Gestalten“). Die **Anteile stehen im Namen** (`2-1` → 2/3 : 1/3); es gibt keine zweite Liste.
  Beim Ziehen zeigen **gestrichelte Rastlinien** die Aufteilungen (die gewählte durchgezogen), ein **Chip** „Aufteilung 2 : 1“ folgt dem Zeiger, die Spalten folgen live
  (`grid-template-columns`). **Esc** bricht ab; beim Loslassen geht **eine** Nachricht `aufteilung` raus – nichts, wenn es dieselbe Aufteilung bleibt. Da die Spaltenzahl gleich
  bleibt, geht kein Baustein verloren. _Abstand:_ Die Pille rastet beim senkrechten Ziehen (nach unten = mehr) auf die Stufen `kein/klein/normal/gross` des Schemas ein. Die
  **Pixelhöhe jeder Stufe wird am echten Stylesheet gemessen** (`K.stufenMessen`: je Stufe ein unsichtbarer Probe-Abschnitt mit den echten Klassen, gelesen wird der obere
  Innenabstand; bei jedem Ziehen neu, denn die Werte hängen an der Fensterbreite). Zwei **gestreifte Bänder** oben und unten zeigen die Abstandshöhe (hell gesäumt, auch auf Petrol
  und anderen dunklen Flächen sichtbar), der Chip nennt „Abstand oben und unten: Groß“ – **das Modell hat einen Abstand für oben und unten**. Erst ab 4 px ist es ein Zug; ein Klick
  öffnet „Gestalten“. Pfeil links/rechts am Spalten-Griff (nächste Aufteilung) und Pfeil hoch/runter an der Pille (eine Stufe) tun dasselbe mit der Tastatur. Die Rastung rechnet im
  Kern (`ebene.kern.txt`: `aufteilungRasten`, `abstandRasten`, `spaltenLage`, `teilerX`, `zeigerAnteil` – mit Tests); das Skript zeigt und sendet nur. Die Vorschau bleibt nach dem
  Loslassen stehen, bis sie neu gezeichnet wird; kommt keine neue Zeichnung (die Erweiterung hat die Änderung nicht übernommen), stellt die Ebene nach 2,5 s den Stand davor her.
  Beide Änderungen sind ein Schritt für Rückgängig/Wiederholen. **Redakteure dürfen beides** (Seiten-Maße, kein Aussehen der ganzen Website); fremd gesperrt gibt es keine Ebene und
  damit keine Griffe; am Handy bleibt es beim Fenster „Gestalten“. Der Spalten-Griff steht in der Rangordnung der Kollisionsregel an Stelle 3.
- **Rückgängig und Wiederholen (W3c-2).** Zwei stille Knöpfe ↶ ↷ in der Kopfzeile der Seite (nur Computer-Ansicht) und **Strg/Cmd+Z**,
  **Umschalt+Strg/Cmd+Z** (auch Strg+Y), solange **kein Textfeld offen ist** (im offenen Feld gilt der Verlauf des Feldes, siehe unten). Ein Schritt
  ist „Seite vorher, Seite nachher“ (`website/src/seitenVerlauf.ts`, rein): Verschieben, Einfügen, Kopieren, Löschen, übernommener getippter Text
  und ein Fenster mit „Fertig“. Rückgängig/Wiederholen laufen wie jede Änderung durch Sperre, Schema und Speicherschlange. Der Verlauf gilt **nur
  für die offene Seite und diese Sitzung** (beim Seitenwechsel leer), hält höchstens 100 Schritte und wird **geleert**, wenn der gespeicherte Stand
  ersetzt wird (Neu laden, „Bearbeitung übernehmen“) oder man mit „Seite einstellen“ Titel/Adresse/Menü ändert (die gehen nicht zurück).
  **Nichts Fremdes überschreiben:** Rückgängig geht nur, wenn die Seite genau so aussieht wie nach dem Schritt; sonst Hinweis, Verlauf weg. Hat
  jemand anderes inzwischen gespeichert, weist das Speichern selbst ab (Band „Neu laden“) – es wird nicht darüber geschrieben. Tasten im `iframe`
  meldet die Ebene als `rueckgaengig` / `wiederholen`.
- **Kollisionsregel** (`website/src/ebene.kern.txt`, `K.ordne`, mit Tests): Rangordnung Baustein-Leiste > Abschnitt-Leiste > Spalten-Griff > „+ Abschnitt“ >
  „+“ zwischen Bausteinen > Abstand-Pille. Jedes Element nennt Wunschplätze; genommen wird der erste, der weder eine Textzeile noch ein Bild
  noch einen Knopf noch ein höher eingestuftes Element berührt (und nicht unter dem festen Seitenkopf liegt). Geht keiner, weicht ein
  niedrigeres Element aus oder wird ausgeblendet; die beiden Leisten nehmen als Notlösung den Platz mit der geringsten Überdeckung, damit man
  sie immer erreicht. Die Farben sind fest (hell mit Rand und Schatten) – egal wie die Website aussieht.
- **Am Handy** (Ansicht „Handy“) gibt es nur die Abschnitt-Leiste und **Abschnitt einfügen**; ein Tippen auf einen Baustein öffnet das Fenster.
  Direktes Tippen im Text und die Baustein-Leiste gibt es nur am Computer (ein Hinweis über der Vorschau sagt es).
- **Fremd gesperrt** (jemand anderes bearbeitet die Seite): keine Schicht, nur ansehen. **Redakteure** haben keine Leiste und keinen Stift für
  „Eigenes HTML“ (`darfEigenesHtml`).

**Text direkt tippen (W3c-1).** Klick auf eine Überschrift, Akzentzeile, einen Text (auch in Bild+Text) oder eine Knopf-Beschriftung: Das Feld
bekommt einen blauen Ring und lässt sich schreiben.

- **Markieren** zeigt eine kleine Leiste: **F** fett · **K** kursiv · **Link** · **Liste** · **H** Zwischenüberschrift (`###`). Beim Link fragt ein
  Feld nach der Adresse; die Erweiterung prüft sie mit der echten Regel (`istLinkAdresse`, dieselbe wie beim Rendern) und antwortet dem iframe –
  nicht erlaubt → Hinweis im Feld, kein Link. (Das Link-Feld ist **kein** `<form>`: im abgeschotteten iframe ohne `allow-forms` käme nie ein
  „submit“.) Tastenkürzel für Fett/Kursiv gehen denselben Weg.
- **Esc** bricht ab (der alte Text steht wieder da). **Klick daneben** übernimmt; bei Überschrift, Akzentzeile und Knopf auch die
  **Eingabetaste**, im Text **Strg/Cmd+Eingabe** (die Eingabetaste macht dort einen neuen Absatz, Umschalt+Eingabe einen Zeilenumbruch). Ein Klick in
  ein anderes Textfeld übernimmt das alte und tippt dort gleich weiter. **Unverändert** → nichts wird gesendet, nichts gespeichert.
- **Während des Tippens wird nicht neu gezeichnet** (auch nicht, wenn sich die Seite inzwischen ändert – sie wird danach nachgezogen). Nach dem
  Übernehmen zeichnet die Vorschau immer neu: Was dort steht, ist das, was gespeichert wird.
- **Eingefügtes ist immer reiner Text**, einzeilig in Überschrift, Akzentzeile und Knopf, im Text Leerzeile = neuer Absatz.
- **Rückgängig/Wiederholen** (Strg/Cmd+Z, Umschalt+Strg/Cmd+Z, Strg+Y) gelten im Text mit Auszeichnung über einen **eigenen Verlauf**
  (Änderungen am DOM durch die Leiste zerstören den des Browsers; der Browser meldet „Wiederholen“ sonst nie). In den einzeiligen Feldern gilt der
  Verlauf des Browsers.
- **Ohne `execCommand`:** Das bearbeitete DOM wird in Blöcke gelesen (`p`, Zwischenüberschrift, Listenpunkte; Läufe mit fett/kursiv/Link), die
  Rechenschritte (fett umschalten, Link, Liste, Eingabe, Einfügen) laufen auf diesem Modell (`ebene.kern.txt`), danach wird neu gezeichnet und
  die Auswahl wieder eingestellt. Dasselbe Modell ist die Nachricht an die Erweiterung (`bloecke`).
- **Speichern wie jede Änderung:** `textUebernehmen` (`website/src/textAenderung.ts`) baut die neue Seite, `seitePruefen` prüft das Schema (zu
  lang, leere Überschrift → nicht übernommen, ruhiger Hinweis „Das geht so nicht“, die Vorschau zeigt wieder den gespeicherten Text), dann die
  Schlange. Scheitert das Speichern, steht „Nicht gespeichert“ mit „Erneut versuchen“ – der Text bleibt in der Vorschau. Die **Sperre** wird schon
  beim ersten Tippen genommen.

**Markdown und Escape (W3c-1).** Der Text der Bausteine „Text“ und „Bild und Text“ ist Markdown (`shared/website/markdown.ts`). Ein **Backslash** macht
das folgende Zeichen zum Zeichen: `\*`, `\_`, `\[`, `\]`, `\(`, `\)`, `\\`, `\#` überall, am Anfang einer Zeile auch `\-` und `1\.` (sonst wären sie Liste).
`***text***` ist fett und kursiv. Ein Backslash vor einem anderen Zeichen bleibt, wie er ist – vorhandene Texte rendern unverändert
(`shared/website/markdown.golden.json`, aus dem Stand vor dem Escape erzeugt). Der **Rückweg** vom getippten Text (`markdownAusBloecken`)
setzt die Backslashes, wo sie nötig sind, **an derselben Stelle** wie der Leser (eine Datei, eine Regel). Davor prüft `formatierungEindeutig`, ob
sich die Formatierung eindeutig schreiben lässt (zwei ausgezeichnete Stücke ohne Leerzeichen dazwischen – zum Beispiel kursiv direkt vor fett –
lassen sich nicht schreiben), danach `markdownSichtbarerText`, ob das Markdown genau den getippten Text zeigt; sonst wird **nichts**
übernommen. Im Fenster „Baustein bearbeiten“ (Markdown von Hand) gilt dieselbe Regel.

Alle Fenster sind die gewohnten Fenster der Erweiterungen (`Sheet`, mittig):

| Fenster             | Inhalt                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Abschnitt einfügen  | die Vorlagen als Kacheln mit Schema-Bild; „Eigenes HTML“ nur mit dem Recht                                                                                      |
| Abschnitt gestalten | Hintergrund (Hell, Sanft, Hauptfarbe, Akzent, eigene Farbe, Foto mit Abdunkeln), Spalten, Abstand, Breite, Höhe, Ausrichtung, senkrecht, Textfarbe, Sprungmarke |
| Baustein bearbeiten | Felder je Art (alle 15); Entfernen (fragt nach), Abbrechen, Fertig                                                                                              |
| Baustein hinzufügen | die Arten zur Auswahl; der neue Baustein ist ein Platzhalter (`neuerBaustein`, dieselben Erzeuger wie die Vorlagen) und öffnet sich gleich zum Bearbeiten       |
| Seite einstellen    | Titel, Adresse (die Startseite hat immer „/“), Beschreibung, „Im Menü zeigen“, Reihenfolge im Menü, Seite löschen                                               |

- **Änderungen sieht man sofort** in der Vorschau; **„Abbrechen“ stellt den Stand vor dem Öffnen wieder her** (auch X). Erst
  „Fertig“ prüft und speichert. Leistenaktionen (verschieben, kopieren, einfügen, löschen) und direkt getippter Text speichern gleich.
- **Weniger Spalten:** Die Inhalte der wegfallenden Spalten wandern hinten in die letzte – nie geht ein Baustein verloren
  (`aufteilungAendern`, getestet für jede Aufteilung in jede andere).
- **Bilder** wählt man seit W4-2a im Fenster „Bild wählen“ (Bildablage, „Hochladen“, bei der Galerie mehrere auf einmal); „Keine Beschreibung“ schreibt einen leeren Alternativtext.
  **Seit W4-2b ist die Bildbeschreibung Pflicht** (E-W35): Solange bei einem Bild (Bild, Bild + Text, jedes Galerie-Bild) die Beschreibung leer ist oder noch der Vorlagen-Text „Bildbeschreibung“ dasteht – und der Haken
  „Keine Beschreibung“ fehlt – oder ein Bild noch das Platzhalter-Bild zeigt, sind **„Zur Prüfung einreichen“ und jedes Veröffentlichen/Freigeben gesperrt**; ein Hinweis nennt die Stellen (Abschnitt, Baustein, bei der Galerie „Bild n“).
  Hintergrundbilder zählen nie. **Speichern geht immer**, schon Online-Gestelltes wird nicht angerührt. Die Regel steht in `shared/website/bildPflicht.ts`; gesperrt wird an den zwei Stellen, über die jede Seite nach „Eingereicht“ bzw.
  „Veröffentlicht“ kommt (`statusSetzen`, `gibFrei` – Editor, Reiter „Freigaben“ und „Alles freigeben“ laufen darüber); die Oberfläche zeigt denselben Hinweis. „Alles freigeben“ lässt solche Seiten draußen und nennt sie.
  **Bilder löschen** (E-W34) kann nur die Leitung der Website, im Fenster „Bild wählen“ (unten links, bei genau einem gewählten Bild): Ein Bild lässt sich erst löschen, wenn es **nirgends** benutzt wird – gezählt werden alle Seiten
  der Entwürfe **und jeder Veröffentlicht-Kategorie** (auch Untergruppen), Bild, Bild + Text, Galerie, Abschnitt- und Spalten-Hintergrund und das Logo (`shared/website/bildBenutzung.ts`). Lässt sich etwas davon nicht lesen (Lesefehler, kein
  Leserecht, eine unlesbare oder ungültige Seite), heißt das „unklar“ und das Löschen bleibt gesperrt. Beim Löschen wird die Benutzung **noch einmal frisch gelesen**, dann `DELETE /files/<dateiId>`, danach die Liste neu gelesen – erst wenn das Bild
  dort fehlt, gilt es als gelöscht (`ablageBildLoeschen`). Beim Baustein „Termine“ kommt die
  Kalenderliste aus ChurchTools (`GET /calendars`, dieselbe wie bei den Ablaufvorlagen); geht das nicht, bleibt die Eingabe der
  Nummern. Ob ChurchTools dort nur öffentliche Kalender liefert, ist **nicht gemessen** – der Hinweis im Fenster sagt, dass auf
  der Website nur Termine aus öffentlichen Kalendern erscheinen.
- **Geprüft wird vor jedem Speichern** mit dem Schema (`seitePruefen`: Schema, doppelte Adressen, Kennungen und Sprungmarken);
  ungültig → die Meldung steht im Fenster, nichts wird gespeichert. Links auf Seiten oder Sprungmarken, die es nicht (mehr) gibt,
  blockieren **nicht** (das zeigt später die Freigabe). Als letzte Sicherung prüft auch `seiteSpeichern` mit dem Schema.
- **Speichern** (`shared/website/schlange.ts`): **nie zwei Speicherungen gleichzeitig**; kommt während einer Speicherung eine neue
  Änderung, geht danach nur der neueste Stand hinaus. Oben steht „Speichert … / Gespeichert / Nicht gespeichert“. **Ein
  vorübergehender Fehler zerstört nichts:** Die Änderung bleibt in der Vorschau, „Erneut versuchen“ schickt denselben Stand noch
  einmal, kein Neuladen. Solange etwas nicht gespeichert ist, lässt sich keine andere Seite wählen, und der Browser warnt vor dem
  Schließen des Tabs.

### Vorschau und Sicherheit

Die Vorschau ist ein `iframe` mit `srcdoc` und **`sandbox="allow-scripts"` – ohne `allow-same-origin`**. Der Baustein „Eigenes
HTML“ (nur für die Leitung) bringt fremden Code mit; in dieser Sandbox hat er einen eigenen, leeren Ursprung und kommt weder an
ChurchTools noch an die Sitzung noch an die Erweiterung (`website/src/Vorschau.test.tsx` prüft das Attribut). Folgen:

- Das **Stylesheet** (`shared/website/website.css`) steht als `<style>` im Dokument (`stylesheetText` im Renderer; der Bau
  gibt weiter ein `<link>` aus). Ein `<link>` auf eine `data:`-Adresse blockiert ChurchTools (siehe unten).
- Die Vorschau bekommt **kein Seiten-Skript** (`skriptAdresse` fehlt, es steht kein `<script src>` im Dokument).
- **Schriften** kommen als `data:`-Adresse ins Dokument (s. „Aussehen“, auch die eigenen seit W4-3b); bis eine Datei geladen ist gilt die
  Ersatzschrift.
- **Bilder** aus der Ablage erscheinen in echt; ohne Auswahl bleibt das neutrale Platzhalter-Bild.
- Termine, Beiträge, Slider, Livestream und Gruppen sind in der Vorschau leer – der Renderer zeigt seine Leer-Hinweise.
- Links auf andere Seiten führen in der Vorschau nirgendwohin; mit der Bearbeiten-Ebene tut auch ein Klick auf einen Link und das
  Abschicken eines Formulars nichts.

**Content-Security-Policy von ChurchTools (gemessen 20.11.2026, Test-Instanz, ChurchTools 3.138.x, Seite `/ccm/website/`).**
Das `iframe` mit `srcdoc` **erbt** die Policy der ChurchTools-Seite:

```
default-src 'self'; script-src 'self' js.stripe.com 'nonce-…' 'unsafe-eval'; style-src 'self' 'unsafe-inline' *.dev.churchtools.website;
font-src 'self' *.dev.churchtools.website data:; img-src * data: blob: *.church.tools; media-src 'self' https:; child-src * data;
connect-src *; object-src 'self' www.youtube.com; frame-ancestors 'self'
```

| Im iframe                                             | Ergebnis                                     |
| ----------------------------------------------------- | -------------------------------------------- |
| `<link rel=stylesheet href="data:text/css,…">`        | **blockiert** (die Vorschau war ungestaltet) |
| `<style>…</style>` im Dokument                        | wirkt                                        |
| `<script>` inline ohne Nonce, `<script src="data:…">` | **blockiert**                                |
| `<script nonce="…">` mit der Nonce der Seite          | läuft                                        |

Folgen:

- **Stylesheet** als `<style>` (s. o.). **Ebene:** Die Erweiterung liest die Nonce zur Laufzeit (`seitenNonce()` in `ebene.ts`:
  Eigenschaft `.nonce` von `script[nonce]`, das Attribut ist im DOM leer; sie wechselt bei jedem Laden der Seite), prüft sie
  (`^[A-Za-z0-9+/=_-]{8,200}$`) und setzt sie auf `<script>` und `<style>` der Ebene. Ohne Nonce (Demo, Entwicklung) bleibt das
  Attribut weg.
- **Kein stiller Ausfall:** Die Ebene meldet sich nach dem Laden per `postMessage` („bereit“). Bleibt das binnen 2 s aus, zeigt die
  Erweiterung über der Vorschau „Bearbeiten in der Vorschau ist gerade nicht möglich …“ und schreibt eine `console.warn`-Zeile.
- **„Eigenes HTML“:** Skripte darin laufen in der Vorschau in ChurchTools **nicht** (sie haben keine Nonce) – auf der echten
  Website schon. Das Baustein-Fenster sagt es dazu.
- **Schriften (W3a-3):** als `data:`-Adresse einbinden – `font-src` erlaubt `data:` (am 20.11.2026 gemessen, umgesetzt in
  W3a-3a). **Bilder:** `img-src *` erlaubt `data:`,
  `blob:` und Adressen im ganzen Netz – unkritisch.

**Nachrichten aus der Vorschau (W3a-2, W3c-1).** Die Bedien-Schicht (`website/src/ebene.css`, `ebene.kern.txt`, `ebene.skript.txt`) läuft
im selben `iframe` und meldet per `postMessage`, was angeklickt wurde – **als Zahlen** (Abschnitt, Spalte, Baustein in der Reihenfolge
der Seite); nur beim Text direkt tippen kommt auch der getippte Text mit (Punkt 5). Weil der Baustein „Eigenes HTML“ im selben `iframe` läuft und Nachrichten **fälschen** könnte, gilt:

1. Die Erweiterung nimmt **nur** Nachrichten an, deren `event.source` genau dieses `iframe` ist (`Vorschau.tsx`).
2. Die Form wird geprüft (`nachricht.ts`, zod): bekannte Art, nur ganze Zahlen; **nichts** außer diesen Zahlen wird übernommen.
3. Die Zahlen werden gegen die Seite geprüft: Einen Abschnitt, den es nicht gibt, gibt es nicht.
4. Eine Nachricht löst nie mehr aus als ein Klick: ein Fenster öffnen, verschieben, kopieren, einen Schritt zurück. **Löschen fragt immer erst nach.**
   **`verschieben`** (W3c-2) trägt nur Zahlen: `art: 'abschnitt'` mit `von`/`nach` als Zahl, oder `art: 'baustein'` mit `von`/`nach` als `{ i, j, k }`
   (keine fremden Felder). Beide Stellen müssen es auf der Seite geben (`abschnittDa`, `bausteinDa`, `einfuegeStelleDa`, `bausteinStelleDa`), sonst ist
   es keine Nachricht. Die Seitenarbeit verweigert zusätzlich das Verschieben von „Eigenes HTML“ ohne das Recht (auch bei einer gefälschten
   Nachricht). `hoch` und `runter` gibt es nicht mehr. `rueckgaengig` / `wiederholen` tragen nichts.
   **`aufteilung`** und **`abstand`** (W3c-3) tragen eine Zahl (Abschnitt) und einen **Namen aus den Listen des Modells** (`AUFTEILUNGEN`, die Stufen aus `gestaltungSchema`; keine
   fremden Felder). Der Abschnitt muss es geben, und eine Aufteilung muss **dieselbe Spaltenzahl** haben wie der Abschnitt (`aufteilungGleicheSpalten`) – sonst ist es keine
   Nachricht. Die Seitenarbeit prüft es nach dem Warten auf die Sperre noch einmal (`aufteilungZiehen`) und ändert den Abstand über `gestaltungAendern`, dieselbe Regel wie das Fenster „Gestalten“.
5. **Die eine Ausnahme: der getippte Text** (`text`). Er kommt nur an, wenn (a) die Stelle ein tippbares Feld ist (`textFeldGueltig`: Überschrift,
   Akzentzeile, Text, Bild+Text, Knopf-Beschriftung – nie „Eigenes HTML“), (b) die Form stimmt (feste Läufe aus Text, Fett, Kursiv, Link, nichts
   sonst, Längen begrenzt), (c) **jede Link-Adresse die echte Regel besteht** (sonst ist die ganze Nachricht ungültig) und (d) dasselbe Feld
   vorher als „wird getippt“ gemeldet wurde (nur einmal gültig). Der Text geht danach durch Schema und Schlange wie jede Änderung. Das schützt
   **nicht** vor dem Baustein „Eigenes HTML“ (der könnte „tippen“ und „text“ fälschen) – sein Spielraum ist aber nur, Text in einem Textfeld zu
   ändern, und das kann die Leitung, die ihn gebaut hat, ohnehin.

Die Schicht wird **nur** in die Vorschau gehängt (`vorschauHtml(…, { scroll, … })`), nie in den Bau; der Renderer hat dafür keinen
Sonderweg (kein `data-w-id`: die Ebene findet Abschnitte, Spalten und Bausteine an der Reihenfolge im Dokument). Skript und Kern liegen
als Textdateien (`.txt`), weil die Prüfung des Repos (`eslint .`) TypeScript liest und kein Fremdskript für das `iframe`; die Tests
spielen sie im Dokument der Testumgebung nach (`ebene.testutil.ts`).

## Aussehen (W3a-3a)

Der Reiter **Aussehen** (`website/src/Aussehen.tsx`) stellt die Einstellungen ein, die für die ganze Website gelten: **Farben**
(Hauptfarbe, Hauptfarbe dunkel, Akzent, Hintergrund, Sanft, Text – Farbwähler und Hex-Feld, in dem die geltende Farbe als Platzhalter steht, solange nichts gesetzt ist; nur gültige Werte werden übernommen;
ist „Hauptfarbe dunkel“ leer, wird sie aus der Hauptfarbe abgeleitet), **Schriften** (Text, Überschriften, Handschrift-Zeile aus
der festen Liste `shared/website/schriften.ts` oder eine **eigene Schrift**, seit W4-3b, siehe unten), das **Logo** (seit W4-3a wählbar, siehe unten) und **Eigenes CSS**
(bis 20.000 Zeichen). Rechts die Vorschau der Startseite, eine andere Seite ist wählbar. Die Regeln dazu stehen rein und getestet
in `shared/website/aussehen.ts`.

- **Logo (W4-3a):** Die Karte „Logo“ (`website/src/LogoKarte.tsx`) zeigt ohne Logo „Noch kein Logo“ und den Namen der Gemeinde („Oben steht jetzt:“) – so
  rendert es `render.ts` –, mit Logo die Vorschau auf einem Karomuster (Transparenz sichtbar), Dateiname und Maße aus der Bildablage (fehlt das Bild dort: „Bild nicht mehr in der Ablage“; `useBildAuskunft` in `bildAuskunft.ts`, dieselbe
  Stelle wie beim Bildfeld). „Logo wählen“/„Ändern“ öffnen das vorhandene Fenster „Bild wählen“ (Einzelwahl, ohne Bildbeschreibung – der Alt-Text ist der Name der Gemeinde); der Reiter steht dafür in einem `BilderProvider` (`App.tsx`,
  mit „Löschen“ für die Leitung – der Reiter ist ohnehin nur ihr). „Entfernen“ setzt `logo` auf nichts, **die Datei bleibt in der Ablage**. Die Zeile „Wird benutzt auf …“ nennt das gewählte Logo „Logo“ (`benutztAls` →
  `ausserdemName` in `bildBenutzung`, Vorgabe „Dieser Baustein“). SVG geht nicht (ChurchTools macht daraus kein Bild): Der Tipp sagt, das Logo vorher als PNG zu speichern.

- **Eigene Schrift (W4-3b):** „Eigene Schrift …“ in einer der drei Auswahlen öffnet das Fenster `SchriftWaehlen.tsx`: „Schrift hochladen“ (nur **WOFF2, höchstens 1 MB**, erste vier Bytes `wOF2` – `schriftPruefen.ts`;
  bei einer Ablehnung geht nichts an ChurchTools; `File.type` zählt nicht, er ist bei WOFF2 oft leer), die WOFF2-Dateien der Bildablage mit Auswahlpunkt (jede Zeile zeigt die Probe in ihrer eigenen Schrift, `schriftRegistrieren.ts`) und das Feld „Name der Schrift“
  (aus dem Dateinamen vorbelegt, geprüft mit `istSichererSchriftname`). Die Schriften liegen in **derselben Wiki-Seite wie die Bilder**: `ablageBilderAus` und `ablageSchriftenAus` lesen aus derselben Dateiliste (`BilderLage.bilder` + `.schriften`), hochgeladen wird
  mit `ablageHochladen` (vorher lesen → hochladen → nachlesen → die neue Datei finden; ein 200 ist kein Beleg), nach einem Schrift-Upload kommen beide Listen aus demselben Nachlesen. Die **Adresse** einer Schrift ist die `fileUrl` aus der Liste, nie selbst gebaut; sie wird mit der Sitzung geholt (`ctDatei`),
  nur bei Kennung `wOF2` geglaubt und als `data:font/woff2;base64,…` ins Vorschau-Fenster gegeben (Base64 in Blöcken – ein `btoa(String.fromCharCode(...bytes))` wirft bei echten Schriftgrößen einen `RangeError`).
  - **Ein Schlüssel:** `datei` einer eigenen Schrift ist die **ChurchTools-Dateinummer als Zeichenfolge** (`"2563"`, Muster `EIGENE_DATEI_MUSTER`); dieselbe Zeichenfolge ist der Schlüssel in `schriftDateien`, `schriftAdresse` (`themeCss`) und im `Schriftspeicher` – nirgends eine Übersetzung.
    Im CSS steht eine **interne Familie aus der Datei** (`w-eigen-2563`, `eigeneFamilie`), nicht der Name: Eine eigene Schrift „Inter“ überschreibt so nicht die Auswahl-Schrift Inter, zwei eigene gleichen Namens bleiben getrennt.
  - **Drei Zustände in der Vorschau** (`useSchriften`): (a) Liste nicht da (noch nicht gelesen, Lesefehler, keine Ablage, kein `BilderProvider`) → still die Ersatzschrift; (b) Liste fertig gelesen, Datei nicht darin → leiser Hinweis „Schrift fehlt: <Name> – sie ist nicht mehr in der Ablage.“,
    bei jedem Zeichnen aus der aktuellen Liste abgeleitet, nie gemerkt; (c) Datei in der Liste, Laden scheitert → vorübergehend wie bei den Auswahl-Schriften („Erneut laden“, der nächste Bedarf versucht neu). Die Vorschau holt die Liste über `useBilder()`, sobald eine eigene Schrift gewählt ist;
    sie steht dafür in Seitenarbeit, Aussehen und Freigaben unter einem `BilderProvider`.
  - **Gruppe „Eigene“** im Auswahlfeld: jede eigene Schrift, die diese Einstellungen gerade benutzen (alle Rollen, ohne Doppelte nach Datei), als „<Name> (eigene Schrift)“, Wert `eigene:<Dateinummer>`; wer eine wählt, setzt sie direkt. **Nicht in dieser Scheibe:** Schriftdateien löschen, ein Feld für Stärken (`gewichte` bleibt leer).
    Demo: `?demo=schrift`.

- **Kontrast (E-W18):** `kontrast(a, b)` in `shared/website/theme.ts` (WCAG). Text auf Hintergrund und Text auf „Sanft“ unter
  **4,5 : 1** → ein ruhiger Hinweis, je Problem genau einer, gesammelt unter „Text“. **Es wird nichts gesperrt.**
- **Speichern:** Die Einstellungen sind eine Einheit (`einstellungen`) mit eigener Sperre (`website-sperre` mit `einheit:
einstellungen`, gelesen als `WebsiteStand.einstellungenSperre`). Der Ablauf ist derselbe wie bei den Seiten
  (`website/src/useSperrarbeit.ts`): erst die Sperre, dann prüfen (`einstellungenSchema`) und nach 0,7 s speichern – Ungültiges
  nie; „Erneut versuchen“; hat jemand inzwischen etwas geändert, wird nicht darüber geschrieben. Verlässt man den Reiter mit
  wartender Änderung, wird sie noch abgeschickt und die Sperre erst danach freigegeben. Lassen sich gespeicherte Einstellungen
  nicht lesen, bietet der Reiter nichts zum Ändern an (nichts wird überschrieben). Wer das eigene CSS ändern darf, regelt W3b –
  in W3a sieht ohnehin nur die Leitung den Editor.
- **Schriften laden (nur die gewählten):** Die 14 Dateien liegen in `shared/website/schriften/` (WOFF2, nur Latin, je Paket mit
  Lizenztext, Herkunft in `QUELLEN.md`; **Roboto Slab: Apache 2.0**, alle anderen SIL OFL 1.1; Wächter
  `shared/website/schriftdateien.test.ts`). Die Vorschau bekommt jede Schrift als **eigenen, nachgeladenen Teil** des Bündels
  (`website/src/schriftLader.ts`: `import.meta.glob(…, { query: '?inline' })` – Vite macht daraus `data:font/woff2;base64,…`),
  geladen wird erst, wenn die Schrift gewählt ist. Nach `npm run build -w website` liegen 14 Schrift-Teile in
  `dist-extension/assets/`, das Haupt-Bündel enthält keine Schrift. **Ein Ladefehler ist vorübergehend:** Ersatzschrift, leiser
  Hinweis mit „Erneut laden“, der nächste Bedarf versucht es wieder; nichts wird deswegen gespeichert oder verworfen.
- **`data:`-Adressen im Stylesheet:** `cssAdresse` (`theme.ts`) entschärft jede Schriftadresse und kodiert dabei `;`. Für
  `data:font/woff2;base64,…` wäre das fatal (die Schrift bliebe unsichtbar); genau diese **eine** Form, mit Base64-Zeichen und
  sonst nichts, bleibt unverändert.

## Einstellungen (W3a-3b)

Der letzte Reiter **Einstellungen** (`ErweiterungsSeite`, `einstellungen={{ onOeffnen, offen }}` – wie in allen Erweiterungen)
öffnet das Fenster `website/src/EinstellungenFenster.tsx`: **Name der Gemeinde**, **Links in der Fußzeile** (Titel + Ziel: eine
Seite der Website oder eine Adresse; hinzufügen, entfernen, nach oben/unten; höchstens 10), **Datenschutz-Link** (Seite, Adresse
oder keiner) und **Text des YouTube-Banners** (leer = Standardtext, der als Platzhalter zu sehen ist). Gibt es einen
Livestream-Baustein, aber keinen Datenschutz-Link, steht ein Hinweis da (`datenschutzFehlt` in `shared/website/modell.ts` – dieselbe
Regel wie die Gesamtprüfung `pruefeWebsite`). Kontaktformular-Adresse und `noindex` kommen mit W5/W6.

- **Gespeichert wird mit „Speichern“** (wie in den Fenstern von Gebetsabend, Organigramm, Anmeldungen), nicht bei jeder Eingabe –
  darum kein „Rückgängig“; Abbrechen/X verwirft. Ungültiges (leerer Name oder Titel, unerlaubte Adresse) wird nicht gespeichert, die
  Meldung nennt den Link („Fußzeile, Link 2: …“); das Fenster bleibt offen. Scheitert das Speichern, bleibt die Eingabe stehen.
- **Ein Zustand, ein Schreiber:** „Aussehen“ und das Fenster schreiben **dieselbe** Einheit `einstellungen`. Den Arbeitsstand, die
  Sperre und die Schlange hält darum der `EinstellungenProvider` (`website/src/EinstellungenQuelle.tsx`) über beiden; er steht, solange
  eines von beiden offen ist (danach ist die Sperre frei). Das Fenster legt beim Speichern nur Name, Fußzeile, Datenschutz-Link und
  Banner-Text auf den **neuesten** Stand (`formularAnwenden` in `shared/website/einstellungen.ts`) – Farben, Schriften und CSS bleiben,
  auch eine Änderung im Aussehen, die noch auf ihre Verzögerung wartet. Zwei getrennte Zustände überschrieben einander („die spätere
  gewinnt“).
- **Der Reiter „Seiten“ zieht nach (W3a-3c):** „Seiten“ liest die Website einmal beim Öffnen und hält die Einstellungen nur für die
  Vorschau. Der Server bleibt die **einzige Quelle**, „Seiten“ schreibt Einstellungen nie. Meldet der Provider ein **gelungenes**
  Speichern (`onGespeichert`, aus `nachSpeichern` der Schlange – nicht bei Fehler, Sperre oder „inzwischen geändert“), zählt `App`
  `einstellungenStand` hoch; `Seiten` liest daraufhin mit `ladeWebsite` neu und ersetzt im gelesenen Stand **ausschließlich**
  `einstellungen` (Seiten, Menü, Sperren und die offene Bearbeitung in `Seitenarbeit` bleiben). Der Zähler beim Öffnen löst nichts aus.
  Scheitert das Nachlesen, bleibt die alte Vorschau stehen, ein leiser Hinweis erscheint; die nächste gelungene Speicherung oder ein
  Reiterwechsel versucht es wieder. Test: `website/src/EinstellungenInSeiten.test.tsx`. Weitere Kopien der Einstellungen gibt es
  nicht (`Seitenarbeit`, `Vorschau`, `AbschnittGestalten` bekommen sie als Eigenschaft von `Seiten`).
- **Fremd gesperrt:** Das Fenster ist nur zum Lesen (Felder und „Speichern“ aus, Hinweis mit Namen).
- **„Mails im Freigabe-Weg“ (W3b-3)** ist ein Haken unter den Einstellungen und **wirkt sofort** – unabhängig von „Speichern“ und von der
  Sperre der Einstellungen (eigener Wert `website-mail`, siehe „Mails im Freigabe-Weg“).
- **„Wer darf was“ (W3b-1)** steht unter den Einstellungen im selben Fenster, nur für Admins mit „Personen administrieren“; es hat
  einen eigenen Knopf („Rechte setzen“, wirkt sofort) und ist von der Sperre der Einstellungen unabhängig (siehe „Wer darf was – Stand
  W3b-1“). Leitung sieht das Fenster ohne diesen Bereich; Redakteure sehen es gar nicht.
- **Regeln** (rein, getestet): `shared/website/einstellungen.ts` – Formular-Entwurf, Fußzeile hinzufügen/entfernen/verschieben,
  Grenze `FUSSZEILE_MAX`, `einstellungenMeldung` (Schema-Fehler in Worten; auch für „Aussehen“).

## Das Stylesheet

`shared/website/website.css` ist das **eine** Stylesheet für alle Gemeinden (aus dem abgenommenen Entwurf). Farben und
Schriften kommen nur aus den Variablen in `:root`, die das Theme jeder Seite setzt (`shared/website/theme.ts`); die Werte im
Blatt sind eine neutrale Vorgabe. Es liegt in `shared/` und nicht in der Erweiterung, damit der Bau-Dienst (W5) dieselbe Datei
benutzt. Es ist **Gemeinde-Design, nicht ChurchTools-Design** – die Quelltext-Wächter der Oberfläche (`ui/design/*`) gelten
dafür nicht. `shared/website/stylesheet.test.ts` prüft, dass jede Klasse, die der Renderer ausgibt, im Blatt eine Regel hat (oder
mit Begründung bewusst keine).

## Bau-Kern (W5-1)

Der reine Kern des Bau-Dienstes, nur in `shared/website/bau/` – **kein Netz, kein ChurchTools, kein SFTP, keine Dateien** (Text kommt
von außen). Der Dienst selbst (Lesen mit dem Lese-Konto, Bilder holen, SFTP-Upload) folgt in W5-2 bis W5-4. Browserfrei: Der Wächter
`bau/bauWaechter.test.ts` prüft die Importe (nur `shared/`, nie `ui/` oder `website/src/`), und dass kein DOM, kein Vite, keine
Uhr und kein Zufall im Code stehen.

**1. Der Online-Stand ohne Entwurf** (`bau/bauStand.ts`, `bauStand(kategorien)`). Das Lese-Konto darf keine Entwürfe lesen, darum gibt
es hier nicht `onlineSicht` (das fragt den Entwurf nach dem Bereich). Eingabe: die gelesenen Veröffentlicht-Kategorien in der Form
`OnlineKategorie` (`bereich`, `kategorie`, `stand`). Ausgabe: `{ ok: true, seiten, menue, einstellungen, warnungen }` oder
`{ ok: false, meldung, warnungen }`. Jede Warnung hat eine **Art** (`BauWarnung { art, text }`); nur `unlesbar` (Unlesbares, unlesbare jüngste
Kopie) **blockiert** den Bau-Dienst (`istBlockierend`, siehe „Bau-Dienst (W5-2, lokal)“), alles andere ist ein Hinweis.

| Fall                                                                           | Der Bau                                                                                                         |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Seite in genau einer Kategorie                                                 | wird ausgeliefert                                                                                               |
| dieselbe Seite in mehreren Kategorien                                          | **nur die jüngste Kopie** (`zeit` im Kopf); die anderen: Warnung mit Titel und Bereichen                        |
| gleiche `zeit`                                                                 | die Kategorie der Website vor den Untergruppen (aufsteigend nach Gruppen-ID)                                    |
| die jüngste Kopie ist nicht lesbar                                             | Seite **nicht** ausgeliefert, Warnung – **kein Rückfall** auf eine ältere Kopie                                 |
| Menü oder Einstellungen in der Kategorie einer Untergruppe                     | ignoriert, Warnung (sie gelten nur aus der Kategorie der Website)                                               |
| Einstellungen fehlen, sind unlesbar, oder die Kategorie der Website fehlt ganz | **Fehler** „Die Einstellungen der Website sind nicht veröffentlicht – es wird nichts gebaut.“ – kein halber Bau |
| Menü fehlt                                                                     | gültig, ohne Menü gebaut (Warnung)                                                                              |
| Menüpunkt (auch Unterpunkt) zeigt auf eine nicht ausgelieferte Seite           | fällt weg, Warnung mit dem Titel des Menüpunkts; fällt ein Hauptpunkt weg, gehen seine Unterpunkte mit          |
| Unlesbares (`probleme`)                                                        | nicht ausgeliefert, Warnung der Art `unlesbar` – **blockiert** den Bau-Dienst                                   |

_Warum „jüngste Kopie“ dasselbe meint wie die Freigabe:_ Freigeben und Bereichswechsel schreiben erst in die Kategorie des Bereichs
(mit der Zeit des Schreibens im Kopf) und löschen erst danach in den anderen; bleibt eine Kopie liegen, ist die im Ziel die jüngere.
`onlineSicht` nimmt mit dem Entwurf die Kopie im Bereich der Seite – das ist dieselbe. Nur bei einer Seite, deren Entwurf gelöscht ist,
nimmt `onlineSicht` den ersten Fundort, der Bau die jüngste Kopie. Ein Test (`bauStand.test.ts`) fährt Freigeben, Bereichswechsel und
das halb gescheiterte Verschieben in beide Richtungen und vergleicht Bau und `onlineSicht`.
_Die Bedingung „Seite online?“ für Menüpunkte_ steht einmal (`zeigtAufSeiteOffline` in `freigabe.ts`) und wird vom Hinweis der
Freigabe (`menueOhneOnlineSeiten`) und vom Bau benutzt – beide prüfen Hauptpunkte **und** Unterpunkte (seit W5-2; fällt ein Hauptpunkt
weg, nennt der Hinweis nur ihn, wie der Bau).
Das Ergebnis hängt nicht von der Reihenfolge der Eingabe ab (Kategorien und Seiten werden sortiert).

**2. Die Dateiliste** (`bau/websiteBauen.ts`, `websiteBauen(stand, k)`). `k` bringt `cssText` (Inhalt von `website.css`), `skriptText`
(Inhalt von `website.js`), `zeitzone`, optional `noindex` (erzwingt `Disallow` in `robots.txt` **und** das Meta-Tag – für die Test-Adresse des
Bau-Dienstes; wirkt vor dem Rendern, nie als nachträgliches Umschreiben) und – durchgereicht an den Renderer – `beitraege`, `termine`, `sliderFolien`, `livestream`,
`gruppen`. Dateipfade sind relativ zur Wurzel des Webspace (ohne `/` am Anfang), die **Adressen** im HTML absolut ab `/`.

| Datei                                | Inhalt                                                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `index.html`                         | die Startseite; `<pfad>/index.html` jede weitere Seite (Adresse `standardAdresse` aus `render.ts`)                    |
| `404.html`                           | „Seite nicht gefunden“ mit denselben Einstellungen und demselben Menü, Link zur Startseite                            |
| `assets/website-<hash8>.css` · `.js` | Stylesheet und Seiten-Skript; der Hash (FNV, `pruefsumme`) steht im Namen, damit der Zwischenspeicher nie Altes zeigt |
| `robots.txt`                         | `Disallow: /` bei `noindex`, sonst `Allow: /`                                                                         |
| `beitraege/<id>/index.html`          | die Bildansicht eines Beitrags (W5-5-2, unten); `…/<pfad der Seite>/index.html` für jede weitere Seite, die ihn zeigt |

Außerdem im Ergebnis: `bilder` (`{ bild, breite, pfad }`, ohne Doppelte, sortiert – **genau die Breiten, nach denen der Renderer
fragt**; Adresse `/bilder/<dateiId>-<erste 12 Zeichen des Hashs>-<breite>.webp`, nur für ChurchTools-Kennungen, alles andere ist eine
Warnung und eine leere Adresse), `schriften` (`auswahl`: `/schriften/<datei>.woff2` samt Lizenz `<name>.LICENSE.txt` aus
`shared/website/schriften/`, Regel `lizenzDatei`; `eigene`: `/schriften/eigen-<Dateinummer>.woff2`), `warnungen` und `fingerabdruck`
(ein Hash über alles Erzeugte samt Bild- und Schriftliste – daran erkennt W5-2, ob sich etwas geändert hat). Die Dateien der Bilder und
Schriften liest erst W5-2.
**Keine Startseite:** Warnung; `index.html` ist dann die „Seite nicht gefunden“ mit dem Hinweis. **Mehrere Startseiten** (die Freigabe
verhindert es zwischen Bereichen nicht): die erste nach Pfad und ID, die anderen liegen unter ihrem Pfad. **Zwei Seiten mit demselben
Pfad:** die erste gilt, die andere wird nicht ausgeliefert (sonst schrieben beide dieselbe Datei). Die Hinweise der Gesamtprüfung
(`pruefeWebsite`) kommen als Warnungen mit.
**Deterministisch:** gleiche Eingabe, byte-gleiche Ausgabe. Der Renderer liest keine Uhr – auch nicht für „Termine ab heute“, er zeigt,
was im Kontext steht. Darum gibt es kein `jetzt`: **Vergangene Termine sortiert der Aufrufer (W5-2) vor dem Bau aus.**
Ein beschädigter oder fehlender Inhalt lässt die Seite aus dem Bau fallen (Warnung `unlesbar`) – der Bau-Dienst schreibt dann **nichts**
(W5-2: sonst verschwände eine vorübergehend unlesbare Seite von der Website).

**3. Das Seiten-Skript** (`shared/website/website.js`): reines JavaScript, ES2017, ohne Abhängigkeiten und Build – wird unverändert
ausgeliefert. ESLint prüft es ohne Typinformation (`eslint.config.mjs`, eigener Block mit `ecmaVersion: 2017`).

- _Handy-Menü:_ `.w-menue-knopf` schaltet `aria-expanded` und die Klasse `w-offen` an `#w-nav`; Escape schließt. Das Skript setzt die
  Klasse `js` am `<html>` (ohne sie bleibt das Menü sichtbar).
- _YouTube-Einwilligung (E-W13):_ **Ohne Zustimmung lädt nichts von YouTube** – kein iframe, kein Bild, kein Skript, kein `fetch`; die
  Sperre `.w-video[data-youtube]` mit dem Link „Auf YouTube ansehen“ (ein `<a>` lädt nichts) bleibt. Das Banner erscheint nur, wenn die
  Seite ein `[data-youtube]` hat und noch nichts entschieden ist. „YouTube erlauben“ speichert `ja` (`localStorage`, Schlüssel
  `w-einwilligung-youtube`) und ersetzt jede Sperre durch ein `<iframe>` auf `https://www.youtube-nocookie.com/embed/<id>` – nur bei
  gültiger Kennung (dieselbe Regel wie `YOUTUBE_ID_MUSTER`, ein Test hält beide gleich). **Der Abspiel-Knopf der Sperre
  (`data-video-start`) wirkt wie „ja“ und startet zusätzlich das Video.** Gespeichertes `ja`: auf jeder Seite sofort die Player, kein
  Banner. „Nur notwendige“ speichert `nein`: nichts wird geladen. „Einwilligung ändern“ (`data-einwilligung-aendern`) zeigt das Banner
  wieder; wählt man danach `nein`, während Player stehen, kommt die **ursprüngliche Sperre zurück** (der Player wird entfernt) – robuster
  als Neuladen, die Seite bleibt, wie sie ist. Fehlt `localStorage` oder wirft es (auch schon beim Zugriff): kein Absturz, die
  Entscheidung gilt dann nur, solange die Seite offen ist.
- `website.css` hat dafür eine Regel `.w-video iframe` (füllt den Kasten).
- Tests: `shared/website/seitenSkript.test.ts` (jsdom, die Seite kommt von `renderSeite`).

## Beiträge und Termine (W5-5-2, W5-5-3)

Der **reine Kern** für Beiträge und Termine aus ChurchTools (W5-5-2: Abbildung, Aussehen) und, seit W5-5-3, das **Holen im Bau-Dienst** (siehe „Holen im
Bau-Dienst (W5-5-3)“ unten). Die Vorschau in der Erweiterung zeigt sie erst in W5-5-4 (dort sind Beiträge und Termine weiter leer). Der Kern selbst:
kein Netz, keine Uhr, kein Zufall.

**Das EINE Abbild ChurchTools → neutral** (`shared/website/beitraegeTermine.ts`): `beitraegeAusCt(data von GET /posts)` und
`termineAusCt(data von GET /calendars/appointments)` liefern die Formen `Beitrag` und `Termin` aus `render.ts`, fertig und **fest
sortiert** (Beiträge neueste zuerst, bei gleichem Zeitpunkt die höhere Nummer zuerst; Termine nach Beginn, bei Gleichstand nach
Termin-Nummer).

- **Ohne Anmeldung holen.** ChurchTools entscheidet, was öffentlich ist; diese Regel wird hier nicht nachgebaut (`isInternal` wird nicht
  gelesen). Ein Termin-Link (`base.link`) wird bewusst nicht übernommen.
- **Nie still leer:** Keine Liste, oder ein Eintrag ohne Nummer, Zeitpunkt oder Kalender → `InhalteUnlesbar` (deutsche Meldung, nie mit
  Inhalten). Der Bau-Dienst lässt dann die bisherige Website stehen. Eine leere Liste ist gültig.
- **Der Verfasser** eines Beitrags (`actor`, auch sein Bild) wird nie gelesen. Bilder kommen nur aus `images`/`imagesMeta`; die Beschreibung
  eines Bildes ist sein Alternativtext. `datum` = `publishedDate`, sonst `publicationDate`, sonst `meta.createdDate`.
- **Termine:** Beginn und Ende immer aus `calculated` (Wiederholungen!); ganztägig nur der Tag. Ort = Name, sonst Treffpunkt, sonst
  „Straße, PLZ Ort“.
- **Reihenfolge der Bilder** (`bildreihenfolgeFestigen`): ChurchTools nennt den `sortKey` nicht; haben Bilder denselben, kommt jeder Abruf
  in anderer Reihenfolge (gemessen 15.12.2026). Entscheidung 16.12.2026: Die Website zeigt die Reihenfolge von ChurchTools; nur wenn
  ChurchTools keine feste hat, gilt die des Hochladens. Darum zwei Abrufe hintereinander vergleichen: Hat ein Beitrag in beiden dieselben
  Bilder in verschiedener Reihenfolge, werden sie nach Dateinummer aufsteigend geordnet, sonst bleibt die erste Fassung. Benutzt wird sie von `inhalteHolen.ts` (W5-5-3).

**Aussehen** (Entwurf W5-5-1, abgenommen): Beiträge untereinander mit Trennlinien (kein Raster mehr), Kopfzeile „Gruppe · Datum“, ganzer Text,
darunter bis zu vier Bildkacheln (ab fünf Bildern „+N“ auf der vierten). Text und Beschreibung sind **reiner Text** (`reinText.ts`):
Absätze an Leerzeilen, Zeilenumbrüche, `http(s)`-Adressen werden Links – **kein Markdown**. Termine zeigen den Untertitel und, wenn es eine
Beschreibung oder ein Bild gibt, ein zugeklapptes „Mehr“. Beitragsbilder und das Terminbild gibt es nur in 480, 800 und 1200
(`BEITRAG_BREITEN`, E-W54), alles andere bleibt bei `BILD_BREITEN`.

**Bildansicht** (`renderBildansicht`, E-W58): Die Kacheln führen auf eine eigene Seite, die die Bilder fensterfüllend zeigt – ohne Skript
(Pfeile sind Sprunglinks; ohne `scroll-behavior: smooth`, sonst öffnet WebKit oft das falsche Bild), **immer `noindex`** (dünne Seite, Fotos oft mit Kindern, unabhängig von der Einstellung der Website), ohne
Seitenkopf und Fußzeile. „×“ führt zurück auf die Seite, von der man kam (`#w-beitrag-<id>`); darum legt der Bau je Beitrag **und** Seite
eine an: die erste Seite, die ihn zeigt (Startseite zuerst), bekommt `beitraege/<id>/index.html`, jede weitere
`beitraege/<id>/<pfad der Seite>/index.html`. Die ID wird Teil des Dateipfads: nur Ziffern, sonst keine Bildansicht und eine Warnung. In der
Vorschau (kein `bildansichtAdresse`) sind die Kacheln keine Links.

**Reservierte Adressen:** Eine Seite darf nicht `bilder`, `assets`, `schriften`, `beitraege` oder `v<Zahl>` heißen (die Ordner einer
Fassung, `BAU_ORDNER` in `modell.ts`, und die Versionsordner des Bau-Dienstes, die er nie ausliefert). `pruefeWebsite` meldet es (Art
`reserviert`, mit Ausweg), `seitePruefen` blockiert das Speichern nur, wenn die **eigene** Seite betroffen ist, das Fenster „Seite einstellen“
zeigt eine eigene Meldung, und `freierPfad` weicht aus („Beiträge“ wird `beitraege-2`). **Im Bau bleibt es bei der Warnung** – Dateien
überschreiben sich nicht, und eine schon veröffentlichte Seite soll nicht verschwinden.

Tests: `beitraegeTermine.test.ts`, `reinText.test.ts`, `render.test.ts`, `stylesheet.test.ts`, `angriffe.test.ts`,
`bau/websiteBauen.beitraege.test.ts`; die Rohdaten dafür kommen aus `beitraegeTermine.testutil.ts`.

### Holen im Bau-Dienst (W5-5-3)

`inhalteHolen` (`shared/website/inhalteHolen.ts`, browserfrei, ohne Uhr und Netz – der Abruf und der Tag kommen herein, damit die Vorschau in W5-5-4
denselben Ablauf benutzen kann) läuft im Lauf **nach der Zeitzone und vor `websiteBauen`** (`baudienst/src/lauf.ts`).

**Was geholt wird** – nur, was eine Seite zeigt:

- **Beiträge:** nur, wenn irgendeine Seite einen Baustein „Beiträge aus ChurchTools“ hat. `GET /posts?limit=50`, **zweimal nacheinander**
  (`bildreihenfolgeFestigen` vergleicht die beiden Antworten, siehe oben). Scheitert der zweite Abruf, scheitert alles – kein Rückfall auf den ersten.
- **Termine:** nur die Kalender, die ein Baustein „Termine aus ChurchTools“ gewählt hat (ohne Doppelte, aufsteigend), je Kalender **ein** Abruf von
  `GET /calendars/appointments` (Pfad nur aus `terminPfad`) von **heute bis heute + 6 Monate** (`tagPlusMonate`, ein Tag am Monatsende rutscht auf den
  letzten Tag des Zielmonats). „Heute“ ist der Tag in der Zeitzone der Gemeinde (`heuteImKalender`) – kurz nach Mitternacht in Berlin ist es in UTC noch der
  Vortag. Alle Antworten gehen **zusammen** durch `termineAusCt` (eine feste Sortierung über alle Kalender). Termine werden **nie nach der Uhrzeit**
  aussortiert (sonst änderte sich die Website bei jedem Terminende); der Tag genügt.
- Hat keine Seite einen dieser Bausteine, gibt es **keinen** Abruf: Ein Aussetzer bei `/posts` darf eine Website ohne Beiträge nicht aufhalten.

**Ohne Anmeldung** (`ctVerbindung.oeffentlich`): kein Cookie, kein Schlüssel, keine Sitzung, kein `whoami` – nur `Accept: application/json`. ChurchTools liefert
dann genau das, was öffentlich ist; interne Termine kommen nie an. Der Abruf läuft über dieselbe Zeitgrenze (15 s) und dieselbe 429-Sperre wie alles andere
(nach 429 geht auch `daten` erst nach `Retry-After` wieder; umgekehrt gilt es ebenso).

**Fehler – der Lauf bricht in jedem Fall ab, ohne zu schreiben** (die bisherige Website bleibt; Takt: 3 → 6 → 12 → 30 Minuten):

| Fall                                                                    | Meldung (Beginn)                                                                            |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| HTTP 500/502/503, Netzfehler, 429 (Bremse), Zeitüberschreitung          | „ChurchTools: …“ (dieselben Texte wie bei jedem anderen Abruf)                              |
| 403 **ohne** ChurchTools-Rumpf (Proxy, Firewall)                        | „ChurchTools: …HTTP 403.“ – vorübergehend, **nicht** „nicht öffentlich“                     |
| 200 mit HTML oder ohne `data`, `data` keine Liste                       | „Die Beiträge/Termine aus ChurchTools haben nicht die erwartete Form …“ (`InhalteUnlesbar`) |
| ein Eintrag ohne Nummer, Zeitpunkt oder Kalender                        | „Beitrag/Termin Nr. n aus ChurchTools hat kein brauchbares Feld …“ (`InhalteUnlesbar`)      |
| 401, oder 403 **mit** ChurchTools-Rumpf (Kalender nicht öffentlich/weg) | „Der Kalender Nr. 5 auf der Seite „Termine“ ist nicht öffentlich oder gibt es nicht mehr …“ |

Eine **leere Liste** (`[]`) ist gültig: Die Seite zeigt „Zurzeit keine Beiträge.“ bzw. „Zurzeit keine Termine.“

**Ein nicht öffentlicher Kalender hält den Dienst an** (Entscheidung 16.12.2026): Der Dienst baut **nicht** ohne den Kalender weiter. Ein 403 kann auch nach
einem Aussetzer oder einer geänderten Freigabe kommen; baute der Dienst dann weiter, verschwänden die Termine von der Website, und die Lücke sähe niemand.
Die Meldung nennt die Seiten („auf der Seite „A““, „auf den Seiten „A“ und „B““, ab drei „„A“, „B“ und 2 weiteren“) und steht in „Freigaben“ (dort nach 300
Zeichen gekürzt, darum kurz). Abhilfe: den Kalender in ChurchTools öffentlich machen oder im Baustein abwählen. Ein 403 bei `/posts` ist **kein** Kalender-Fehler.

**Kein eigener Fingerabdruck:** Der Fingerabdruck von `websiteBauen` geht über alles Gerenderte samt Bildliste und enthält damit genau die gezeigten Beiträge und
Termine. Ein Abdruck der Rohdaten löste bei Unsichtbarem einen kompletten Upload aus (anderer Verfasser, zufällig wechselnde Bildreihenfolge, Termine hinter der Anzahl).
Darum: unveränderte Daten – auch bei rotierender Bildreihenfolge, anderem Verfasser, anderer Reihenfolge in der Antwort – ergeben „unverändert“, ohne Bildabrufe.

**Tageswechsel:** Um Mitternacht (Uhr der Gemeinde) rückt „heute“ weiter; ein Termin von gestern fällt aus der Liste, der nächste Takt (≤ 3 Minuten) baut dann neu.
Neues erscheint sonst nach spätestens etwa sechs Minuten auf der Website: höchstens drei Minuten bis zum nächsten Takt, dazu Bauen und Hochladen im selben Lauf.

Tests: `shared/website/inhalteHolen.test.ts` (reine Logik, Meldungen), `shared/ct/ctVerbindung.test.ts` (`oeffentlich`), `baudienst/src/lauf.test.ts` (ganzer Lauf mit
nachgebautem ChurchTools: Pfade, kein Cookie, unverändert, jeder Fehlerzweig, Zeitüberschreitung mit Fake-Timern).

## Bau-Dienst (W5-2, lokal)

Das Programm in `baudienst/` (Node, wie die Brücke): ein Lauf liest die Veröffentlicht-Kategorien aus ChurchTools, baut mit dem
Bau-Kern die Website und schreibt sie in einen **Ordner auf dem Rechner**. Das Hochladen auf den Webspace (SFTP) steht im Abschnitt „Hochladen (W5-3)“ weiter unten, der Takt unter „Takt und Notbremse (W5-4b-1)“; Docker und NAS folgen in W5-4c/d.

**Starten (lokal):** `baudienst/.env.lokal.example` nach `baudienst/.env.lokal` kopieren und ausfüllen (die Datei ist von Git ignoriert,
der Schlüssel steht nur dort), dann `npm run lokal --workspace=baudienst`. Fehlt die Datei, bricht Node mit „not found“ ab. Ohne Datei
geht auch `npm start --workspace=baudienst` mit gesetzter Umgebung – **das ist der Dauerbetrieb im Takt** (siehe „Takt und Notbremse
(W5-4b-1)“); `npm run lokal` bleibt ein **Einzellauf** (Exit-Code 1 bei „abgebrochen“), lokal im Takt: `npm run lokal --workspace=baudienst -- --takt`.

| Einstellung              | Bedeutung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CT_BASIS`               | https-Adresse der Instanz                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `CT_SCHLUESSEL`          | Anmelde-Schlüssel des **Lese-Kontos** (nur lesen; steht nie in Meldungen, Adressen oder Tests)                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `WEBSITE_GRUPPE`         | Nummer der Gruppe „Website“: `veroeffentlicht-g<Nummer>` ist die Website (`bereich: null`), jede andere lesbare `veroeffentlicht-g<n>` ein Bereich; andere Kürzel (`entwuerfe-…`) werden ignoriert, bei gleichem Kürzel gilt die kleinste ID                                                                                                                                                                                                                                                                                           |
| `ZIEL_ORDNER`            | absoluter Pfad; darin entsteht `aktuell/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `NOINDEX`                | `ja` = Suchmaschinen aussperren (Test-Adresse), leer = die Einstellung der Website gilt                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `BAUDIENST_NAME`         | W5-4d-1, optional: Kennung in der Lauf-Sperre (auf dem NAS `nas`, siehe „Lauf-Sperre (W5-4d-1)“); leer = Rechnername                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `BAUDIENST_FREIE_ORDNER` | optional, kommagetrennt (z. B. `gebetswoche`): Ordner in der Wurzel des Webspace, die jemand anderes betreibt. Der Fremd-Schutz duldet sie (nur als **Ordner**; eine Datei gleichen Namens bleibt fremd), der Dienst fasst sie nie an und löscht sie nie. Namen: `a-z 0-9 -`, höchstens 41 Zeichen, kein `v<Zahl>`, keine eigenen Namen des Dienstes. Ungültig → Abbruch beim Start. Die `.htaccess` der Wurzel bleibt unverändert; ein Unterordner mit eigener `.htaccess` (`RewriteEngine On`) entgeht ihren Umleitungen von selbst. |

**Ablauf eines Laufs** (`baudienst/src/lauf.ts`):

1. Ziel prüfen (siehe Schutz gegen Fremdes) und Reste eines abgebrochenen Laufs wegräumen.
2. Anmelden (Sitzung wie die Brücke, `shared/ct/ctVerbindung.ts` – ein Client für beide), Modul `website` und Kategorien finden, jede
   Veröffentlicht-Kategorie lesen. Der Speicher-Anschluss ist **nur lesend**; Entwürfe werden nie angefragt.
3. `bauStand`; bei `ok: false` oder einer blockierenden Warnung: abbrechen, **nichts schreiben**.
4. Zeitzone aus `GET /api/config` (sonst `Europe/Berlin`); **Beiträge und Termine holen** (ohne Anmeldung, nur was eine Seite zeigt, siehe „Holen im Bau-Dienst
   (W5-5-3)“; ein Fehler dabei bricht ab, ohne zu schreiben); `websiteBauen` mit diesen Beiträgen und Terminen, leerem Slider und ohne Livestream (kommen später).
5. Gleicher Fingerabdruck wie beim letzten Bau (`.baudienst.json`) **und** `aktuell` ist da → „unverändert“, nichts geschrieben, nichts
   geholt. (Beim **erzwungenen** Neubau des Takts – täglich 03:00 – entfällt dieser Vergleich: alles wird neu gebaut, Bilder und Schriften neu geholt.)
6. Sonst alles in `.neu-<zeit>` schreiben (Dateien, Bilder, Schriften, Lizenzen), dann tauschen: `aktuell` → `.alt-<zeit>`, `.neu-<zeit>`
   → `aktuell`, `.alt-<zeit>` löschen (scheitert das zweite Umbenennen, kommt der alte Stand zurück), zuletzt `.baudienst.json`.

Ergebnis: `{ ergebnis: 'gebaut' | 'unveraendert' | 'abgebrochen', meldung, hinweise, seiten, bilder, dauerMs }`.

**Abbruchregeln** – bei jeder gilt: `aktuell` bleibt byte-gleich, kein `.neu-*` bleibt liegen.

| Grund                                                                                                                                                                   | Wann                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Einstellungen fehlen oder sind ungültig                                                                                                                                 | vor dem Start, die Meldung nennt nie einen Wert  |
| Fremdes im Ziel (alles außer `aktuell`, `.baudienst.json`, `.neu-*`, `.alt-*`)                                                                                          | ganz am Anfang und noch einmal vor dem Tausch    |
| ChurchTools antwortet nicht oder mit Fehler (503, Netz, kein Recht …)                                                                                                   | beim Lesen, bei Zeitzone, Bildern, Schriften     |
| Beiträge oder Termine nicht holbar oder unlesbar (Fehler, Zeitgrenze, 429, keine Liste, kaputter Eintrag) – nie als „leer“ gewertet                                     | nach der Zeitzone, vor dem Bauen                 |
| Ein Kalender ist nicht öffentlich oder gelöscht (403 mit ChurchTools-Rumpf) – der Dienst baut nicht ohne ihn weiter                                                     | nach der Zeitzone, vor dem Bauen                 |
| `bauStand` ok: false (Einstellungen der Website nicht veröffentlicht, Kategorie fehlt)                                                                                  | nach dem Lesen                                   |
| Blockierende Warnung: eine Seite oder ein Wert ist nicht lesbar, die jüngste Kopie ist nicht lesbar                                                                     | nach dem Lesen – auch bei gleichem Fingerabdruck |
| Bild: nicht 200, Inhaltstyp nicht `image/…` oder Datei beginnt nicht mit `RIFF`                                                                                         | beim Holen                                       |
| Schrift: nicht 200, Typ weder `font/woff2` noch `application/octet-stream`, Datei beginnt nicht mit `wOF2`, keine `fileUrl`, `fileUrl` gehört nicht zur eigenen Instanz | beim Holen                                       |

Nur **Hinweise** (dieselbe Seite in mehreren Bereichen, Menüpunkt weg, keine Startseite, doppelter Pfad …) bauen und melden.
Bilder kommen **anonym** (`ctBildAdresse`), höchstens vier gleichzeitig; eigene Schriften nur mit der Sitzung über
`GET /api/files/<nr>/meta` → `fileUrl` (Anmeldeseiten kommen als `200 text/html` – deshalb prüft der Dienst den Inhalt, nicht den
Statuscode). Mitgelieferte Schriften und Lizenzen werden aus `shared/website/schriften/` kopiert.

**Schutz gegen Fremdes** (`fremdeNamen` in `baudienst/src/ziel.ts`, eine reine Funktion über eine Liste von Namen – der Webspace hat in
W5-3 eine eigene Fassung dafür, siehe „Hochladen (W5-3)“): Im ersten Versuch von W5-0 führte der Zielpfad in die Live-WordPress-Seite. Ein Ordner mit Fremdem wird nie
beschrieben. Ein leerer oder fehlender Ordner ist in Ordnung. (Auch eine `.DS_Store` des Finders zählt als fremd – bewusst streng.)

## Hochladen (W5-3)

Nach dem lokalen Bau lädt der Dienst `ZIEL_ORDNER/aktuell/` per **OpenSSH `sftp`** (Programm des Systems, keine npm-Abhängigkeit,
Entscheidung E-W41) auf den Webspace `neu.ecg-donrath.de` und schaltet erst um, wenn alles da und geprüft ist. Fehlt `SFTP_HOST`, bleibt
es beim lokalen Bau (wie in W5-2). Der Takt steht unter „Takt und Notbremse (W5-4b-1)“, Docker und NAS folgen in W5-4c/d.

| Einstellung        | Bedeutung                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `SFTP_HOST`        | Rechnername des Webspace (`www622.your-server.de`). **Steht er da, sind alle folgenden Werte Pflicht** (halb eingestellt ist ein Fehler). |
| `SFTP_PORT`        | Vorgabe 22                                                                                                                                |
| `SFTP_USER`        | Zugang, der **in den eigenen Ordner von `neu.ecg-donrath.de`** führt (nicht in die Live-WordPress-Seite – siehe Schutz gegen Fremdes)     |
| `SFTP_PASSWORT`    | nie in Argumenten, Meldungen oder Dateien im Repo; nur in `.env.lokal` bzw. der Umgebung des Containers                                   |
| `SFTP_KNOWN_HOSTS` | absoluter Pfad der `known_hosts`-Datei mit dem Hostschlüssel                                                                              |
| `WEBSITE_ADRESSE`  | `https://neu.ecg-donrath.de` (ohne Pfad) – darüber prüft der Dienst, was ausgeliefert wird                                                |

**Aufbau des Webspace:**

```
<Ordner von neu.ecg-donrath.de>/
  .htaccess          zeigt auf EINE Version; Kommentarzeile „# baudienst v<N> <fingerabdruck>“ = was online ist
  .htaccess.neu      nur während des Umschaltens
  .angehalten        die Angehalten-Marke (W5-4b-1): da = der Dienst lädt nichts hoch und schaltet nichts um
  .baudienst-sperre/ die Lauf-Sperre (W5-4d-1): da = ein Bau-Dienst oder Befehl schreibt gerade; darin `wer`
  .baudienst-schreiber  bleibende Liste, welcher Bau-Dienst zuletzt geschrieben hat (W5-4d-1)
  v1/ v2/ v3/        je ein kompletter Stand der Website
    .dateien         Liste aller Dateien der Version (Größe + Pfad), per .htaccess gesperrt (403)
```

Der Webspace kennt weder rekursives Löschen noch Symlinks (gemessen in W5-0). Darum bekommt jeder Stand einen **neuen Ordner**; erst wenn
er geprüft ist, schaltet EINE Datei um (`rename` über `.htaccess` ersetzt sie in einem Schritt). Die `.dateien` macht das Löschen
einer alten Version gezielt möglich – gelöscht wird nie „alles unter `v<N>/`“, sondern genau, was dort verzeichnet ist.

**Ablauf** (`baudienst/src/hochladen.ts`; Aufbau und Text der `.htaccess`: `webspace.ts`):

1. Lokales prüfen (`index.html` da, nur sichere Namen) – bevor die Leitung berührt wird.
2. Wurzel des Webspace lesen (`ls -la`); **Fremdes → Abbruch** (siehe unten). Lässt sich die Ausgabe nicht lesen (unbekanntes Format, kein
   Eintrag `.`), bricht der Dienst ebenfalls ab – eine unlesbare Liste gilt nie als „leerer Ordner“, sonst bliebe Fremdes unsichtbar.
3. Was ist online? `.htaccess` holen, Kommentarzeile lesen. **Gleicher Fingerabdruck und die Version existiert → „online unverändert“,
   nichts wird geschrieben.** Das gilt auch, wenn der lokale Bau „unverändert“ meldet: So holt ein abgebrochener Upload beim nächsten
   Lauf nach. Stimmt dabei der **Text** der `.htaccess` nicht mit dem erwarteten (`htaccess(version, fingerabdruck)`) überein – z. B. weil
   eine neuere Fassung des Dienstes neue Regeln mitbringt –, wird **nur die `.htaccess`** neu umgeschaltet (gleicher sicherer Weg, Nachprüfung,
   bei Fehlschlag die alte zurück; keine neue Version): Meldung „Regeln der .htaccess erneuert (v<N>).“, Ergebnis `hochgeladen`. Eine
   `.htaccess` ohne unsere Zeile gehört jemand anderem → Abbruch. **Liegt die Marke `.angehalten`**, endet der Lauf schon vorher mit
   `angehalten` (siehe „Takt und Notbremse“).
4. Neue Version = größte vorhandene `v<Zahl>` + 1 (aus der Ordnerliste, nicht aus der `.htaccess`). `mkdir`, dann `.dateien` zuerst, dann
   alle Ordner und Dateien (`put`, ein Batch, bis 5 Minuten).
5. **Prüfen vor dem Umschalten:** Startseite, ein Stylesheet, ein Skript, eine Schrift und ein Bild (je falls vorhanden) werden per HTTP
   direkt aus `WEBSITE_ADRESSE/v<neu>/…` geholt: Status 200 **und byte-gleich** mit der lokalen Datei. Sonst wird `v<neu>` gelöscht, die
   alte Version bleibt online. (Das geht auch auf leerem Webspace ohne `.htaccess`, weil der Ordner dann einfach ausgeliefert wird.)
6. **Umschalten:** `.htaccess.neu` hochladen, `rename .htaccess.neu .htaccess`. Meldet `sftp` dabei einen Fehler (auch eine
   Zeitüberschreitung), wird **nachgesehen**, welche Version jetzt in der `.htaccess` steht – ist es die neue, gilt das Umschalten als
   geglückt (Hinweis); ist es die alte, wird `v<neu>` gelöscht; ist es nicht lesbar, bleibt `v<neu>` liegen und der Lauf meldet „unklar“.
7. **Nachprüfen:** `WEBSITE_ADRESSE/` liefert die neue Startseite (byte-gleich), `/gibt-es-nicht-<Zufall>` liefert 404. Sonst kommt die alte
   `.htaccess` zurück (gab es keine, wird sie gelöscht) und `v<neu>` wird gelöscht.
8. **Aufräumen:** Es bleiben die neue Version, die bisher online war und die **direkt vorherige** (zum Zurückschalten); ältere
   `v<Zahl>` werden nach ihrer `.dateien` gelöscht (Dateien `rm`, Ordner von innen nach außen `rmdir`). Fehlt die `.dateien` oder bleibt
   etwas übrig, **bleibt die Version liegen** und der Lauf meldet einen Hinweis. Ein Fehler beim Aufräumen macht den Lauf nicht kaputt.

Ergebnis: `{ ergebnis: 'hochgeladen' | 'online-unveraendert' | 'abgebrochen' | 'angehalten', version, meldung, hinweise, dauerMs, angehaltenSeit? }`.
Exit-Code 1 bei „abgebrochen“ (Bau oder Hochladen), `angehalten` ist Exit 0.

**Abbruchregeln** – bei jeder bleibt die bisherige Version online:

| Grund                                                                                                                                                                                                                       | Wann                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Der lokale Bau ist abgebrochen                                                                                                                                                                                              | davor – es wird nichts hochgeladen                     |
| Pfad mit Zeichen außerhalb von `A-Z a-z 0-9 . _ / -`, mit `..`, reservierte Datei (`.dateien`) im Bau, keine `index.html`                                                                                                   | vor dem ersten SFTP-Aufruf                             |
| **Fremdes auf dem Webspace** (alles außer den Dateien `.htaccess`, `.htaccess.neu`, `.angehalten`, `.baudienst-schreiber` und den Ordnern `.baudienst-sperre`, `v<Zahl>`; eine einzige Datei genügt, z. B. `wp-config.php`) | beim Lesen der Wurzel – **kein schreibender Befehl**   |
| `.htaccess` ohne unsere Kommentarzeile                                                                                                                                                                                      | beim Lesen des Online-Stands                           |
| `sftp` endet mit Exit ≠ 0, Zeitüberschreitung (60 s, beim Hochladen 5 min), Hostschlüssel unbekannt/geändert, falsches Passwort                                                                                             | jederzeit; `v<neu>` wird (wenn es unsere ist) gelöscht |
| Prüfabruf: nicht erreichbar, Status ≠ 200 oder Inhalt weicht ab                                                                                                                                                             | vor dem Umschalten                                     |
| Nachprüfung: Startseite falsch oder unbekannte Adresse nicht 404                                                                                                                                                            | nach dem Umschalten – alte `.htaccess` zurück          |

**Schutz gegen Fremdes auf dem Webspace** (`fremdeEintraege` in `webspace.ts`, eine eigene Fassung der Regel aus `ziel.ts` für die Namen
dort): Die erste Messung in W5-0 landete mit einem falschen Zugang in der Live-WordPress-Seite. Der Dienst schreibt nur auf einen Webspace,
auf dem ausschließlich Eigenes liegt – ein leerer ist in Ordnung. `mkdir` der neuen Version läuft allein: Scheitert es (der Ordner ist
doch schon da), wird er **nicht** gelöscht, denn dann ist er nicht unserer.

**Die `.htaccess`** (`htaccess(version, fingerabdruck)` in `webspace.ts`; Beispiel für `v3` siehe Test `webspace.test.ts`): Alles, was
nicht mit `/v<Zahl>/` beginnt, wird intern nach `v<N>/` umgeschrieben; `ErrorDocument 404` zeigt auf `/v<N>/404.html`. **Ordner ohne
Schrägstrich am Ende** (`/jugendabend`) würde Apache sonst nach `/v3/jugendabend/` umleiten – die Versionsnummer stünde in der Adresse.
Eine Regel davor leitet auf `/jugendabend/` um (301), wenn `<Wurzel>/v3/jugendabend` ein Ordner ist (die Wurzel wird aus `%{REQUEST_FILENAME}` und `%{REQUEST_URI}` abgeleitet, nicht aus `DOCUMENT_ROOT` – auf geteiltem Hosting ist das nicht immer der ausgelieferte Ordner); danach greift die
allgemeine Umschreibung. Keine Schleife: Die Umleitung gilt nur für Pfade, die nicht auf `/` enden, die Umschreibung nur für Pfade ohne
`/v<Zahl>/` am Anfang. **Keine doppelten Adressen (W5-4b-1):** Eine direkte Anfrage auf `/v<N>/…` (oder `/v<N>`) beantwortet die `.htaccess` mit
**404 und der eigenen 404-Seite** – sonst wäre jede Seite unter zwei Adressen erreichbar (Suchmaschinen). Ausgenommen sind (1) der interne
Umschreibe-Schritt und die Fehlerseite (`ErrorDocument`), erkennbar an `REDIRECT_STATUS`, und (2) der Dienst selbst mit dem Kopf `X-Baudienst-Pruefung`:
Er prüft eine neue Version **vor** dem Umschalten direkt unter `/v<neu>/…`, und das ginge sonst nicht mehr. Der Kopf ist kein Geheimnis (er verhindert nur
doppelte Adressen, schützt nichts); `.dateien` bleibt auch mit Kopf 403. Zwischenspeicher (in `<IfModule mod_headers.c>`): HTML `no-cache`, `assets/` ein Jahr `immutable` (der Hash steht
im Namen), Schriften und Bilder eine Woche. **Kein `Options -Indexes`:** Auf geteiltem Hosting hängt es von `AllowOverride Options` ab –
ist es dort nicht erlaubt, antwortet die ganze Website mit 500. Ob es auf Hetzner geht, zeigt erst der echte Lauf; bis dahin kein Risiko.
(Die Regeln wurden mit einem lokalen Apache 2.4 gegen ein Muster-Verzeichnis geprüft – mit `AllowOverride FileInfo` und mit einem
`DocumentRoot`, der nicht der ausgelieferte Ordner ist: 301 mit Schrägstrich ohne Versionsnummer, `/` aus der Version, 404 mit der
eigenen Seite, `.dateien` 403, Cache-Header. Ob Hetzner sich genauso verhält, zeigt erst der echte Lauf: `curl -sI https://neu.ecg-donrath.de/<ordner>`
muss `301` auf `/<ordner>/` ohne `/v…` liefern.)

**Zurückschalten** (Notfall): `npm run zurueck --workspace=baudienst` (Werte aus `baudienst/.env.lokal`) stellt die `.htaccess` auf die
nächstkleinere vorhandene `v<N>` zurück (gleicher Weg: `.htaccess.neu` + `rename`; nichts wird gelöscht). Vorher prüft er, dass diese
Version ganz da ist (Startseite, Stylesheet, Skript, Schrift, Bild per HTTP: Status 200 und die Größe aus ihrer `.dateien`), nachher
Startseite und 404.
Der Fingerabdruck der alten Version steht in deren `.dateien`. Ohne weitere Vorkehrung würde der nächste Lauf ihn mit dem lokalen Stand
vergleichen und diesen sofort wieder hochladen. Deshalb **legt `zurueck` die Marke `.angehalten` an** (siehe „Takt und Notbremse
(W5-4b-1)“) – und zwar **vor** dem Umschalten: Scheitert danach etwas, bleibt höchstens „angehalten, aber nicht zurückgeschaltet“ (sicher; die
Meldung sagt es); andersherum bliebe bei einem Abbruch dazwischen „zurückgeschaltet, aber nicht angehalten“, und der nächste Takt überschriebe die
Notbremse. Scheitert schon die Marke, ist noch nichts geschaltet. **`npm run weiter --workspace=baudienst`** löscht die Marke wieder.

**Grenze beim Zurückschalten (seit W5-5-3):** Die vorige Fassung enthält die Beiträge und Fotos von damals. **Was seitdem in ChurchTools gelöscht wurde – oft Fotos
mit Kindern –, steht mit ihr wieder online, bis jemand „Fortsetzen“ wählt** (danach baut der Dienst den aktuellen Stand neu). Das gilt für den Knopf **und** für
`npm run zurueck`; die Rückfrage im Knopf sagt es.

**Hostschlüssel eintragen (einmalig, sicher):** `StrictHostKeyChecking=yes` – der Dienst verbindet sich nur mit einem Rechner, dessen Schlüssel
in `SFTP_KNOWN_HOSTS` steht. Ein Schlüssel, den man einfach „nimmt“, schützt nicht; deshalb:

1. Schlüssel holen, **noch nicht** in `known_hosts` schreiben: `ssh-keyscan -t ed25519,rsa www622.your-server.de > /tmp/hetzner-hostkeys`
2. Fingerabdrücke anzeigen: `ssh-keygen -lf /tmp/hetzner-hostkeys -E sha256`
3. **Vergleichen** mit dem Fingerabdruck, den Hetzner für diesen Webhosting-Server angibt (Hetzner-Konsole bzw. Hetzner-Dokumentation).
   Stimmt er nicht überein: nicht eintragen, Alwin fragen.
4. Erst dann: `cat /tmp/hetzner-hostkeys >> ~/.ssh/known_hosts` (oder in eine eigene Datei, deren Pfad `SFTP_KNOWN_HOSTS` nennt). Ändert
   Hetzner den Schlüssel, bricht der Dienst ab („Host key verification failed“) – dann wieder von Schritt 1.

Das Passwort geht über `SSH_ASKPASS` (`baudienst/askpass.sh`, enthält kein Passwort, antwortet nur auf eine Passwort-Frage) und die
Umgebungsvariable `SFTP_PASSWORT` des `sftp`-Prozesses; `sftp` bekommt sonst nur `PATH` und `HOME`. Wichtig: `-b` setzt von sich aus
`BatchMode=yes` und schaltet die Passwort-Abfrage ab – deshalb steht `-oBatchMode=no` **vor** `-b` (`ssh` nimmt die erste Angabe).

## Rückmeldung des Bau-Dienstes (W5-4a)

Der Bau-Dienst meldet nach seinen Läufen zurück, ob die Website online ist. Der Reiter **„Freigaben“** zeigt darüber **eine Zeile** –
kein Alarm, keine Mail (E-W39).

**Die Status-Kategorie** `baudienst-g<ID>` (Name „Website: Bau-Dienst · <Gruppe>“): nur für die Website-Gruppe, nicht je Untergruppe.
„Einrichten“ legt sie mit an. **Eine schon eingerichtete Website** bekommt sie nachgerüstet wie die Bildablage (W4-1): Der Admin sieht beim
Start den Hinweis „Die Status-Kategorie des Bau-Dienstes fehlt noch“, und „Rechte setzen“ (Website wie Untergruppe) legt sie an. Sie
gehört **nicht** zu `einrichtungsStand` – eine Website ohne sie bleibt „fertig“, Redakteure werden nicht ausgesperrt, und eine Website ohne Bau-Dienst
(z. B. einer anderen Gemeinde) zeigt einfach keine Zeile.

**Der Wert** `website-baustatus` (`shared/website/bauStatus.ts`, schlichtes JSON, EIN Wert je Kategorie; bei Doppelanlage die kleinste Wert-ID):

| Feld               | Bedeutung                                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zeit`             | Beginn des Laufs, der den Status schreibt (Uhr des Dienstes)                                                                                                                             |
| `ergebnis`         | `hochgeladen` · `online-unveraendert` · `abgebrochen` · `angehalten` (Marke `.angehalten` auf dem Webspace, W5-4b-1)                                                                     |
| `angehaltenSeit`   | nur bei `angehalten`: die Zeit aus der Marke (ISO)                                                                                                                                       |
| `version`          | Nummer der Version auf dem Webspace (`v<n>`)                                                                                                                                             |
| `meldung`          | nur bei `abgebrochen`: höchstens 300 Zeichen, gesäubert (nie Schlüssel, Passwort, Cookies, Host oder Benutzer des Webspace)                                                              |
| `fingerabdruck`    | Fingerabdruck des Stands                                                                                                                                                                 |
| `onlineSeit`       | Zeit des letzten **erfolgreichen** Umschaltens – bleibt bei „unverändert“ und bei Fehlern erhalten. Fehlt, wenn der Dienst noch nie umgeschaltet hat                                     |
| `freigabeZeit`     | die jüngste Freigabe, die der Lauf gesehen hat (`juengsteFreigabe`: größte Kopf-`zeit` der Veröffentlicht-Kategorien) – der Vergleich „wartet noch eine Freigabe?“                       |
| `wunschZeit`       | W5-4b-2: die `zeit` des Wunsches der Leitung (`website-bauwunsch`), den der Dienst zuletzt **quittiert** hat – ausgeführt oder endgültig abgelehnt. Bleibt von Status zu Status erhalten |
| `wunschMeldung`    | nur zusammen mit `wunschZeit`, nur wenn der Wunsch **endgültig** nicht ausführbar war (z. B. „keine ältere Version“): warum – gesäubert wie `meldung`                                    |
| `zweiterSchreiber` | W5-4d-1: `{ kennung, zeit }` – ein **anderer** Bau-Dienst hat binnen einer Stunde auf denselben Webspace geschrieben (siehe „Lauf-Sperre“); nur, was der schreibende Lauf gesehen hat    |

`freigabeZeit` gibt es, weil die Zeit einer Freigabe aus der Uhr eines Browsers kommt und `zeit` aus der des Dienstes: gegeneinander gerechnet
gäbe jede Abweichung der Uhren einen falschen Alarm. Dieselbe Funktion `juengsteFreigabe` rechnet im Dienst und im Reiter.

**Rechte.** Jede Rolle, die den Reiter „Freigaben“ sieht (Redakteur und Leitung der Website **und** jeder Untergruppe), bekommt an der
Status-Kategorie **Kategorie sehen + Daten sehen** (in der Test-Instanz 2085 für „Daten sehen“). **Schreiben** (anlegen + ändern, **nie löschen**) bekommen seit
W5-4b-2 **nur die Rollen der Website mit Stufe Leitung** – für den Wunsch des Knopfes (siehe „Knopf …“ unten); Redakteure und alle Rollen der Untergruppen
nie. „Rechte setzen“ setzt und prüft sie
(`Kategorien.baudienst` in `shared/website/rechte.ts`; „Rechte weichen ab“ zeigt eine fehlende oder überzählige – **auch eine Leitung von vor W5-4b-2**, die nur liest: Der Admin drückt einmal „Rechte setzen“). **Das Bau-Konto ist keine Rolle:** Seine
Rechte setzt der Admin von Hand – an dieser einen Kategorie **Kategorie sehen, Daten sehen, anlegen und ändern** (Test-Instanz: 2085 + 2086 + 2087, dazu
„Kategorie sehen“; die Nummern stehen je Instanz unter `GET /permissions/definitions`). Es darf in **keiner Rolle der Website-Gruppe** stecken: „Rechte setzen“
entzöge sonst die Schreibrechte, die es braucht. Löschen braucht es nie.

**Wann der Dienst schreibt** (`baudienst/src/status.ts`, verdrahtet in `ablauf.ts`/`start.ts`): nach jedem Lauf mit eingestelltem SFTP – ohne SFTP
gibt es keinen Status, „online“ ließe sich nicht behaupten.

- `hochgeladen`: immer.
- `online-unveraendert`, `angehalten` (gleiche `angehaltenSeit`) und ein gleichbleibender Fehler: nur, wenn sich das Ergebnis, die `freigabeZeit`, die `angehaltenSeit` oder der zweite Schreiber (erscheint, verschwindet, andere Kennung – nicht seine Zeit) ändert oder der gespeicherte Wert älter ist als
  **sechs Stunden** (dann nur `zeit` neu). Ein 3-Minuten-Takt beschreibt ChurchTools so nicht dauernd.
- `abgebrochen` (auch lokal: Seite unlesbar) mit der gesäuberten Meldung; `onlineSeit` bleibt.
- **Der Dienst schreibt in ChurchTools sonst nichts.** Der Lauf selbst bleibt `nurLesend`; der Status geht über einen eigenen, engen Anschluss
  (`statusPort`): nur `POST`/`PUT` auf die Werte genau dieser Kategorie – nie Löschen, nie eine Kategorie anlegen, nie eine andere Kategorie. **Und nur
  Werte der Art `website-baustatus`** (W5-4b-2): der Inhalt muss ein Status sein, und ein `PUT` trifft nur einen Wert, der jetzt (frisch gelesen) ein Status ist –
  nie den Wunsch der Leitung, der in derselben Kategorie liegt.
- **Ein Fehler beim Melden macht den Lauf nicht kaputt** (fehlende Kategorie, 403, 5xx, Netz): eine Hinweiszeile in der Konsole, nichts wird gelöscht,
  der Exit-Code bleibt.

**Die Zeile** (`statusZeile` in `shared/website/bauStatus.ts`, `website/src/Freigaben.tsx` – gelesen beim Öffnen des Reiters und bei jedem Neuladen der Liste;
ein Lesefehler heißt „kein Status“). Reihenfolge der Fälle:

| Zeile                                                                                             | Wann                                                                                                                                                                                                                           | Farbe   |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| _keine Zeile_                                                                                     | kein Status lesbar (Kategorie fehlt, kein Recht, nie gelaufen, Lesefehler) – kein Fehler, nichts Rotes                                                                                                                         | –       |
| **Der Bau-Dienst hat sich seit 14.12., 10:02 nicht gemeldet**                                     | `zeit` älter als 24 Stunden; auch eine Freigabe, die seit mehr als 15 Minuten wartet, ohne dass ein neuerer Erfolgsstatus kam                                                                                                  | Warnung |
| **Online-Stellen ist angehalten (seit 14.12., 15:10) – neue Freigaben gehen erst danach online.** | letzter Wert `angehalten`; die Zeit aus `angehaltenSeit` in der Uhr der Gemeinde (fehlt sie, ohne Klammer). Steht vor „Wird gerade online gestellt“ und „gescheitert“; nach 24 Stunden Funkstille gilt weiter „nicht gemeldet“ | Warnung |
| **Wird gerade online gestellt …**                                                                 | die jüngste Freigabe ist neuer als die `freigabeZeit` des Status und höchstens 15 Minuten alt                                                                                                                                  | ruhig   |
| **Online stellen gescheitert: <Meldung>**                                                         | letzter Wert `abgebrochen` – bleibt, bis ein erfolgreicher Lauf ihn ersetzt                                                                                                                                                    | Warnung |
| **Online seit 14.12., 10:02**                                                                     | `hochgeladen` oder `online-unveraendert`; Datum und Uhrzeit aus `onlineSeit` in der Zeitzone der Gemeinde (fehlt es: „Die Website ist online.“)                                                                                | ruhig   |

Die Zeile erscheint auch bei leerer Liste („Alles ist so online …“) und für Redakteure.

## Takt und Notbremse (W5-4b-1)

`npm start --workspace=baudienst` (bzw. `start.ts --takt` oder `BAU_TAKT=ja`) läuft **dauerhaft** (`baudienst/src/takt.ts`, reine Logik mit
eingespritzter Uhr; `start.ts` verkabelt nur). `npm run lokal` bleibt ein Einzellauf.

- **Alle 3 Minuten ein Lauf, strikt nacheinander:** Der nächste beginnt frühestens 3 Minuten nach dem **Ende** des vorigen – nie zwei gleichzeitig.
- **Täglich ab 03:00 in der Uhr der Gemeinde** ein **erzwungener** Neubau (der lokale Stand-Vergleich entfällt; Bilder und Schriften werden neu
  geholt). Die Zeitzone liefert der Lauf selbst aus `GET /api/config` (Rückfall `Europe/Berlin`). Verpasst der Dienst 03:00 (Neustart, lange
  Pause), kommt der Lauf beim nächsten Takt nach – **höchstens einmal je Kalendertag**: Der Tag ist erledigt, sobald der **lokale Bau** des
  erzwungenen Laufs durch war; bricht schon der lokale Bau ab, wird er beim nächsten Versuch wiederholt. Ein Fehler beim **Hochladen** wiederholt den
  Neubau nicht (das Erzwingen betrifft nur den lokalen Bau – bei einem Dauerfehler würden sonst alle 30 Minuten alle Bilder neu geholt).
  **Bekannte Grenze:** Der Tag steht nur im Speicher; nach einem Neustart gilt er als nicht erledigt, der erste Lauf nach 03:00 erzwingt dann einmal.
  Hochgeladen wird auch nach dem erzwungenen Bau nur, wenn sich der Fingerabdruck gegenüber dem Webspace ändert – er frischt online also nichts auf.
- **Fehler und Abbruch** (Exit-Code ≠ 0, Ausnahme, Überschreitung) → nächster Versuch nach **3 → 6 → 12 → 30 Minuten** (danach bleibt es bei 30), ein
  erfolgreicher Lauf setzt zurück. Die 429-Sperre von `ctVerbindung` gilt zusätzlich. Eine Ausnahme beendet die Schleife nie.
- **Obergrenze je Lauf: 10 Minuten.** Danach gilt der Lauf als Abbruch (Meldung in der Konsole, Wartezeit wie bei jedem Fehler). Der Lauf lässt
  sich von außen nicht abbrechen, seine Teile haben aber alle eigene Zeitgrenzen (`sftp` 60 s bzw. 5 min und das Kind wird dann beendet, HTTP-Abrufe
  15–30 s; bei Zeitüberschreitung `SIGTERM`, nach 3 s `SIGKILL`, `baudienst/src/sftp.ts`). **Der Takt wartet vor dem nächsten Lauf, bis der überschrittene wirklich zu Ende ist** – nie zwei gleichzeitig.
- **Ruhige Konsole:** Ein Lauf „lokal und online unverändert, keine neuen Hinweise“ schreibt nichts (auch nicht die Zeilen aus `lauf`/`hochladen`);
  stattdessen höchstens stündlich eine Zeile „läuft – online unverändert seit 14.12., 09:00“. Gebaut, hochgeladen, abgebrochen und **neue oder geänderte**
  Hinweise stehen wie im Einzellauf da; dieselben Hinweise wie im zuletzt ausgegebenen Lauf (z. B. „Menü nicht veröffentlicht“) stehen nur einmal da –
  sonst stünden sie alle 3 Minuten in der Konsole (Abnahme 14.12.). Bei `angehalten` steht nur der erste Lauf da, danach stündlich „läuft – Online-Stellen ist angehalten seit …“.
- **Sauber beenden** (SIGTERM/SIGINT, `docker stop`): im Leerlauf sofort Exit 0; während eines Laufs läuft er zu Ende, dann Exit 0 – nie ein neuer Lauf
  danach (ein schon als überschritten gewerteter, hängender Lauf hält das Beenden nicht auf). Ein Lauf kann bis zu 10 Minuten dauern, deshalb braucht die Compose-Datei später **`stop_grace_period: 2m`** (der Upload ist ohnehin
  halb-sicher: neuer Ordner, Umschalten zuletzt; ein hart beendeter Lauf lässt höchstens einen Rest-Ordner `v<N>`; der nächste Lauf legt eine
  höhere Nummer an, das Aufräumen entfernt den Rest später oder meldet ihn als Hinweis). **Das gehört in W5-4d, nicht jetzt.**

**Die Angehalten-Marke** (E-W42): die Datei `.angehalten` im Wurzelordner des Webspace, eine Zeile `<ISO-Zeit> <Grund>` (gesäubert, kurz, nichts
Geheimes). Sie liegt **auf dem Webspace**, weil Mac-Befehl, NAS-Dienst und der Knopf (W5-4b-2, über den Dienst) denselben Ort sehen. Mit Marke baut der Dienst
weiter lokal, **lädt aber nichts hoch, schaltet nichts um und erneuert auch die `.htaccess` nicht**; das Ergebnis heißt `angehalten` (Exit 0, ein
neues Ergebnis des Hochladens – es entscheidet dort, wo der Webspace schon gelesen wird, und `ablauf` reicht es mit der Zeit aus der Marke an den
Status weiter). Allein die **Datei** hält an: Eine leere, halb geschriebene oder unlesbare Marke gilt trotzdem (im Zweifel nichts hochladen). Der
Fremd-Schutz kennt `.angehalten` als eigene Datei (ein **Ordner** dieses Namens ist fremd; dasselbe gilt für `.baudienst-schreiber`, umgekehrt ist
`.baudienst-sperre` nur als Ordner eigen – siehe „Lauf-Sperre (W5-4d-1)“).

- **Anlegen:** `npm run zurueck --workspace=baudienst` legt sie an – vor dem Umschalten (Begründung bei „Zurückschalten“).
- **Löschen:** `npm run weiter --workspace=baudienst` (Werte aus `baudienst/.env.lokal`, nur die SFTP-Werte): löscht genau diese Datei, nur wenn sonst
  nichts Fremdes auf dem Webspace liegt, und sieht danach nach, dass sie weg ist. Ohne Marke: „nicht angehalten“, nichts geändert. Der Dienst lädt beim
  nächsten Lauf wieder hoch.
- **Zeile in „Freigaben“** (Warnfarbe, kein Alarm): „Online-Stellen ist angehalten (seit 14.12., 15:10) – neue Freigaben gehen erst danach online.“

**Keine doppelten Adressen und die `.htaccess` neu vergleichen:** siehe „Hochladen (W5-3)“ – direkte `/v<N>/…`-Anfragen sind 404 (der Dienst prüft mit dem
Kopf `X-Baudienst-Pruefung`), und eine `.htaccess`, deren Text vom erwarteten abweicht, wird allein neu umgeschaltet. **Am echten Webspace prüfen**
(`https://neu.ecg-donrath.de`, `<N>` = die online stehende Version): `/` 200 · `/jugendabend/` 200 · `/jugendabend` 301 auf `/jugendabend/` (ohne `/v…`) ·
`/v<N>/` und `/v<N>/index.html` 404 mit der eigenen 404-Seite · `/gibtsnicht` 404 (eigene Seite) · `/v<N>/.dateien` 403 oder 404 · mit dem Kopf
(`curl -H 'X-Baudienst-Pruefung: 1' …/v<N>/index.html`) 200. Lokal gegen einen Apache 2.4 mit `AllowOverride All` ist das genau so gemessen.

## Knopf „Zurückschalten und anhalten“ (W5-4b-2)

Die **Leitung der Website** (Entscheidung 14.12.: die Leitung der Hauptgruppe, nicht die Untergruppen – der Knopf wirkt auf die ganze Website) kann im Reiter
„Freigaben“ den Bau-Dienst anhalten, wenn die Website nach einer Freigabe kaputt aussieht, und später wieder fortsetzen. **Der Knopf führt nichts selbst aus:**
Er schreibt einen Wunsch; der Dienst führt ihn beim nächsten Lauf aus (höchstens drei Minuten).

**Wer den Knopf sieht** (`darfNotbremse` in `shared/website/zugang.ts`, `Start.notbremse`): wer in der Status-Kategorie `baudienst-g<ID>` **Daten anlegen und
ändern** darf – das hat nach „Rechte setzen“ genau die Leitung der Website. **Kein Admin-Vorrang:** Wer das Recht in ChurchTools nicht hat, dem scheiterte der
Klick nur; die Oberfläche zeigt den Knopf dann nicht. Ohne Status des Bau-Dienstes (kein Bau-Dienst, nie gelaufen, Lesefehler) gibt es auch keinen Knopf.

**Der Knopf** ist ein leiser Textknopf neben der Zeile (R2 „Still“, kein zweiter gefüllter Knopf neben „Freigeben“ – ein Nebenweg für den Ernstfall, kein
Alltag; ein ⋯-Menü mit einem einzigen Eintrag wäre schwerer zu finden):

- läuft normal → **„Zurückschalten und anhalten …“**; Rückfrage im Fenster: „Die Website wird auf die vorige Fassung zurückgeschaltet. Beiträge und Fotos, die seitdem in ChurchTools
  gelöscht wurden, stehen dann wieder online. Danach geht nichts Neues online, bis jemand „Fortsetzen“ wählt. Gedacht für den Fall, dass die Website nach einer Freigabe kaputt aussieht.“ (Knöpfe „Zurückschalten und anhalten“ / „Abbrechen“);
- angehalten → **„Fortsetzen …“** mit kurzer Rückfrage;
- bis zur Quittung statt des Knopfes die Zeile **„Wird angehalten …“** bzw. **„Wird fortgesetzt …“** (ruhig); nach **15 Minuten** ohne Quittung **„Der Bau-Dienst hat den
  Wunsch noch nicht ausgeführt (seit 14.12., 10:02)“** in Warnfarbe;
- war der Wunsch **endgültig** nicht ausführbar: „Zurückschalten und anhalten ist nicht gelungen: <Meldung>“ (Warnfarbe, höchstens 24 Stunden, der Knopf bleibt);
- ein Fehler beim Schreiben steht im Fenster („Der Wunsch … wurde nicht abgeschickt“); **403** sagt „Dir fehlt das Recht …“, ein Aussetzer („ChurchTools antwortet nicht“)
  lädt zum Wiederholen ein.

Zeile **und** Knopf kommen aus **einer** Rechnung (`bauLage` in `shared/website/bauWunsch.ts`, neben `statusZeile`).

**Der Wunsch-Wert** `website-bauwunsch` (`shared/website/bauWunsch.ts`) in `baudienst-g<ID>`: `{ art, fassung: 1, aktion: 'zurueckschalten' | 'fortsetzen', zeit }` – kein Name, keine
Person (ChurchTools führt, wer geändert hat). **Höchstens einer:** Der Knopf ersetzt den vorhandenen (`PUT`, kleinste ID; auch einen beschädigten), sonst `POST`, und liest nach.
Ein beschädigter Wert gilt beim Lesen als „kein Wunsch“. Die `zeit` ist die Uhr des Browsers – und **nie früher als die des vorigen Wunsches + 1 ms**, damit die nachgehende
Uhr einer zweiten Person ihren Klick nicht zu „schon quittiert“ macht.

**Die Quittung:** Der Dienst schreibt `wunschZeit` (= `zeit` des Wunsches, unverändert) in seinen Status. Ein Wunsch ist **offen**, solange seine `zeit` jünger ist
(`wunschNeu`); gerechnet wird nur Browser-Uhr gegen Browser-Uhr. Der Dienst übernimmt die Quittung **von Status zu Status** und die Sparregel verschluckt eine neue nie
– sonst führte der nächste Lauf denselben Wunsch noch einmal aus.

**Was der Dienst tut** (`baudienst/src/wunsch.ts`, verdrahtet in `ablauf.ts`/`start.ts`): bei **jedem Lauf mit SFTP vor dem Bauen und Hochladen** – auch ein Lauf, dessen
Bau abbricht, übergeht den Notstopp so nicht:

- **Zurückschalten und anhalten** = genau der Weg von `npm run zurueck` (`zurueckschalten`: erst die Marke, dann umschalten) – **nur, wenn die Marke noch nicht da ist.**
  Entschieden wird an der Marke auf dem Webspace, nicht am Status; ist schon angehalten, wird nur quittiert (ein Doppelklick schaltet nie eine Version weiter zurück).
- **Fortsetzen** = genau der Weg von `npm run weiter` (`weiterMachen`); „war nicht angehalten“ ist auch erledigt. Danach lädt derselbe Lauf normal hoch.
- **Vorübergehend** gescheitert (Netz, SFTP, Zeitüberschreitung, ChurchTools nicht lesbar): **nicht quittiert**; der Lauf bricht ab (nichts gebaut, nichts hochgeladen – der
  Wunsch ist offen, Neues soll nicht online gehen), Exit 1, Status `abgebrochen` mit dem Grund; der Takt versucht es nach der üblichen Wartezeit (3 → 6 → 12 → 30 Minuten) wieder.
- **Endgültig** gescheitert (keine ältere Version, keine/fremde `.htaccess`, fremde Dateien, `.dateien` unlesbar; und **alles nach der Marke** – ein zweiter Versuch sähe
  „schon angehalten“): **quittiert mit Meldung** (`wunschMeldung`), damit nicht alle drei Minuten dasselbe versucht wird. Die Unterscheidung steht im Ergebnis von
  `zurueckschalten`/`weiterMachen` (`endgueltig`), nicht in Meldungstexten.
- Ein Lauf, der einen Wunsch ausgeführt hat, ist nie „ruhig“ (er steht in der Konsole).

**Die Schreib-Ausnahme bleibt eng:** Der Dienst schreibt in ChurchTools weiterhin nur seinen Status (`statusPort`, siehe oben); den Wunsch **liest** er nur (das Bau-Konto hat
dort „Sehen“).

**Grenzen:**

- **Neu angelegte** Status-Kategorien tragen den neuen Beschreibungstext (Schreiben: Bau-Konto und Leitung der Website); eine **schon vorhandene** behält ihren alten („nur das
  Bau-Konto“) – das ist nur ein Text in ChurchTools, die Rechte machen „Rechte setzen“.
- **„Daten bearbeiten“ schließt Löschen ein** (gemessen 11.12./14.12.2026, PR #1356): Die Leitung könnte in ChurchTools selbst den Status oder den Wunsch
  löschen oder ändern, auch ohne das Recht „löschen“. Folgen sind klein – ein gelöschter Status heißt „kein Status“ (Zeile und Knopf verschwinden bis zum nächsten Lauf),
  ein gelöschter Wunsch ist „kein Wunsch“; der Dienst liest beides tolerant.
- Der Wunsch wirkt erst beim nächsten Lauf (≤ 3 Minuten; bei Fehlern länger). Ist `ergebnis` nach einem **abgebrochenen** Lauf nicht `angehalten`, obwohl die Marke liegt, bietet der
  Knopf „Zurückschalten“ an – der Dienst erkennt die Marke und quittiert nur (nichts wird weiter zurückgeschaltet).
- Der Knopf zeigt keinen Namen, wer ihn gedrückt hat; ChurchTools führt es am Wert.
- Die Demo (`?demo=…`) zeigt keinen Status des Bau-Dienstes und darum auch den Knopf nicht; getestet ist er in den Komponententests.

## Image des Bau-Dienstes (W5-4c)

Der Bau-Dienst läuft später als Container auf dem NAS (W5-4d). Das Image baut `baudienst/Dockerfile` (Kontext = Repo-Wurzel,
`docker build -f baudienst/Dockerfile .`): `node:22-alpine` + `openssh-client` (für `sftp`), nur die Laufzeit-Abhängigkeiten von `baudienst` und `shared`
(`tsx` gehört dazu und steht deshalb in `dependencies`), Quelltext statt Build. Es läuft als Benutzer `node` und startet **direkt**
`node --import tsx src/start.ts --takt` (= `npm start`, aber ohne `npm` dazwischen, damit `docker stop` den Node-Prozess erreicht). Die Startzeile nennt
die Version (`APP_VERSION`, in der CI der Tag).

- **Volume `/daten`** (gehört `node`): darin `bau/` (der Bauordner, `aktuell/` darin). Auf dem NAS ein **benanntes** Volume, Docker übernimmt den Besitzer
  aus dem Image. Die Vorgabe `known_hosts` im Volume gilt nur ohne Compose-Datei; auf dem NAS kommt die Datei aus dem Projektordner (siehe „Betrieb auf dem NAS“).
- **Vorgaben im Image:** `ZIEL_ORDNER=/daten/bau`, `SFTP_KNOWN_HOSTS=/daten/known_hosts`, `HOME=/home/node`, `NODE_ENV=production`. Die `.env` auf dem NAS braucht
  daher nur: `CT_BASIS`, `CT_SCHLUESSEL`, `WEBSITE_GRUPPE`, `SFTP_HOST`, `SFTP_USER`, `SFTP_PASSWORT`, `WEBSITE_ADRESSE` (und ggf. `SFTP_PORT`).
  `BAUDIENST_NAME=nas` (seit W5-4d-1 für das NAS Pflicht – ohne ihn wäre die Kennung die Container-ID, die bei jedem Update wechselt, und „Freigaben“
  zeigte danach eine Stunde lang fälschlich „Ein zweiter Bau-Dienst …“), `NOINDEX=ja` und `SFTP_KNOWN_HOSTS=/config/known_hosts` stehen **fest in der
  Compose-Datei**, die `known_hosts`-Datei liegt im Projektordner (siehe „Betrieb auf dem NAS (W5-4d)“).
- **Keine Geheimnisse im Image:** `.dockerignore` schließt `.env`-Dateien auch in Unterordnern aus (`**/.env*`); das Passwort geht nur über die Umgebung.
- **Prüfung:** CI-Job `baudienst-image` baut das Image und prüft Benutzer `node`, `sftp`, ausführbares `askpass.sh`, keine Entwickler-Werkzeuge, keine `.env`
  im Image – und dass ein Start ohne Einstellungen mit der Meldung „Einstellungen unvollständig oder ungültig“ endet (Exit ≠ 0, kein Stacktrace).
- **Release:** nach grüner CI auf main `git tag baudienst-vX.Y.Z && git push origin baudienst-vX.Y.Z` (den Tag setzt Alwin). `baudienst-release.yml` baut amd64 und
  arm64 (native Runner) und schreibt `ghcr.io/falwin/churchtools-website-baudienst:<Version>` sowie `:latest` (nicht bei Vorab-Tags wie `-rc1`). Es gibt
  **keinen** GitHub-Release – der Update-Hinweis der Musik-App liest das neueste Release.
- **Für die Compose-Datei (W5-4d):** `stop_grace_period: 2m`, weil ein Lauf bis zu 10 Minuten dauern kann und der Dienst ihn zu Ende bringt (siehe „Takt und Notbremse“).

## Lauf-Sperre (W5-4d-1)

**Warum:** Bald läuft der Bau-Dienst dauerhaft auf dem NAS. Ohne Sperre könnte ein `npm run zurueck` vom Mac einen laufenden NAS-Lauf überholen
(die Marke `.angehalten` wird nur zu Beginn des Hochladens gelesen, umgeschaltet wird später), und zwei Takte würden sich Versionsnummern streitig
machen. Deshalb gilt: **nur ein Schreiber gleichzeitig** – über eine Sperre auf dem Webspace selbst, die NAS-Dienst, Einzellauf und Mac-Befehle
gleichermaßen sehen (`baudienst/src/sperre.ts`).

**Die Sperre** ist der **Ordner** `.baudienst-sperre/` im Wurzelordner: `mkdir` gelingt nur einem (gemessen am echten Webspace, 14.12.: ein zweites
`mkdir` endet mit dem allgemeinen `Failure`, das **nicht** „schon da“ sagt – darum wird danach nachgesehen statt geraten). Darin die Datei `wer`,
eine Zeile: Kennung, Zeit (Nehmen bzw. letzte Erneuerung), Startzeit des Prozesses, Art (`takt` · `einzel` · `befehl`) und ein Zufallswert, der
den Halter eindeutig macht.

| Wer                                         | Kennung                                          | Art      |
| ------------------------------------------- | ------------------------------------------------ | -------- |
| Dienst im Takt (`npm start`, Container)     | `BAUDIENST_NAME` (NAS: `nas`), sonst Rechnername | `takt`   |
| Einzellauf (`npm run lokal`)                | ebenso                                           | `einzel` |
| `npm run zurueck` / `npm run weiter` am Mac | immer `mac-befehl`                               | `befehl` |

**Regeln:**

1. **Erst lesen, dann schreiben:** Wurzel lesen und auf Fremdes prüfen (wie überall), erst dann `mkdir` – kein einziger schreibender Befehl auf einem
   Webspace mit fremden Dateien (W5-0).
2. **Nehmen** = `mkdir .baudienst-sperre` + `put wer` in **einem** Batch (`sftp` bricht beim ersten Fehler ab).
3. **Scheitert das:** nachsehen. Ordner nicht da → vorübergehender Fehler (Abbruch wie jeder SFTP-Fehler, **nicht** „belegt“). Ordner da → `wer` lesen:
   - unser Zufallswert (eine Zeitüberschreitung kann trotzdem gewirkt haben) → gehalten;
   - Zeit älter als **30 Minuten** → **verwaist**: übernehmen (eigenes `wer` darüber, zurücklesen, Zufallswert vergleichen) und melden;
   - **eigener toter Vorgänger** → sofort übernehmen – **nur**, wenn `BAUDIENST_NAME` ausdrücklich gesetzt ist, der Nehmende ein Takt ist und der Halter
     ein Takt derselben Kennung mit **älterer** Prozess-Startzeit (Neustart des Containers). Nie beim Rechnernamen als Vorgabe (zwei Fenster am Mac
     hätten dieselbe Kennung – der jüngere hielte den älteren für tot, und beide liefen), nie für Befehle oder Einzelläufe;
   - `wer` fehlt oder ist unlesbar → **belegt („unbekannt“)**: ein Takt merkt sich, seit wann er das sieht, und übernimmt nach 30 Minuten; ein
     Einzellauf oder Befehl meldet belegt;
   - sonst → **belegt**.
4. **Erneuern direkt vor dem Umschalten** (Hochladen, auch das bloße Erneuern der `.htaccess`; beim Zurückschalten vor dem ersten Schreiben): `wer` lesen,
   Besitz prüfen, Zeit erneuern. Gehört die Sperre nicht mehr diesem Lauf (oder lässt es sich nicht prüfen) → **nicht umgeschaltet**, die neue Version
   wird wie bei jedem Abbruch vor dem Umschalten gelöscht: „Sperre verloren (sie gehört jetzt …) – nicht umgeschaltet, die bisherige Version bleibt.“
5. **Freigeben am Ende, auch nach Fehlern und Ausnahmen** – nur, wenn sie uns noch gehört (wurde der Besitz in den letzten 25 Minuten geprüft, entfällt
   das Lesen). Eine fremde Sperre wird nie gelöscht. Ein Fehler beim Freigeben ist ein Hinweis, kein Abbruch (nach 30 Minuten wäre sie verwaist).
6. **Außen, nicht innen:** Die Sperre nimmt der Lauf (`ablauf.ts`) bzw. der Befehl (`zurueckStart.ts`/`weiterStart.ts`), nicht `zurueckschalten`/
   `weiterMachen` – der Wunsch der Leitung ruft beide innerhalb des gesperrten Laufs auf und wäre sonst durch sich selbst belegt. Im Lauf kommt sie
   **vor** dem Wunsch.

**Verbindungen:** Jede `sftp`-Verbindung kostet etwa eine Sekunde und eine Anmeldung. Im Normalfall braucht die Sperre **3** je Lauf (Liste, Nehmen,
Freigeben); nur ein Lauf, der wirklich umschaltet, braucht 2 mehr (Erneuern).

**Meldungen:**

| Wo                       | Meldung                                                                                                             | Folge                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Dienst (Takt/Einzellauf) | `Lauf – BELEGT: Ein Bau-Dienst (<Kennung>) arbeitet gerade – nächster Versuch im normalen Takt.`                    | Exit 0, **kein Status** an ChurchTools, nichts gebaut |
| Mac-Befehl               | `BELEGT: Ein Bau-Dienst (<Kennung>) arbeitet gerade – in ein paar Minuten noch einmal, oder den Container stoppen.` | Exit 1, nichts geändert                               |
| Hinweis im Lauf          | `Verwaiste Sperre von <Kennung> (seit …) übernommen.` / `Sperre des beendeten Vorgängers (…) übernommen.`           | der Lauf geht normal weiter                           |
| Abbruch                  | `Sperre – ABGEBROCHEN: …` (Fremdes, Netz, „Die Lauf-Sperre ließ sich nicht nehmen …“)                               | Exit 1, Status `abgebrochen` mit dem Grund            |

**Im Takt** ist „belegt“ kein Fehler: Der nächste Versuch kommt nach den normalen 3 Minuten, die Fehlerfolge (3 → 6 → 12 → 30) bleibt, wie sie war (sie
steigt nicht und wird auch nicht zurückgesetzt). In der Konsole steht nur die erste Zeile einer Folge (bei einer anderen Kennung wieder eine), danach
höchstens stündlich „läuft – die Lauf-Sperre hält weiter ein anderer Bau-Dienst (…)“. Ein belegter Lauf um 03:00 holt den erzwungenen Neubau beim nächsten
Takt nach.

**Was Alwin tun kann:**

- **„arbeitet gerade“ beim Mac-Befehl:** ein paar Minuten warten (ein Lauf dauert meist Sekunden, höchstens 10 Minuten) – oder den Container auf dem
  NAS stoppen (`docker stop`, er beendet den laufenden Lauf sauber und gibt die Sperre frei), den Befehl ausführen, den Container wieder starten.
- **„arbeitet gerade (unbekannt)“ über längere Zeit:** Auf dem Webspace liegt ein Ordner `.baudienst-sperre` ohne lesbares `wer` (z. B. ein Lauf, der
  genau zwischen `mkdir` und `put` abbrach). Der Dienst im Takt übernimmt ihn nach 30 Minuten selbst; für einen Mac-Befehl sofort: per SFTP-Programm
  den leeren Ordner `.baudienst-sperre` löschen – **nur**, wenn sicher kein Dienst läuft.
- **„Verwaiste Sperre … übernommen“:** Ein Lauf ist hart abgebrochen (Strom, `kill`); nichts zu tun. Kommt es oft, die Ursache suchen (Log des Containers).

**Zweiter Bau-Dienst sichtbar:** Die **bleibende** Datei `.baudienst-schreiber` (wird nicht mit der Sperre gelöscht) führt je Zeile `<Kennung> <ISO-Zeit>`,
eine Zeile je Kennung; Einträge älter als 24 Stunden fallen weg. Jeder Dienst-Lauf (`takt`/`einzel`), der die Sperre hält, trägt beim Freigeben seine Zeile
ein; **die Mac-Befehle (`mac-befehl`) schreiben die Datei gar nicht** (sonst verwischten sie den Nachweis eines echten zweiten Dienstes). Steht dort eine
**andere** Kennung (nicht die eigene, nicht `mac-befehl`) mit einer Zeit binnen einer Stunde, meldet der Lauf **„Ein zweiter Bau-Dienst (<Kennung>) schreibt
auf diesen Webspace.“** – als Hinweis in der Konsole und im Status (`zweiterSchreiber: { kennung, zeit }`, siehe „Rückmeldung“); der Reiter „Freigaben“ zeigt
denselben Satz in Warnfarbe unter der Zeile des Bau-Dienstes (`schreiberHinweis` in `shared/website/bauStatus.ts`, nicht bei einem Status älter als 24
Stunden). So fällt ein **vergessener Takt auf dem Mac** neben dem NAS auf. Lässt sich die vorhandene Datei in einem Lauf nicht sicher lesen, wird sie in
diesem Lauf nicht geschrieben (ein Lesefehler löschte sonst den Eintrag des anderen). Abhilfe: den zweiten Dienst beenden; der Hinweis verschwindet eine
Stunde nach dessen letztem Lauf.

**Einstellung** `BAUDIENST_NAME` (optional, für das NAS Pflicht): nur `A-Z a-z 0-9 . _ -`, 1–63 Zeichen; `mac-befehl` ist reserviert. Auf dem NAS
**`nas`** setzen – erst dann darf ein neu gestarteter Container die Sperre seines beendeten Vorgängers sofort übernehmen. Fehlt sie, gilt der Rechnername:
im Container die Container-ID, die sich bei jedem **Neuanlegen** (Update) ändert (ein `docker restart` behält sie). Dann wartet ein neuer Container nach
einem harten Abbruch bis zu 30 Minuten, und weil er den Eintrag des alten in `.baudienst-schreiber` sieht, zeigte „Freigaben“ eine Stunde lang fälschlich
„Ein zweiter Bau-Dienst …“.

**Ältere Fassungen des Dienstes** (das Image `baudienst-v0.1.0`, alte Arbeitskopien mit `npm run zurueck`) kennen `.baudienst-sperre` und
`.baudienst-schreiber` nicht und halten sie für **fremd**. Da `.baudienst-schreiber` liegen bleibt, bricht jede ältere Fassung nach dem ersten Lauf dieser
Fassung dauerhaft mit „Webspace enthält fremde Dateien – nichts geschrieben“ ab (sicher, es wird nichts geschrieben). **Das NAS braucht deshalb ein Image ab
W5-4d-1** (ein neuer Tag nach dem Merge, nicht `v0.1.0`). Zurück auf eine ältere Fassung geht nur, wenn vorher `.baudienst-schreiber` und ein (leerer)
`.baudienst-sperre` von Hand gelöscht werden – und kein neuer Dienst mehr läuft.

## Betrieb auf dem NAS (W5-4d)

Auf dem NAS läuft der Bau-Dienst als Docker-Projekt aus **`deploy/baudienst-compose.yml`** (Entscheidungen E-W45 bis E-W48 im Bauplan), gemessen am
15.12.2026: Intel (`x86_64`), DSM 7.4.1, Docker 24.0.2 mit API 1.43, Compose 2.20.1, Log-Treiber `db`. Projektordner `/volume1/docker/website-baudienst/`
mit drei Dateien:

| Datei                                                        | Inhalt                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compose.yaml` (bzw. die Compose-Datei im Container Manager) | Kopie von `deploy/baudienst-compose.yml`                                                                                                                                                                                                                                                                                                                                                                            |
| `.env`                                                       | Zugangsdaten nach `deploy/baudienst.env.beispiel`, **Modus 600**. Werte trägt nur Alwin ein; der Container Manager zeigt sie jedem DSM-Admin. **Passwort und Schlüssel in einfache Anführungszeichen** (`SFTP_PASSWORT='…'`): Ohne sie setzt Compose bei `$` Variablen ein und schneidet ab ` #` ab – ohne Meldung, das Passwort wäre einfach „falsch“. Enthält ein Wert selbst ein `'`, einen anderen Wert wählen. |
| `known_hosts`                                                | eine Zeile: der `ssh-ed25519`-Eintrag für `www622.your-server.de` aus `~/.ssh/known_hosts` des Mac. DSM hat kein `ssh-keyscan`; der Fingerabdruck vom NAS (per `ssh -v … \| grep 'server host key'`) war am 15.12. gleich dem des Mac. **Vor dem ersten Start anlegen** – fehlt die Datei, legt Docker an ihrer Stelle einen leeren Ordner an.                                                                      |

- **Fester Projektname** `website-baudienst` (Lehre Musik-App 08.07.2026: sonst neues leeres Volume). `/daten` ist ein **benanntes Volume** – Docker übernimmt den
  Besitzer `node` aus dem Image, kein `chown` nötig. Der Inhalt (`bau/`) lässt sich jederzeit neu bauen.
- **Fest in der Compose-Datei, nicht in der `.env`:** `BAUDIENST_NAME=nas`, `NOINDEX=ja` (Test-Adresse; beim Umschalten auf `ecg-donrath.de` entfernen),
  `SFTP_KNOWN_HOSTS=/config/known_hosts`. `stop_grace_period: 2m`: Ein laufender Lauf darf zu Ende gehen; wird er doch hart beendet, übernimmt der neu
  gestartete Dienst seine Sperre sofort (gleiche Kennung, siehe „Lauf-Sperre“).
- **Updates:** eigener Watchtower `website-baudienst-watchtower` (Fork `ghcr.io/nicholas-fedor/watchtower:1.25.0`, feste Version) mit Scope `website-baudienst`,
  täglich **04:30** (`WATCHTOWER_SCHEDULE=0 30 4 * * *`, `TZ=Europe/Berlin`), `WATCHTOWER_TIMEOUT=2m`, `WATCHTOWER_CLEANUP=true`, ohne Anmeldedaten (beide Images
  öffentlich), ohne Meldungen. Die drei anderen Watchtower auf dem NAS haben eigene Scopes (gemessen 15.12.) und fassen den Bau-Dienst nicht an. Der Docker-Socket
  gibt dem Watchtower Vollzugriff auf Docker, auch mit `:ro` – bewusst in Kauf genommen. Die Watchtower-Version hebt Alwin von Hand; Mindestvoraussetzung
  Docker-API 1.43 (das NAS hat genau 1.43 – startet Watchtower nach einem DSM-Update nicht mehr, zuerst `sudo docker version` ansehen).
- **Neue Version des Bau-Dienstes:** Tag `baudienst-vX.Y.Z` (Alwin) → Image `:latest` → Watchtower zieht es in der nächsten Nacht. Mindestens **0.2.0**
  (ältere Images kennen die Lauf-Sperre nicht).
- **Zurückgehen:** in der Compose-Datei `:latest` durch eine Version ersetzen (z. B. `:0.2.0`) und das Projekt neu erstellen (Container Manager: Stopp →
  Löschen **ohne** Volumes → Erstellen; ein reiner Neustart übernimmt Änderungen nicht). Watchtower zieht dann nur noch diese Version.
- **Ein Schreiber:** Läuft der Container, hat der Mac keine `.env.lokal` mit SFTP-Werten. Notbremse im Alltag per Knopf (W5-4b-2); `npm run zurueck`/`weiter`
  vom Mac nur bei gestopptem Container oder mit Sperre (sie meldet „arbeitet gerade“).
- **Prüfung:** Der CI-Job `baudienst-image` startet die echte Compose-Datei mit dem frisch gebauten Image, ohne `SFTP_HOST` (also nur lokaler Bau, kein
  Schreiber): `config` gültig, Dienst läuft als `node`, die drei festen Werte kommen an, `/daten` gehört `node` und ist beschreibbar, `known_hosts` ist
  eingehängt, Scope-Label stimmt, ein Wert in einfachen Anführungszeichen mit `$`, `#` und Leerzeichen kommt unverändert an, `docker compose stop`
  im Leerlauf endet in unter 30 s mit Exit 0. Der Watchtower wird dort nicht gestartet. Die CI hat ein neueres Compose als das NAS (2.20.1); dass das
  Passwort dort richtig ankommt, belegt der erste Upload in W5-4d-4.
- Die bebilderte Klick-Anleitung für den Container Manager folgt in W5-4d-3, das Einrichten in W5-4d-4.

## Was noch fehlt

W4 Bilder · W5 Bau-Dienst und Veröffentlichen (W5-1, der Bau-Kern in `shared/`, W5-2, der Dienst lokal, W5-3, das Hochladen per SFTP, und
W5-4b-1, der Takt mit der Angehalten-Marke, W5-4b-2, der Knopf für die Leitung, W5-4c, das Image, W5-4d-1, die Lauf-Sperre, und W5-4d-2, die Compose-Datei fürs NAS (siehe oben), sind da; Einrichten auf dem NAS folgt in W5-4d-3/-4; Termine und Beiträge: der Kern steht seit W5-5-2, das Holen im Bau-Dienst seit W5-5-3; es fehlen noch die Vorschau-Daten in der Erweiterung (W5-5-4)) · Release
(`website-v…`; Tag erst nach grünem Merge, siehe `.github/workflows/website-release.yml`).

## Release

Wie bei den anderen Erweiterungen: erst in main mergen (CI grün), dann `git tag website-vX.Y.Z && git push origin
website-vX.Y.Z` – der Workflow baut, packt und legt einen Release mit der ZIP an (`make_latest: false`).
