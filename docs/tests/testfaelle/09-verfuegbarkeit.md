# Abwesenheiten (eigene Abwesenheiten in ChurchTools)

Der Tab „Abwesenheiten" (#177) schreibt **echte Abwesenheiten in ChurchTools**. Alle Fälle deshalb auf
**musik-test** mit einem Konto durchspielen, dessen Einträge man hinterher in ChurchTools nachsehen
und aufräumen darf. Aufbau seit dem 19.09.2026 (Entwurfsrunde 8): Zeitraum (seit 28.10.2026 der Zeitraum-Knopf
wie im Dienstplaner, vorher eine Monatsleiste), ein Abhakfeld je Termin, **Speichern-Leiste** – nichts wird ohne „Speichern" geschrieben.

### TF-VERF-01 · Bei Terminen abhaken, speichern, zurücknehmen

**Das brauchst du:** Ein Konto, das aktives Mitglied einer unter „Einstellungen → Verwaltung → Anmerkungen →
Gruppen-Zuweisung" gewählten Gruppe ist (ECG: Musikteam). Zugriff auf ChurchTools, um nachzusehen.

**Das muss passieren:** Der Tab **Abwesenheiten** ist da (Person mit Schrägstrich). Ein Haken bei einem
Termin ist nur **vorgemerkt** (blauer Ring) – erst **Speichern** legt in ChurchTools **je Termin**
eine Abwesenheit mit dessen **Uhrzeit** und dem Kommentar `[Musikteam]` an, alle Häkchen auf einmal
(seit 22.09.2026; vorher ganztägig je Tag). Ein zweiter Tipp nimmt einen Haken zurück.

1. Anmelden, unten auf **Abwesenheiten**. Beim ersten Öffnen erscheint die Einführung (vier Blasen, drei ohne Termin-Arten) –
   schließen. Oben die **Werkzeugzeile** (seit B4, alles in EINER Zeile): links der Schalter **Termine | Einträge**
   (an „Einträge“ ein blau gefüllter Kreis mit der Zahl), in der Mitte der **Zeitraum** als ein Rahmen ‹ „28.10. – 24.11.2026 · 6 Termine ·
   ab heute“ › und rechts – wenn es mehrere Termin-Arten gibt – **Filter** (mit dem Wort), am iPad daneben grün **+ Zeitraum eintragen**.
   Alles sieht aus wie im Dienstplaner. ‹ geht ab heute nicht (Vergangenes steht unter „Einträge → Früher“), › zeigt die nächsten vier Wochen.
2. Beim nächsten Gottesdienst das Kästchen **Abwesend** antippen: Haken rot, blauer Ring, die
   Datumskachel wird rot. Unten erscheint die Leiste **„Verwerfen · 1 Änderung vorgemerkt ·
   Speichern"**, das Plus ist weg. **In ChurchTools steht noch nichts.**
3. Ein zweites Kästchen antippen (2 Änderungen), dann beim ersten den Haken wieder wegnehmen (1
   Änderung). **Verwerfen** → Leiste weg, alle Haken wie vorher.
4. Ein Kästchen antippen, **Speichern** → Meldung „1 Änderung gespeichert – steht jetzt in
   ChurchTools.", der Ring ist weg, der Haken bleibt rot. Das Plus ist wieder da.
5. In ChurchTools: Personen → dein Profil → Abwesenheiten. Der Eintrag ist da, Grund „Abwesend",
   Kommentar **`[Musikteam]`**.
6. Zurück in der App: den Haken wegnehmen → Leiste, **Speichern** → in ChurchTools ist der Eintrag weg.
7. **Zwei auf einmal:** zwei Termine abhaken, einmal Speichern → Meldung „2 Änderungen gespeichert",
   in ChurchTools zwei Einträge. Dann beide wieder weg, Speichern.
8. **Unter „Termine" fehlt Vergangenes:** Auch der laufende Monat zeigt nur Termine ab heute.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/Availability.tsx`, `ui/bedienung/ZeitraumKnopf.tsx`, `client/src/hooks/useAvailability.ts`, `server/src/services/absences.ts`, `server/src/controllers/absencesController.ts`, `shared/absences/index.ts`
- **Automatisiert:** teilweise – `client/src/pages/Availability.test.tsx` (vorgemerkt statt geschrieben, zweiter Tipp, Verwerfen, kein Plus während der Vormerkung, Fehler behält die Vormerkung), `client/src/hooks/useAvailability.test.tsx` (erst anlegen, dann löschen, nacheinander; nach Fehlschlag neu holen), `server/src/services/absences.test.ts`; von Hand bleibt, dass ChurchTools die Einträge wirklich anlegt und der Grund stimmt (`CHURCHTOOLS_ABSENCE_REASON_ID`)
- **Historie:** #177 (Runde 8, 19.09.2026)

</details>

### TF-VERF-02 · Ein Termin in einem Zeitraum: Rückfrage statt stillem Löschen

**Das brauchst du:** Wie TF-VERF-01, plus eine Abwesenheit **über mehrere Tage**, die du **direkt in
ChurchTools** anlegst – Grund **„Urlaub"**, Kommentar „Test-Urlaub" (**ohne** `[Musikteam]`), über einen
kommenden Termin.

**Das muss passieren:** Der Termin im Urlaub hat den Haken (Kachel grau, Unterzeile „Urlaub · Mi,
14.10. – Di, 20.10."). Den Haken wegzunehmen fragt nach: **Zeitraum löschen** (vorgemerkt) oder
**Zeitraum anpassen** (Fenster) oder Abbrechen. Beim Anpassen bleibt der Eintrag **Urlaub** und
bekommt **keinen** Marker.

1. In ChurchTools den Urlaub anlegen. In der App **Abwesenheiten** öffnen (nach unten ziehen zum
   Aktualisieren).
2. Beim Termin im Urlaub das Kästchen antippen → Fenster **„Teil eines Zeitraums"** mit dem Satz
   „… gehört zu Urlaub, Mi, 14.10. – Di, 20.10. (Test-Urlaub)". **Abbrechen** → nichts vorgemerkt.
3. Erneut antippen → **Zeitraum anpassen**: Das Fenster „Abwesenheit ändern" zeigt Von/Bis, Kommentar
   und **Grund „Urlaub"**. **Bis** um einen Tag kürzen, **Speichern** → „Geändert." In ChurchTools steht
   genau **ein** Eintrag mit den neuen Daten, Grund weiterhin **Urlaub**, ohne Marker.
4. Erneut antippen → **Zeitraum löschen**: Fenster zu, der Haken ist weg, Leiste „1 Änderung
   vorgemerkt". Ein weiterer Tipp auf das Kästchen nimmt die Löschung **ohne Rückfrage** zurück.
5. Noch einmal löschen vormerken, **Speichern** → in ChurchTools ist der Urlaub weg.
6. **Gegenprobe:** Ein eigener Eintages-Eintrag (TF-VERF-01) fragt beim Wegnehmen **nicht** nach.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/abwesenheiten/ZeitraumFrage.tsx`, `client/src/pages/Availability.tsx`, `ui/abwesenheiten/AbsenceSheet.tsx`, `server/src/services/absences.ts`, `shared/absences/index.ts`
- **Automatisiert:** teilweise – `client/src/pages/Availability.test.tsx` (Rückfrage, löschen vormerken, zurücknehmen, anpassen öffnet das Fenster), `server/src/services/absences.test.ts` (Grund und fehlender Marker bleiben beim Ändern), `server/src/services/absenceGrund.test.ts`; von Hand bleibt der echte ChurchTools-Eintrag
- **Historie:** #177 (Runde 8, 19.09.2026)

</details>

### TF-VERF-03 · Ohne Gruppen-Mitgliedschaft kein Tab

**Das brauchst du:** Ein Konto, das in **keiner** der gewählten Gruppen aktives Mitglied ist (oder:
Admin leert die Gruppen-Zuweisung).

**Das muss passieren:** Unten gibt es **keinen** Tab „Abwesenheiten" – nur Termine, Lieder, Einstellungen. War
der Tab vorher geöffnet, landet man nach dem Neuladen auf „Termine", nicht auf einer leeren Seite.

1. Mit diesem Konto anmelden, Tab-Leiste ansehen.
2. Gegenprobe mit einem Musikteam-Konto: Tab ist da.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/services/ctCapabilities.ts`, `client/src/App.tsx`, `client/src/components/TabBar.tsx`
- **Automatisiert:** teilweise – `server/src/services/churchtools.capabilities.test.ts` (`computeAvailabilityAllowed`); der Rückfall auf „Termine" ist Handarbeit
- **Historie:** #177

</details>

### TF-VERF-04 · Zeitraum über das Plus eintragen, unter „Einträge" ändern und löschen

**Das brauchst du:** Wie TF-VERF-01.

**Das muss passieren:** Das Plus öffnet **„Zeitraum eintragen"** direkt mit Schnellwahl – am Handy das runde Plus
unten rechts, am iPad/Rechner der grüne Knopf **„+ Zeitraum eintragen“** oben rechts (wie „+ Gruppe erstellen“ in
ChurchTools); solange Häkchen vorgemerkt sind, gibt es beides nicht. Nach dem Eintragen
steht der Zeitraum unter **Einträge → Anstehend** mit den Terminen, die er trifft. Ein Tipp auf die
Zeile öffnet „Abwesenheit ändern"; nach dem Speichern steht in ChurchTools **genau ein** Eintrag mit
den neuen Werten – der alte ist weg, der Marker `[Musikteam]` geblieben (so schreibt es der NAS-Server; in ChurchTools
siehe TF-VERF-09). Alle Einträge sehen gleich aus – seit 04.11.2026 gibt es kein graues „in ChurchTools eingetragen“
mehr.

1. Am Handy unten rechts auf das **Plus**, am Rechner oben auf **„+ Zeitraum eintragen“** → Fenster „Zeitraum
   eintragen", Von = nächster Termin. **„1 Woche"**
   antippen: Von/Bis springen auf sieben Tage, der Knopf heißt „Eintragen (7 Tage)". **Eintragen** →
   Meldung „Eingetragen …". Gegenprobe: **„Wochenende"** trifft Samstag+Sonntag.
2. Oben auf **Einträge**: Unter **Anstehend (n)** steht der Zeitraum, Unterzeile „trifft So, …" mit den
   Terminen darin. Der Zähler am Schalter stimmt. Unter „Termine" haben die getroffenen Termine den
   Haken, Unterzeile mit Zeitraum.
3. Die Zeile antippen → „Abwesenheit ändern" mit Von, Bis, Kommentar, Grund. **Bis** zwei Tage nach
   hinten, Kommentar ändern, **Speichern** → „Geändert.", die Zeile zeigt den neuen Zeitraum.
4. In ChurchTools nachsehen: **ein** Eintrag mit den neuen Daten und Kommentar `[Musikteam] …` –
   kein zweiter, kein alter.
5. Die Zeile erneut antippen → **Löschen** → im Fenster die Rückfrage **„Abwesenheit löschen?"** mit Grund und
   Zeitraum; **Behalten** bricht ab. Noch einmal **Löschen** → **Ja, löschen** → „Gelöscht.", in ChurchTools ist
   der Eintrag weg. Seit 04.11.2026 fragt das **jeder** Eintrag – auch einer aus der App (vorher nur einer, der
   direkt in ChurchTools gemacht wurde).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `server/src/services/absences.ts`, `server/src/controllers/absencesController.ts`, `ui/abwesenheiten/AbsenceSheet.tsx`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `client/src/pages/Availability.tsx`
- **Automatisiert:** teilweise – `server/src/services/absences.test.ts` (Reihenfolge anlegen→löschen, 403, 409, Fehlschlag beim Aufräumen), `ui/abwesenheiten/AbsenceSheet.test.tsx`, `client/src/pages/Availability.test.tsx` (Plus mit nächstem Termin, Einträge nach Monat mit „trifft", Löschen); von Hand bleibt, dass in ChurchTools wirklich nur ein Eintrag übrig bleibt
- **Historie:** #177 (Runde 8, 19.09.2026)

</details>

### TF-VERF-05 · Zeitraum wählen, Früheres ansehen

**Das brauchst du:** Wie TF-VERF-01, dazu eine Abwesenheit in der Vergangenheit (in ChurchTools ein
Datum vor heute eintragen – das lässt die App nicht zu).

**Das muss passieren:** Der **Zeitraum-Knopf** ist derselbe wie in Dienstplaner › Planen (seit 28.10.2026, vorher
Monats-Kapseln). Gezeigt wird nur nach vorn; beim Öffnen „ab heute“ (die nächsten vier Wochen). Vergangenes steht
unter **Einträge → Früher**, nur zum Ansehen.

1. Der Knopf zeigt die Spanne der nächsten vier Wochen und darunter „n Termine · ab heute“. Antippen → Menü: **Ab
   heute** (die nächsten 4 Wochen), darunter **Monat** mit Jahr ‹ › und zwölf Monatsfeldern (der laufende mit Punkt,
   die vergangenen gesperrt), darunter **Eigener Zeitraum** von–bis mit „Anzeigen“. Tipp daneben oder Escape schließt
   es.
2. Monatsfeld **Nov** → Knopf „November 2026“, darunter die Überschrift „November 2026“ und seine Termine.
3. **Eigener Zeitraum** über zwei Monate → je Monat eine Überschrift mit eigener Zahl. Ein Zeitraum ohne Termine sagt
   „Kein Termin in diesem Zeitraum.“ Ein Zeitraum weit über ein Jahr hinaus lädt kurz nach und zeigt dann seine
   Termine.
4. **Einträge → Früher (n):** Der vergangene Eintrag steht dort, blass. Antippen → Fenster
   „Vergangene Abwesenheit", Felder gesperrt, kein Speichern, kein Löschen; geschlossen wird mit dem X.
5. **Anstehend** zeigt ihn nicht; unter „Termine" gibt es nichts aus der Vergangenheit.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/bedienung/ZeitraumKnopf.tsx`, `shared/ct/zeitraum.ts`, `shared/ct/monate.ts`, `client/src/pages/Availability.tsx`, `ui/abwesenheiten/AbsenceSheet.tsx`, `server/src/services/absences.ts`
- **Automatisiert:** teilweise – `ui/bedienung/ZeitraumKnopf.test.tsx`, `shared/ct/zeitraum.test.ts`, `shared/ct/monate.test.ts`, `client/src/pages/Availability.test.tsx` (ab heute vier Wochen, Monatsfelder mit gesperrter Vergangenheit, eigener Zeitraum über zwei Monate, leerer Zeitraum, Nachladen über ein Jahr hinaus, Früher nur lesbar), `server/src/services/absences.test.ts` (Fenster bis zu einem Tag, höchstens ein Jahr); von Hand bleibt die Bedienung am Gerät
- **Historie:** #177 (Runde 8, 19.09.2026); Zeitraum-Knopf statt Monatsleiste 28.10.2026 (Entwurf A, Alwin); Monatsfelder statt „Dieser/Nächster Monat“ E9-3 (05.11.2026)

</details>

### TF-VERF-06 · Termine nach Art filtern (mit Admin-Pflege)

**Das brauchst du:** Ein Admin-Konto und ein Konto mit dem Tab „Abwesenheiten". Einen Monat, in dem
Termine mit verschiedenen Namen liegen (z. B. „Gottesdienst", „Gebetsabend", „Probe").

**Das muss passieren:** Der Admin legt die Arten fest, im **Filter**-Menü (derselbe Knopf wie im Dienstplaner,
seit 28.10.2026) steht je Art ein Häkchen, Liste und Zahl folgen den Häkchen, und beim nächsten Öffnen steht der
Filter noch so.

1. **Als Admin:** Einstellungen › Verwaltung → **„Termin-Arten“**. Zwei Arten anlegen:
   Name „Gottesdienst", Suchwort „Gottesdienst"; Name „Gebetsabend", Suchwort „Gebet". Speichern.
   Die Reihe zeigt „2 Arten".
2. Tab „Abwesenheiten" → „Termine". Rechts steht der Knopf **„Filter“**. Antippen → Menü „Veranstaltungen“ mit
   Häkchen bei „Gottesdienst“, „Gebetsabend“ und – falls es Termine mit anderem Namen gibt – **„Sonstige“**; alle
   angehakt.
3. **„Gebetsabend“** abhaken: Gebetsabende verschwinden, die Zahl am Zeitraum-Knopf passt, der Filter-Knopf ist blau
   getönt und trägt eine **1**.
4. Zusätzlich **„Sonstige“** abhaken: Nur noch Gottesdienste (auch „Gottesdienst mit Abendmahl“), der Knopf trägt
   **2**. Beide wieder anhaken → alles ist zu sehen, keine Zahl.
5. Alle abhaken oder „Keine“ tippen → „Nichts eingeblendet …“ – der Filter ist sichtbar aktiv; „Alle“ zeigt alles wieder.
6. **Häkchen bleibt:** Einen Gottesdienst als abwesend abhaken (Leiste „Speichern" erscheint), dann „Gottesdienst“
   im Filter abhaken: Die Leiste bleibt. Wieder anhaken: Der Haken „Abwesend“ steht noch.
7. **Merken:** „Gebetsabend“ abhaken, App schließen und neu öffnen → der Filter steht noch so.
   **Alte Wahl:** Wer vor dem 28.10.2026 „nur Gottesdienst“ gewählt hatte, sieht beim ersten Öffnen Gottesdienst
   angehakt und alle anderen Arten abgehakt.
8. **Ohne Arten:** Der Admin löscht alle Arten und speichert. Im Tab gibt es den Filter-Knopf **nicht**.
9. **Halbe Zeile:** Im Admin-Fenster eine Art nur mit Namen anlegen und speichern → Meldung, nichts
   gespeichert.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/pages/Availability.tsx`, `ui/abwesenheiten/terminFilter.ts`, `ui/bedienung/FilterKnopf.tsx`, `client/src/components/TerminArtenManager.tsx`, `client/src/pages/Settings.tsx`, `client/src/components/VerwaltungFenster.tsx`, `client/src/components/VerwaltungZeilen.tsx`, `client/src/hooks/useVerwaltung.ts`, `client/src/utils/devicePrefs.ts`, `server/src/services/siteConfig.ts`
- **Automatisiert:** überwiegend – `ui/abwesenheiten/terminFilter.test.ts` (Suchwort, Reihenfolge, Sonstige, Ausblenden, Umrechnen der alten Wahl), `ui/bedienung/FilterKnopf.test.tsx`, `client/src/pages/Availability.test.tsx` (Häkchen, Zahl am Knopf, mehrere ausblenden, Sonstige, Merken, alte Wahl umgerechnet, Häkchen übersteht den Wechsel, kein Filter ohne Arten), `client/src/components/TerminArtenManager.test.tsx` (trimmen, halbe Zeile, löschen), `server/src/services/siteConfig.test.ts` (Schema, Rundlauf, doppelte IDs); von Hand bleibt der Weg über den echten Admin-Bereich
- **Historie:** #400 (20.09.2026), Wunsch Alwin; erster Bau nach Kalender verworfen (bei der ECG ein Kalender für alles); Filter-Knopf mit Häkchen wie im Dienstplaner statt Kapseln „eins oder alles“ 28.10.2026

</details>

### TF-VERF-07 · Zwei Termine an einem Tag einzeln abhaken

**Das brauchst du:** Einen Tag mit **zwei** Terminen in ChurchTools (z. B. Gottesdienst 10:00 und
Jugendtreff 16:00) und Zugriff auf ChurchTools zum Nachsehen.

**Das muss passieren:** Die beiden Termine sind unabhängig. Ein Haken am Vormittagstermin lässt den
Nachmittag frei – in ChurchTools steht eine Abwesenheit **mit Uhrzeit**, nicht für den ganzen Tag
(Wunsch Alwin, 22.09.2026: „manchmal hab ich morgens keine Zeit kann aber nachmittags").

1. Tab **Abwesenheiten**, den Monat mit den beiden Terminen wählen. Beide stehen untereinander, die
   Datumskachel zeigt links die Uhrzeit.
2. Beim **ersten** Termin **Abwesend** abhaken → nur dieser bekommt den Haken, der zweite bleibt
   leer. Unten die Leiste, **Speichern**.
3. Nach dem Speichern: Der erste Termin ist rot, der zweite **unverändert frei**.
4. In ChurchTools nachsehen (Personen → dein Profil → Abwesenheiten): Der Eintrag trägt die
   **Uhrzeit des Termins**, nicht „ganztägig".
5. Jetzt auch den **zweiten** Termin abhaken und speichern → **zwei** Einträge am selben Tag.
6. Unter **Einträge** stehen beide getrennt, jeder mit seiner Uhrzeit („Abwesend · 10:00 – 12:00").
7. **Ganztägig bleibt ganztägig:** Über das **Plus** einen Zeitraum eintragen, der diesen Tag
   enthält → **beide** Termine zeigen den Haken (ein Urlaub gilt für den ganzen Tag).
8. Einen Eintrag mit Uhrzeit antippen, nur den **Kommentar** ändern, speichern → die Uhrzeit bleibt
   erhalten, der zweite Termin ist weiterhin frei.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/absences/index.ts`, `client/src/pages/Availability.tsx`, `ui/abwesenheiten/absenceDatum.ts`, `client/src/hooks/useAvailability.ts`, `server/src/services/absences.ts`, `server/src/services/ctWrite.ts`, `server/src/controllers/absencesController.ts`
- **Automatisiert:** teilweise – `ui/abwesenheiten/absenceDatum.test.ts` (Fenster trennt Vormittag/Nachmittag, ganztägig deckt beides, Grenzen offen), `client/src/pages/Availability.test.tsx` (Haken lässt den zweiten Termin frei), `server/src/services/absences.test.ts` (Doppel-Erkennung mit Fenster, Uhrzeit überlebt eine Änderung); von Hand bleibt, dass ChurchTools die Uhrzeit wirklich speichert und anzeigt
- **Historie:** Alwin 22.09.2026 („das muss in der logik geändert werden"). Am 24.09.2026 lehnte ChurchTools jeden Eintrag mit Uhrzeit ab (Schritt 2 → Fehlermeldung), ohne neue Versionsnummer – seitdem gehen die Tage als Zeitpunkte hinaus (`fuerChurchTools`). **Schritt 4 ist deshalb der wichtigste:** Er bemerkt, wenn ChurchTools sein Verhalten wieder ändert.

</details>

### TF-VERF-08 · Ein Termin kurz nach Mitternacht steht am richtigen Tag

**Das brauchst du:** Einen Termin in ChurchTools, der **zwischen 0 und 2 Uhr** beginnt (z. B. eine
Silvester-Andacht am 01.01. um 0:30), und Zugriff auf ChurchTools zum Nachsehen.

**Das muss passieren:** Der Termin steht an **seinem** Tag – nicht am Vortag. ChurchTools rechnet
Zeiten intern in UTC, und 0:30 Uhr deutscher Zeit ist dort noch der Vortag (#414).

1. Tab **Termine** → der Termin steht am **01.01.**, nicht am 31.12.
2. Tab **Abwesenheiten**, den Monat wählen → der Termin steht ebenfalls am **01.01.**
3. **Abwesend** abhaken, **Speichern** → keine Fehlermeldung, der Termin ist rot.
4. In ChurchTools nachsehen (Personen → dein Profil → Abwesenheiten): Der Eintrag steht am **01.01.**
   mit der Uhrzeit des Termins.
5. Die App neu laden → der Haken ist noch da (Eintrag und Termin passen zusammen).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/utils/isoTag.ts`, `server/src/config.ts`, `server/src/services/absences.ts`, `server/src/services/ctWrite.ts`, `shared/ct/mapEvent.ts`, `server/src/services/setlistBuilder.ts`
- **Automatisiert:** überwiegend – `server/src/utils/isoTag.test.ts` (Winter-/Sommerzeit, 23:59, Versatz, andere Zeitzone), `server/src/services/absences.test.ts` (0:30 Uhr gehört zum deutschen Tag, Termin über Mitternacht endet am Folgetag), `server/src/config.zeitzone.test.ts`; von Hand bleibt, dass ChurchTools den Eintrag am selben Tag anlegt
- **Historie:** #414 (24.09.2026). An der Test-Instanz gemessen: ChurchTools legt eine Abwesenheit ab `2026-12-03T23:30:00Z` selbst am **04.12.** an – es rechnet also in deutscher Zeit, genau wie die App jetzt

</details>

### TF-VERF-09 · Abwesenheiten in der Musik-App in ChurchTools (Erweiterung)

**Das brauchst du:** Die Musik-App als Erweiterung in der **Test-Instanz**, ein Konto ohne Admin-Recht, das die
Musik-App öffnen darf (z. B. Spike – auch ohne Musikteam), und Zugriff auf ChurchTools zum Nachsehen (Personen →
Profil → Abwesenheiten).

**Das muss passieren:** Der Reiter **„Abwesenheiten"** ist da (bis E7-2b fehlte er in der Erweiterung) und arbeitet
direkt mit ChurchTools – ohne den NAS-Server. Neue Einträge tragen **kein** `[Musikteam]`; Ändern bleibt **derselbe**
Eintrag; Löschen fragt immer nach.

1. Musik-App in ChurchTools öffnen → unten der Reiter **Abwesenheiten** – für **jeden**, der die App öffnet, auch ohne
   Musikteam-Gruppe (Rechtekonzept E2, 04.11.2026; auf dem NAS weiter nur das Musikteam).
2. Einen Termin **Abwesend** abhaken, **Speichern** → „1 Änderung gespeichert …". In ChurchTools: ein Eintrag mit
   der **Uhrzeit des Termins**, Grund **Abwesend**, Kommentar **leer** (kein `[Musikteam]`).
3. Denselben Termin noch einmal in einem zweiten Tab abhaken und speichern → in ChurchTools steht **kein zweiter**
   Eintrag.
4. Über **+ Zeitraum eintragen** eine Woche mit Grund **Urlaub** eintragen. Unter **Einträge** antippen, **Bis**
   verlängern und den Kommentar ändern → **Speichern**. In ChurchTools: derselbe Eintrag (gleiche Stelle in der Liste),
   neue Daten, Grund **Urlaub** geblieben.
5. Einen Eintrag, der direkt in ChurchTools gemacht wurde, unter **Einträge** öffnen → er sieht aus wie alle anderen
   (kein Grau). **Löschen** → Rückfrage → **Ja, löschen** → in ChurchTools ist er weg.
6. Aufräumen: die Einträge aus Schritt 2–4 löschen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/absences/abwesenheiten.ts`, `ui/ct/abwesenheitPort.ts`, `ui/abwesenheiten/ctDienst.ts`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `client/src/services/availability.ts`, `client/src/services/ctLesen.ts`
- **Automatisiert:** überwiegend – `shared/absences/abwesenheiten.test.ts` (Nachbau von ChurchTools wie gemessen: Doppel, PUT ersetzt ganz, Tage + Uhrzeit = 400, Lesefenster einen Tag weiter, DELETE ohne Wirkung), `ui/abwesenheiten/ctDienst.test.ts` (Meldungen, vorgewählter Grund, Termine), `client/src/services/ctTeilen.test.ts` (Recht wie im Server); von Hand bleibt, dass ChurchTools die Einträge wirklich so zeigt
- **Historie:** Dienstplaner E7-2a/E7-2b (04.11.2026): nur noch die Erweiterung zählt, kein Kennzeichen mehr

</details>

### TF-VERF-10 · Abwesenheiten im Dienstplaner, mit den eigenen Diensten

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein Konto ohne Admin-Recht mit mindestens einem
kommenden Dienst (eingeteilt) und einer offenen Anfrage (z. B. Spike), Zugriff auf ChurchTools zum Nachsehen.

**Das muss passieren:** Der Reiter **„Verfügbarkeit"** (bis E5c-1c „Abwesenheiten", Adresse `#/abwesenheiten` bleibt) zeigt
dieselbe Seite wie die Musik-App (Zeitraum, Filter, Speichern-Leiste, Fenster) – für jeden, ohne eigenes
Recht. Seit V-3 (TF-VERF-23) geht sie mit **„Abwesenheiten“** auf: der Haken „Abwesend“ je Termin, „Nein" ist dieselbe Abwesenheit
(Ja/Vielleicht unter „Zusagen“: TF-VERF-11). Unter jedem Termin stehen die eigenen Dienste; wer bei einem Termin mit Dienst
abhakt, sieht in Rot, dass er auch den Dienst absagen soll.

1. Dienstplaner öffnen → Reiter **Verfügbarkeit** (am Handy unten, am Rechner oben). Statt „Hier trägst du bald ein …"
   steht die Terminliste ab heute, darüber **eine Werkzeugzeile** (seit B4): in der Mitte der **Zeitraum** mit ‹ ›, rechts – wenn eine
   Veranstaltung mehrfach vorkommt – **Filter**, **⋯** und der grüne Knopf **+ Zeitraum eintragen**. Links steht der Umschalter
   **Abwesenheiten | Zusagen** nur, wenn eine Dienstgruppe von dir nach Zusagen fragt (TF-VERF-23). Eine leere Notiz (unter „Zusagen“)
   heißt leise **+ Notiz**, eine vorhandene zeigt nur ihren Text. **Handy:** rechts der Filter mit Rahmen, darunter der Zeitraum
   über die ganze Breite, statt des grünen Knopfs das runde Plus.
2. Unter dem Termin mit Dienst: **„Du bist eingeteilt: …"**, unter dem mit Anfrage **„Angefragt: …"**.
3. Beim Termin mit Dienst **Abwesend** abhaken (mit Zusagen-Gruppe: unter „Zusagen“ **Nein** wählen) → die Zeile darunter wird rot: **„… – bitte auch den Dienst absagen"**.
   **Speichern** → in ChurchTools ein Eintrag mit der Uhrzeit des Termins, ohne Kennzeichen. Der Dienst selbst bleibt
   (absagen geht über „Dienste" bzw. die Startseite).
4. Über **+ Zeitraum eintragen** eine Woche eintragen; sie steht oben in **„Deine Zeiträume“**, ein Tipp öffnet das Ändern-Fenster (Löschen mit Rückfrage) – wie TF-VERF-04; die volle Liste unter **⋯ → Alle Einträge …**.
5. Startseite: die Karte **„Verfügbarkeit"** führt in diesen Reiter.
6. Aufräumen: Einträge aus 3–4 löschen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/Abwesenheiten.tsx`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `ui/abwesenheiten/ctDienst.ts`, `shared/dienstplan/meineDienste.ts`, `dienstplaner/src/ladeBeiwerk.ts`
- **Automatisiert:** überwiegend – `dienstplaner/src/Abwesenheiten.test.tsx` (Termine ab heute, Dienst-Hinweis, rote Warnung, Speichern mit Fenster, Neuladen, Filter, Fehler), `dienstplaner/src/Abwesenheiten.werkzeug.test.tsx` (Werkzeugzeile ohne Zusagen-Gruppe: Reihenfolge, ‹ ›, Handy), `ui/bedienung/ZeitraumLeiste.test.tsx`, `ui/bedienung/AnsichtWahl.test.tsx`, `shared/dienstplan/meineDienste.test.ts`; Kern und Anschluss wie TF-VERF-09; von Hand bleibt, dass ChurchTools den Eintrag so zeigt und die eigenen Dienste stimmen
- **Historie:** Dienstplaner E7-2c (04.11.2026), Entwurf `e7-2-abwesenheiten.html`

</details>

### TF-VERF-11 · „Verfügbarkeit“ – Ja, Vielleicht, Nein

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein Konto ohne Admin-Recht, das Mitglied einer
ChurchTools-Gruppe ist, die an einem Dienst hängt (also in einer Dienstgruppe), und für diese Dienstgruppe den Speicher
„Antworten …" mit Rechten (sehen, anlegen, ändern, löschen). Dazu ein zweites Konto ohne diesen Speicher – und eine Person
mit dem Recht, Kategorien anzulegen (Admin) für den Einrichten-Weg. Zugriff auf ChurchTools zum Nachsehen.

**Das muss passieren:** (Seit V-3 stehen die drei Knöpfe unter **Verfügbarkeit → Zusagen**, nur an Terminen mit Diensten deiner Zusagen-Gruppe – TF-VERF-23;
bis dahin „Zusagen“ im Umschalter wählen.) Jeder Termin hat drei Knöpfe **Ja · Vielleicht · Nein**; der gewählte ist gefärbt (Ja grün,
Vielleicht gelb, Nein rot) und fett. Eine Wahl ist nur **vorgemerkt** (blauer Ring), bis unten **Speichern** gedrückt ist –
dann steht „Nein" als Abwesenheit mit der Terminzeit in ChurchTools, Ja/Vielleicht im Speicher der Dienstgruppe. Am Handy
stehen die drei Knöpfe als eigene Zeile unter dem Termin, gleich breit.

1. Reiter **Verfügbarkeit** öffnen, im Umschalter **Zusagen** wählen. Beim ersten Termin **Ja**, beim zweiten **Vielleicht**, beim dritten **Nein** wählen →
   unten steht **„3 Änderungen vorgemerkt"**. **Verwerfen** → alles zurück. Nochmal wählen, **Speichern** →
   „3 Änderungen gespeichert". Neu laden (F5): die Wahl steht noch genauso da.
2. In ChurchTools nachsehen: bei „Nein" eine Abwesenheit mit der Zeit des Termins (Ende eine Minute früher); Ja und
   Vielleicht dort **nicht** als Abwesenheit.
3. **Nein → Ja** beim dritten Termin → die Abwesenheit verschwindet nach „Speichern" aus ChurchTools, Ja steht da.
   **Ja → Nein** → Abwesenheit entsteht, die Ja-Antwort ist weg (auch nach dem Neuladen nicht wieder da).
4. Nochmal auf den gewählten Knopf tippen → keine Antwort (bei Nein: Abwesenheit weg nach „Speichern").
5. In ChurchTools zu einem Termin mit gespeichertem Ja eine Abwesenheit von Hand eintragen → die Seite zeigt **Nein**.
6. **Zeitraum:** Bei einem Termin in einem mehrtägigen Urlaub **Ja** wählen → Rückfrage „Teil eines Zeitraums"; „Zeitraum
   löschen" merkt das Löschen **und** das Ja vor; Schließen der Rückfrage merkt nichts vor.
7. Zweites Konto (ohne Speicher): **Ja** und **Vielleicht** sind grau, oben steht „Ja/Vielleicht ist für deine
   Dienstgruppen noch nicht eingerichtet – Nein geht schon." **Nein** geht. Beim Admin steht daneben **Einrichten**: ein Tipp
   legt den Speicher an, danach sind Ja/Vielleicht frei.
8. Teilfehler (nur mit Test-Aufbau: Recht für eine von zwei Dienstgruppen entziehen): „Speichern" meldet, dass die
   Abwesenheiten gespeichert sind und für welche Dienstgruppe Ja/Vielleicht nicht – die Antwort bleibt vorgemerkt, ein
   zweites „Speichern" trägt die Abwesenheit nicht doppelt ein.
9. Aufräumen: Abwesenheiten und Antworten wieder entfernen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/Abwesenheiten.tsx`, `dienstplaner/src/ladeVerfuegbarkeit.ts`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `ui/abwesenheiten/Abwesenheiten.module.scss`, `shared/dienstplan/verfuegbarkeit.ts`, `dienstplaner/src/start.ts`
- **Automatisiert:** weitgehend – `dienstplaner/src/Abwesenheiten.zusagen.test.tsx` (vormerken, Leiste, Verwerfen, Reihenfolge Abwesenheiten → Speicher, Nein ↔ Ja, Abwesenheit schlägt alte Antwort, Rückfrage bei Zeiträumen, gesperrt, Einrichten, Teilfehler), `dienstplaner/src/ladeVerfuegbarkeit.test.ts` (eigene Dienstgruppen, bereit/gesperrt/einrichtbar, Meldung je Dienstgruppe), Kern `shared/dienstplan/verfuegbarkeit.test.ts`; von Hand bleibt, dass ChurchTools die Abwesenheit mit der Terminzeit zeigt, die Rechte am Speicher stimmen und die Knöpfe am Handy gut zu treffen sind
- **Historie:** Dienstplaner E5c-1c (18.11.2026), Entwurf `e5c-wann-kann-ich.html` Variante 1A

</details>

### TF-VERF-12 · Notiz und „nur bestimmte Dienste“ zu einer Antwort

**Das brauchst du:** Wie TF-VERF-11 – Dienstplaner in der **Test-Instanz**, Konto in einer Dienstgruppe mit bereitem Speicher
„Antworten …“, das an mehreren Diensten (z. B. Gesang, Gitarre, Ton) teilnehmen kann. Zugriff auf ChurchTools zum Nachsehen.

**Das muss passieren:** Unter jedem Termin mit einer Antwort steht ein kleiner Link **Notiz** (mit Text: „Notiz: …“). Er öffnet
ein Fenster **Notiz** mit dem Termin darüber. Eine Notiz ist – wie jede Wahl – nur **vorgemerkt** (blauer Ring am Knopf, die
Leiste zählt mit), bis unten **Speichern** gedrückt ist. Termine ohne Antwort haben keinen Link.

1. Bei einem Termin **Ja** wählen, **Notiz** öffnen: Feld **Kommentar** (Platzhalter „z. B. nur bis 12 Uhr“, höchstens 140
   Zeichen), darunter „Sehen die Planer deiner Dienstgruppe – und wer am Termin eine Vertretung sucht.“ und **Nur bestimmte Dienste** mit einem Schalter je eigenem Dienst, alle an.
2. „nur bis 12 Uhr“ eintragen, **Ton** ausschalten, **Übernehmen** → Link heißt „Notiz: nur bis 12 Uhr“, die Leiste zählt 1.
   **Verwerfen** → Notiz weg. Nochmal, dann **Speichern**; neu laden (F5): Notiz und die Dienste stehen noch da.
3. Alle Dienste ausschalten → „Mindestens ein Dienst muss an bleiben.“, **Übernehmen** ist gesperrt. **Esc** oder **Abbrechen**
   schließt das Fenster, ohne etwas zu übernehmen.
4. Bei einem **gespeicherten** Ja nur die Notiz ändern, **Übernehmen** → eine Änderung vorgemerkt, nach „Speichern“ steht der
   neue Text da (auch ohne dass Antwort oder Dienste sich ändern).
5. Bei einem Termin **Nein** wählen, **Notiz**: nur das Feld Kommentar (kein „Nur bestimmte Dienste“), darunter „Steht als
   Kommentar der Abwesenheit in ChurchTools.“ Text eintragen, **Übernehmen**, **Speichern** → in ChurchTools hat die Abwesenheit
   diesen Kommentar. Den Kommentar bei einer gespeicherten Abwesenheit ändern → nach „Speichern“ ist er dort geändert
   (die Abwesenheit bleibt dieselbe).
6. **Ja mit Notiz → Nein:** Der Kommentar steht im Notiz-Fenster von „Nein“, nach „Speichern“ als Kommentar der Abwesenheit; die
   Dienste und die Ja-Antwort sind weg. **Nein → Ja** (vor dem Speichern): Notiz und Dienste wie vorher.
7. Bei einem Termin in einem **mehrtägigen** Urlaub (Nein): kein Link **Notiz** – der Kommentar gehört dem Zeitraum (unter
   „Einträge“ zu ändern).
8. Aufräumen: Notizen, Abwesenheiten und Antworten wieder entfernen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/abwesenheiten/NotizFenster.tsx`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `shared/dienstplan/verfuegbarkeit.ts`, `dienstplaner/src/Abwesenheiten.tsx`, `dienstplaner/src/start.ts`
- **Automatisiert:** weitgehend – `dienstplaner/src/Abwesenheiten.notiz.test.tsx` (Link, Fenster, vormerken, nur Notiz/Dienste geändert, mindestens ein Dienst, Esc/Abbrechen, Nein-Kommentar an die Abwesenheit, Wechsel Ja ↔ Nein), Kern `shared/dienstplan/verfuegbarkeit.test.ts` (Notiz/Dienste schreiben, nachlesen, alte und kaputte Werte, Vergleich), `dienstplaner/src/ladeVerfuegbarkeit.test.ts` (`eigeneDienste`); von Hand bleibt, dass ChurchTools den Kommentar an der Abwesenheit zeigt und das Fenster am Handy gut zu bedienen ist
- **Historie:** Dienstplaner E5c-2 (18.11.2026), Entwurf `e5c-wann-kann-ich.html` (Notiz-Fenster)

</details>

### TF-VERF-13 · Antworten aus „Verfügbarkeit“ in der Planer-Ansicht „Personen“

**Das brauchst du:** Dienstplaner in der **Test-Instanz**, ein Konto, das den Dienst **planen** darf (Gruppe Musik), und der
Speicher „Antworten Musik“ mit dem Recht „sehen“ darauf. Mehrere Personen, die vorher in „Verfügbarkeit“ geantwortet haben
(Ja, Vielleicht, eine mit Notiz, eine mit „nur Gesang“, eine mit Ja an einem Tag, an dem sie auch abwesend ist), sowie ein
Termin, den niemand beantwortet hat.

**Das muss passieren:** Unter **Planen → Personen** steht über dem Raster die Legende „Antwort der Person: Ja · Vielleicht ·
keine Antwort · Nein oder abwesend · Entwurf“. Jede Zelle ist grün (Ja), gelblich (Vielleicht), rot schraffiert (Nein oder
abwesend) oder weiß (keine Antwort); die Tags „zugesagt“, „angefragt“ und „Entwurf“ stehen unverändert davor.

1. **Planen → Personen** öffnen: Legende und Farben sind da; unter jedem Termin im Spaltenkopf steht fett „n ja · m vielleicht“.
2. Die Zahlen nachzählen: Eine Person, die in zwei Dienst-Blöcken steht (z. B. Gitarre und Gesang), zählt **einmal**.
3. Mit der Maus über eine grüne oder gelbe Zelle: der Tooltip nennt die Antwort, bei einer Notiz mit Text („Ja – nur bis 12 Uhr“).
4. Eine Person, die **„nur für Ton“** geantwortet hat, steht im Block Gesang **weiß**; der Tooltip sagt „Ja – nur für Ton“. Im
   Spaltenkopf ist sie trotzdem mitgezählt.
5. Eine Person mit **Ja und Abwesenheit** am selben Termin: die Zelle ist **rot schraffiert** (Abwesenheit schlägt die Antwort),
   die Person ist im Kopf nicht mitgezählt. Ist sie dort auch eingeteilt, sieht man weiter den roten Rahmen.
6. Einen **Dienst-Block, dessen Antworten man nicht sehen darf** (kein Recht auf „Antworten …“ der Gruppe oder noch nicht
   eingerichtet): Im Block steht „Antworten nicht sichtbar“, die Zellen sind **nicht** weiß eingefärbt-als-„keine Antwort“.
7. Netz kurz trennen und die Seite neu laden: über dem Raster steht „Die Antworten aus „Verfügbarkeit“ konnten nicht geladen
   werden …“ mit **Erneut versuchen**; es gibt keine Legende und keine Zahlen im Kopf. Netz wieder an, Knopf → Farben da.
8. Am Handy: die Legende bricht um (kein Querscrollen der Seite), die Farben sind gut zu unterscheiden; Dunkelmodus: dieselben
   Farben, nur abgedunkelt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/personenAntworten.ts`, `shared/dienstplan/personenRaster.ts`, `shared/dienstplan/verfuegbarkeit.ts`, `dienstplaner/src/ladeAntworten.ts`, `dienstplaner/src/usePersonenAntworten.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `ui/design/_farben.scss`, `ui/design/_variables.scss`
- **Automatisiert:** weitgehend – `shared/dienstplan/personenRaster.antworten.test.ts` (Farbe, Vorrang Abwesenheit, „nur bestimmte Dienste“, Notiz, Kopfzählung), `dienstplaner/src/ladeAntworten.test.ts` (Zweige: kein Recht/fehlt, vorübergehend, 401, mehrere Kategorien), `dienstplaner/src/usePersonenAntworten.test.tsx` (bisherige Antworten bleiben), `dienstplaner/src/Planen.personen.antworten.test.tsx` (Zelle, Kopf, Legende, Hinweis, Fehlerkasten), Kern `shared/dienstplan/verfuegbarkeit.test.ts` (eine Regel „neuester Stand“ für eigene und alle); von Hand bleibt, dass Farben und Schraffur gut zu unterscheiden sind (hell/dunkel, Handy) und ChurchTools die Rechte am Speicher so vergibt
- **Historie:** Dienstplaner E5c-3 (19.11.2026), Entwurf `e5c-wann-kann-ich.html` Bereich 2, Variante D

</details>

### TF-VERF-14 · „Wer kann?“ und Zauberstab mit den Antworten aus „Verfügbarkeit“

**Das brauchst du:** Wie TF-VERF-13 – Dienstplaner in der **Test-Instanz**, ein Konto, das die Dienstgruppe (Musik) **planen** darf, der
Speicher „Antworten Musik“ mit dem Recht „sehen“, und für einen Termin mit **freiem Platz** mindestens: eine Person mit Ja, eine mit
Vielleicht und Notiz, eine ohne Antwort, eine in ChurchTools **abwesende** und eine mit „nur für Ton“ (der Platz ist Gesang).

**Das muss passieren:** „Wer kann?“ zeigt die Abschnitte „Hat Ja gesagt“, „Vielleicht“, „Keine Antwort“ mit Zahlen und darunter
eingeklappt „Kann nicht / abwesend“. Der Zauberstab schlägt für diesen Platz die Person mit Ja vor, auch wenn eine andere mehr
ChurchTools-Punkte hat.

1. Freien Platz im Gesang antippen: Die Abschnitte stehen in der Reihenfolge Ja, Vielleicht, Keine Antwort; „Kann nicht / abwesend“ ist zu
   und zeigt die Zahl.
2. Die Person mit Notiz: Unter dem Namen steht kursiv „Vielleicht: „…““.
3. „Kann nicht / abwesend“ aufklappen: Die abwesende Person (Grund steht rot) und die „nur für Ton“-Person („Ja – nur für Ton“) stehen darin,
   sind aber antippbar – ein Tipp legt einen Entwurf an (Warnung wie bisher).
4. Mehr als 6 Kandidaten: Das Suchfeld filtert über alle Abschnitte, Abschnitte ohne Treffer verschwinden.
5. Zauberstab (Gruppe oder „Personen“, Dienst Gesang): Der Vorschlag für den Platz ist die Person mit Ja; im Auswahlfeld steht hinter dem
   Namen „– Ja“, „– Vielleicht …“; die „nur für Ton“-Person steht unter „Passt eher nicht“ mit „Antwort gilt nicht für diesen Dienst“.
6. Dienstgruppe, deren Antworten man **nicht sehen** darf (oder Termin-Admin ohne Planrecht): „Wer kann?“ ist **eine** Liste wie früher,
   der Zauberstab rechnet wie früher – kein Hinweis, keine Abschnitte.
7. Netz kurz trennen (oder die Kategorie sperren) und „Wer kann?“ öffnen: eine Liste wie früher plus der Hinweis „Antworten aus „Wann kann
   ich?“ gerade nicht geladen“ mit **Nochmal versuchen**; im Zauberstab steht der Hinweis über den Vorschlägen. Niemand steht dann unter
   „Keine Antwort“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/personenAntworten.ts`, `shared/dienstplan/werKann.ts`, `shared/dienstplan/zauberstab.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/WerKann.module.scss`, `dienstplaner/src/ZauberstabFach.tsx`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/TerminAnsicht.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/personenAntworten.einordnung.test.ts` (Einordnung Ja/Vielleicht/keine/kann nicht, Sichtbarkeit, Abschnitte), `shared/dienstplan/zauberstab.antworten.test.ts` (Stufen vor Punkten, Grenze −100, „nur andere Dienste“, ohne Antworten wie bisher), `dienstplaner/src/WerKann.antworten.test.tsx` (Abschnitte, Zahlen, eingeklappt, Notiz, Suche, nicht sichtbar, Fehlerhinweis), `dienstplaner/src/ZauberstabFach.antworten.test.tsx`, `dienstplaner/src/Planen.test.tsx` (Lader aus Planen bis ins Fenster); von Hand bleibt der Eindruck am Handy und mit echten ChurchTools-Rechten
- **Historie:** Dienstplaner E5c-4 (19.11.2026), Entwurf `e5c-wann-kann-ich.html` Bereich 3, Variante A

</details>

### TF-VERF-15 · „Erinnern“: Mail an alle, die noch nicht geantwortet haben

**⚠️ Das verschickt echte Mails.** Nur auf der **Test-Instanz** und nur an **dich selbst** (oder ein eigenes Test-Konto) ausprobieren – die
anderen Personen vor dem Senden **abwählen**.

**Das brauchst du:** Dienstplaner in der **Test-Instanz**, ein Konto, das die Dienstgruppe (Musik) **planen** darf, der Speicher „Antworten
Musik“ mit dem Recht „sehen“, mehrere kommende Termine mit Musik-Diensten und ein Mitglied der Gruppe (du oder ein Test-Konto mit Mail-Adresse), das
für mindestens einen Termin **weder Ja/Vielleicht noch Nein** (Abwesenheit) eingetragen hat und dort nicht eingeteilt ist. (Bei einer Dienstgruppe mit **Nur abwesend** zählt seit V-4 statt Ja/Vielleicht, ob die Person in der laufenden Abfrage **Fertig** getippt hat – TF-VERF-24.)

**Das muss passieren:** In Planen liegt „Erinnern“ im **⋯**-Menü (mit „Teilen“; seit B3, vorher ein Knopf in der Zeile). Das Fenster nennt die Fehlenden mit ihren offenen Terminen, zeigt vorher
die Mail und verschickt je Person eine eigene.

1. In Planen **⋯ → Erinnern** tippen: Die Unterzeile nennt den gezeigten Zeitraum, die Dienstgruppen stehen als Knöpfe mit der Zahl der Fehlenden da;
   die erste Gruppe mit Fehlenden ist gewählt. Eine Gruppe, deren Antworten du nicht sehen darfst, ist gesperrt – mit Grund darunter.
2. Alle Personen außer dir abwählen („An 1 Person senden“). Bei dir „Vorschau“ antippen: Betreff, „Hallo <Vorname>,“, deine offenen Termine und der Knopf
   „Im Dienstplaner eintragen“.
3. „Text anpassen“: Betreff und Text ändern (auch ein `<` und `&` eintippen) – die Vorschau zeigt es, in der Mail steht der Text unverändert als Text.
4. „Eine Kopie an mich“ anhaken und senden: „1 Mail verschickt.“ Im Postfach kommt **eine** Mail an (plus genau **eine** Kopie, nicht mehrere); der Knopf
   „Im Dienstplaner eintragen“ öffnet „Verfügbarkeit“ der Erweiterung; darunter hängen die Termin-Knöpfe von ChurchTools.
5. Mit Ja/Nein beantworten und das Fenster neu öffnen: Du stehst nicht mehr in der Liste. An einem Termin, an dem du eingeteilt bist, auch nicht.
6. Konto ohne das Recht, Mails zu Terminen zu schicken (falls vorhanden): „ChurchTools erlaubt dir nicht, Mails zu Terminen zu schicken.“, nichts verschickt.
7. Netz trennen und senden (mit zwei Test-Konten): angehalten, „X von Y verschickt“; die Person, bei der es hakte, steht als „unklar, ob die Mail rausging“ und
   ist **nicht vorgewählt**. „An die übrigen senden“ schickt niemandem etwas doppelt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/erinnern.ts`, `dienstplaner/src/erinnernSenden.ts`, `dienstplaner/src/ErinnernFenster.tsx`, `dienstplaner/src/ErinnernErgebnis.tsx`, `dienstplaner/src/ladeErinnern.ts`, `dienstplaner/src/Planen.tsx`, `ui/erweiterung/kuerzel.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/erinnern.test.ts` (Regel „wer fehlt“, gesperrte Lage, Empfänger über Gruppen, Mail-Text mit Maskierung), `dienstplaner/src/erinnernSenden.test.ts` (alle Zweige: Erfolg, abgelehnt, 422, 401, 403, 429/5xx/Netz = unklar, Kopie nur einmal, nur die übrigen), `dienstplaner/src/Planen.erinnern.test.tsx` (Menüeintrag, Fenster, Vorschau = Versand, Ergebnis, Esc), `dienstplaner/src/ladeErinnern.test.ts`; von Hand bleibt, dass die Mail wirklich ankommt (Absender, Knopf, Termin-Knöpfe, Kopie) und ob Planer ohne Admin-Recht `POST /events/send` dürfen
- **Historie:** Dienstplaner E5c-5 (19.11.2026), Entwurf `e5c-5-erinnern.html`, Variante B

</details>

### TF-VERF-16 · Personenliste: Reihenfolge, Tags und Pause in „Personen“, „Wer kann?“ und im PDF

**Das brauchst du:** Den Dienstplaner im Demo-Modus (`?demo` an der Adresse). Dort haben **Musik** und **Technik** eine Personenliste
(Ändern: TF-VERF-17).

**Das muss passieren:** Wo eine Liste da ist, folgt die Anzeige ihr; wo keine ist, bleibt alles wie vorher.

1. **Planen → Personen.** Im Block **Gesang** steht oben Clara, dann Anna, Spike, Alwin (die gespeicherte Reihenfolge); Anna macht
   Pause bis in zehn Tagen: Bei ihr steht „Pause bis …“ statt „auch …“, sie steht aber an ihrer Stelle (die Pause gilt nicht für den
   ganzen Zeitraum). An Claras Personenbild sitzt unten rechts ein kleines **„BL“**, an Spikes „B“; mit der Maus darüber steht der volle Name.
2. Im Block **Ton** und **Licht**: Ben hat **Pause ohne Ende** und steht **unten, blass**, unter der Zeile „In Pause oder ganz abwesend · 1“.
   Seine Zellen lassen sich weiter antippen (einteilen geht).
3. Über der Tabelle steht unter der Legende eine Zeile **„Tags:“** mit „B Begleitung · L Leitung · E Einweisung · S Springer“ – nur die Tags der
   gerade gezeigten Dienste (Gesang ausblenden: „B“ und „L“ verschwinden).
4. Ein **freier Platz** im Gesang antippen: **„Wer kann?“** nennt „In der Reihenfolge der Personenliste“; Claras Kürzel steht grau hinter dem
   Namen; wer pausiert, steht unter „Kann nicht / abwesend“ (aufklappen) mit „Pause bis …“.
5. **⋯ → Teilen → Eine Gruppe → Musik → Personen:** Die Zeilen folgen der Reihenfolge, hinter den Namen steht grau „Begleitung, Leitung“.
   **Ganzer Plan:** „Alle zusammen“ alphabetisch, „Nach Dienst“ je Dienst nach der Liste. **Je Person:** wie vorher, ohne Tags.
6. Am **Handy**: das Kürzel am Bild kostet keine Breite, der Name wird nicht abgeschnitten, die Zwischenzeile bricht nicht um.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/personenliste.ts`, `shared/dienstplan/personenRaster.ts`, `shared/dienstplan/werKann.ts`, `shared/dienstplan/planBlatt.ts`, `shared/dienstplan/entwuerfe.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/ladeEntwuerfe.ts`, `dienstplaner/src/demo.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/personenliste.test.ts` (Lesen, Reihenfolge, Tags, Pause), `shared/dienstplan/entwuerfe.test.ts` (Fremdwert-Sicherheit, Gewinner), `shared/dienstplan/personenRaster.test.ts`, `shared/dienstplan/werKann.test.ts`, `shared/dienstplan/planBlatt.test.ts`, `dienstplaner/src/Planen.personen.liste.test.tsx`, `dienstplaner/src/WerKann.liste.test.tsx`, `dienstplaner/src/Planen.teilen.test.tsx`, `dienstplaner/src/ladeEntwuerfe.test.ts`; von Hand bleibt der Eindruck (Größe und Lage des Kürzels am Bild, „blass“, Handy)
- **Historie:** Dienstplaner PL-1 (20.11.2026), Entwurf `personenliste.html` (Variante „Kürzel am Bild“)

</details>

### TF-VERF-17 · Personenliste bearbeiten: Reihenfolge ziehen, Tags und Pause setzen, Tags verwalten

**Das brauchst du:** Den Dienstplaner im Demo-Modus (`?demo`) am Rechner und am Handy (375 px). Planen → **Personen**. In der Demo darfst du die
Listen von **Musik** und **Technik** ändern, **Predigt** (Programm) hat keine Schublade.

**Das muss passieren:** Alles, was du änderst, steht danach in der Liste – und nur, was wirklich gespeichert ist.

1. **⋯ → Liste bearbeiten** (auch aus der Matrix: es wechselt nach „Personen“). Unter der Werkzeugzeile steht ein blaues Band mit „Tags verwalten …“ und
   „Fertig“. In den Blöcken **Kamera**, **Licht**, **Ton** und **Gesang** hat jede Zeile vor dem Bild einen Griff (⠿ als Symbol); in **Predigt** nicht.
   Wer blass unten steht (Ben, Pause ohne Ende), hat keinen Griff.
2. **Ziehen:** In **Kamera** eine Person am Griff über eine andere ziehen (Maus; am Handy mit dem Finger). Die Zeile bleibt dort stehen. Die Reihenfolge gilt für die
   ganze Dienstgruppe: Dieselben Personen stehen in **Licht** und **Ton** (auch Technik) in derselben Reihenfolge, **Gesang** (Musik) bleibt, wie es war.
3. **Person antippen** (Name): Es öffnet sich ein Fenster **in der Mitte** (auch am Handy, kein Blatt von unten) mit dem Namen als Titel,
   „Tags bei <Dienst>“ als Häkchen mit grauem Kürzel und „Pause in <Dienstgruppe>“ (Keine · Bis Datum · Ohne Ende). Tag ankreuzen, **Speichern**:
   Am Personenbild sitzt das Kürzel, in der Legende „Tags:“ steht der Tag.
4. **Pause:** „Bis Datum“ ohne Datum lässt „Speichern“ grau. Mit Datum: „Pause bis …“ steht bei der Person (die Pause gilt nur, wenn sie alle gezeigten
   Termine deckt: dann steht sie unten, blass). „Ohne Ende“: unten, blass. „Keine“: zurück an ihrer Stelle.
5. **Tags verwalten …:** Dienstgruppe oben wählen; „+ Tag“, Name „Chef“, Kürzel „abc“ → es steht „AB“. Speichern. Einen Tag **umbenennen**: die Häkchen bei den
   Personen bleiben. Einen Tag **löschen**: er verschwindet bei allen Personen (Kürzel am Bild weg).
6. **Ohne Recht** (mit einem Konto ohne Recht auf die Entwürfe einer Gruppe): dort keine Griffe, der Name setzt den Fokus, „Liste bearbeiten“ fehlt im
   Menü, wenn gar keine Gruppe änderbar ist.
7. **Zwei Planer:** Im zweiten Browser dieselbe Liste öffnen, im ersten ein Tag setzen und speichern, im zweiten ebenfalls speichern: Es erscheint „Ein anderer
   Planer hat die Liste inzwischen geändert“, das Fenster bleibt mit deiner Eingabe offen, die Anzeige zeigt den neuen Stand; ein zweites „Speichern“ geht durch.
8. **Fertig** beendet den Modus (Griffe und Band weg); ein Wechsel nach „Matrix“ ebenfalls.
9. **Pause wirkt (PL-3):** In der Demo pausiert **Clara** (Musik) bis zum 27.11. und **Anna** (Technik) bis zum 02.12. **⋯ → Erinnern:** „Musik“ zeigt
   niemanden mehr, darüber steht ruhig „1 Person wird wegen Pause nicht erinnert.“ und „In den gewählten Dienstgruppen muss niemand erinnert werden.“
   (ohne Pause stünde Clara mit „Fr, 27.11.“ in der Liste). **Zauberstab** im Block **Ton** (Technik): Der Vorschlag für Di, 01.12. ist **Spike**, nicht Anna;
   in der Auswahl steht Anna unter „Passt eher nicht“ mit „Pause bis 02.12.26“, Ben mit „Pause“. Die Pause gilt nur für die Dienstgruppe ihrer Liste:
   Annas Pause in **Musik** (bis in zehn Tagen) ändert für Technik nichts. Selbst antworten (Verfügbarkeit) und von Hand einteilen geht weiter.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/personenlisteSpeichern.ts`, `shared/dienstplan/personenliste.ts`, `shared/dienstplan/entwuerfe.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonFenster.tsx`, `dienstplaner/src/TagsVerwaltenFenster.tsx`, `dienstplaner/src/ZiehZeile.tsx`, `dienstplaner/src/useListeBearbeiten.ts`, `dienstplaner/src/ladeEntwuerfe.ts`, **PL-3:** `shared/dienstplan/erinnern.ts`, `shared/dienstplan/zauberstab.ts`, `dienstplaner/src/ErinnernFenster.tsx`, `dienstplaner/src/ZauberstabFach.tsx`, `dienstplaner/src/useEinteilen.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/personenlisteSpeichern.test.ts` (alle Zweige: neu, ändern, Konflikt, Doppelte, nicht angekommen, vorübergehend, abgemeldet, kein Recht, zu groß), `shared/dienstplan/personenliste.test.ts` (reine Änderungen), `dienstplaner/src/Planen.personen.bearbeiten.test.tsx` (Menü, Modus, Rechte, Ziehen → Reihenfolge, Personen-Fenster, Tags verwalten, Konflikt, Fehler), `dienstplaner/src/ladeEntwuerfe.test.ts`; **Pause wirkt (PL-3):** `shared/dienstplan/erinnern.test.ts` (offen-Regel, „bis“, andere Gruppe, Mail-Inhalt, Hinweiszahl), `shared/dienstplan/zauberstab.pause.test.ts`, `dienstplaner/src/Planen.erinnern.test.tsx`, `dienstplaner/src/ZauberstabFach.test.tsx`, `dienstplaner/src/Planen.p2z.test.tsx` (Durchreichung); von Hand bleibt das echte Ziehen mit Maus und Finger (die Tests lösen „losgelassen“ selbst aus), Lage und Größe des Griffs, das Fenster am Handy und zwei echte Planer
- **Historie:** Dienstplaner PL-2 (20.11.2026), Entwurf `personenliste.html` (Variante B, „Kürzel am Bild“)

</details>

### TF-VERF-18 · Fenster liegen immer ganz oben – über dem schwebenden Plus, der Reiterleiste und den Leisten

**Das brauchst du:** Den Dienstplaner im Demo-Modus (`?demo`) am Handy (oder das Fenster schmal ziehen) – und zum Gegenprüfen die
Musik-App und die Protokolle.

**Das muss passieren:** Jedes Fenster liegt vor allem anderen; dahinter ist alles abgedunkelt, auch das grüne Plus und die Reiterleiste.
Es gibt kein Blatt von unten mehr – auch Auswahlen („⋯“, „Matrix ⌄“, „Neu ⌄“) sind ein Fenster mit Titel und ✕.

1. **Verfügbarkeit** → das grüne **+** → „Zeitraum eintragen“ geht auf. Das Plus unten rechts ist **abgedunkelt unter dem Fenster**
   (vorher lag es hell darüber, rechts unten neben „Abbrechen“). Auch die Reiterleiste ganz unten ist abgedunkelt.
2. **Planen** (mit Entwürfen): **Matrix ⌄** öffnet das Fenster „Ansicht“ mit den Ansichten – die Leiste „3 Entwürfe … Ansehen & senden“ und die
   Reiterleiste liegen dahinter. Eine Ansicht tippen: das Fenster geht zu, die Ansicht wechselt. **⋯** öffnet „Mehr“; **Erinnern** und
   **Teilen** öffnen ihr eigenes Fenster (es bleibt offen, geht nicht gleich wieder zu).
3. **Protokolle → Sitzungen:** das grüne **+** öffnet „Neu“ als Fenster; jeder Eintrag öffnet sein Fenster.
4. Ein Fenster mit einer Rückfrage (z. B. etwas löschen): Die Rückfrage liegt **über** dem Fenster darunter.
5. ✕, Escape und ein Tipp neben das Fenster schließen jedes dieser Fenster. **Am Rechner** bleiben „⋯“, die Ansicht und „Neu“ kleine Menüs am Knopf.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/fenster/FensterEbene.tsx`, `ui/fenster/Sheet.tsx`, `ui/fenster/ConfirmDialog.tsx`, `ui/design/_variables.scss`, `ui/bedienung/OptionWaehlen.tsx`, `ui/bedienung/MehrMenue.tsx`, `ui/bedienung/AnsichtWahl.tsx`, `ui/bedienung/SchwebePlus.tsx`
- **Automatisiert:** weitgehend – `ui/fenster/FensterEbene.test.tsx` (jedes Fenster hängt unter `#root`, nie im Kasten mit eigenem Stapel), `ui/design/ebeneFenster.test.ts` (Reihenfolge der Ebenen, Sheet/ConfirmDialog nur über `FensterEbene`), `ui/bedienung/AuswahlFenster.test.tsx`, `ui/bedienung/MehrMenue.test.tsx` und `HinzufuegenMenue.test.tsx` (Handy: Fenster, jeder Eintrag einzeln); **nur von Hand:** die wirkliche Stapelreihenfolge auf dem Gerät (jsdom rechnet keine Stapel)
- **Historie:** Abnahme am iPhone 20.11.2026 („alles mit Modalen machen und nicht mit Drawer“, „das Modal soll ganz oben liegen“)

</details>

### TF-VERF-19 · Vertretung suchen: absagen und fragen, übernehmen, Schild in „Planen“

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz** mit **drei Konten ohne Admin-Recht** im selben Team eines Dienstes
(zum Beispiel Gesang): **Anna** (am Termin für den Dienst zugesagt), **Ben** und **Finn** (Mitglieder des Teams, ohne Einteilung am
Termin), dazu eine Person mit **Planer-Recht** für die Dienstgruppe. Für die Dienstgruppe den Speicher „Antworten …" mit Rechten
(sehen, anlegen, ändern, löschen) für alle Mitglieder; Ben hat zu diesem Termin **Ja**, Finn **Vielleicht** in „Verfügbarkeit"
gesagt, ein vierter hat **Nein** (Abwesenheit). Für das Übernehmen braucht das Team in ChurchTools das Gruppenrecht **`+entry free`**
(„freie Plätze selbst eintragen") – zum Gegenprüfen ein Konto ohne dieses Recht. Mail-Postfach von Ben, Finn und der Leitung.

**Das muss passieren:** Anna sagt mit **einem** Klick ab und fragt; die Gefragten bekommen eine Mail; **wer zuerst „Übernehmen"
drückt, hat den Dienst**, ohne dass ein Planer etwas tut. Übernimmt niemand, sieht der Planer den freien Platz mit dem Schild
„Vertretung gesucht".

1. **Anna:** Start (unter „Deine nächsten Dienste"), Dienste → Meine und die Termin-Ansicht zeigen am zugesagten Dienst neben
   „Tauschen" den zweiten leisen Knopf **„Vertretung suchen"**. An einer **offenen Anfrage** (noch nicht zugesagt) gibt es ihn nicht.
2. **„Vertretung suchen"** öffnet ein Fenster: oben „<Dienst> · <Termin> · <Tag>", darunter die Abschnitte **Hat Ja gesagt** (Ben),
   **Vielleicht** (Finn, mit seinem Kommentar) und **Ohne Antwort**. Anna selbst, wer am Tag schon eingeteilt ist und wer Nein gesagt
   hat, stehen **nicht** da. **Ja ist vorab angehakt.** Unter „Nachricht (freiwillig)" steht, wer eine Mail bekommt und dass die Leitung
   eine Kopie bekommt. Der einzige gefüllte Knopf heißt **„Absagen und fragen"**; nimmt man alle Haken heraus, heißt er **„Absagen"**.
   Am Handy stehen die Knöpfe untereinander.
3. **„Absagen und fragen"** drücken (Nachricht „Bin krank"): das Fenster sagt **„Abgesagt."** und an wen die Mail ging. In
   ChurchTools ist Annas Platz **frei**, der Kommentar am Platz lautet „Vertretung gesucht – gefragt: Ben …" (der Planer sieht ihn).
   Ben und Finn haben je **eine eigene Mail** von Anna („Vertretung gesucht: <Dienst> am <Tag>", mit der Nachricht und dem Knopf
   „Im Dienstplaner übernehmen"); die Leitung eine **Kopie** (Betreff „Kopie: …"). Beim Schließen lädt die Seite neu, der Dienst ist
   aus Annas Listen weg.
4. **Ben** (und jede andere Person aus dem Team, auch **ohne** gefragt worden zu sein – zum Beispiel ein Teammitglied, das nicht
   angehakt war): Start → **„Für dich offen"** zeigt eine Zeile mit Datum, „<Dienst>", „<Termin> · <Tag> · <Uhrzeit>" und dem Band
   „Anna sucht eine Vertretung" mit **einem** gefüllten Knopf **„Übernehmen"** (am Handy volle Breite). Anna selbst sieht die Zeile nicht.
5. Ben drückt **„Übernehmen"**: Hinweis „Übernommen – du hast jetzt …", der Dienst steht unter „Deine nächsten Dienste" und in
   ChurchTools zugesagt; die Zeile ist weg. Ein zweites Teammitglied, das die Seite noch offen hatte und jetzt drückt, liest
   **„Schon übernommen – danke!"**, nichts wird überschrieben.
6. **Planer:** „Planen" zeigt, solange niemand übernommen hat, am **freien Platz, den Anna abgesagt hat** (nicht an einem anderen freien Platz desselben Dienstes), das kleine Schild **„Vertretung gesucht"**; beim
   Darüberfahren (Handy: Antippen) steht „Anna hat abgesagt · gefragt: Ben, Finn". Der Platz lässt sich ganz normal planen
   („frei – Wer kann?"). Sobald jemand übernommen hat oder der Planer den Platz besetzt, ist das Schild weg.
   **Zwei Plätze:** Hat der Dienst zwei Plätze und war der zweite schon vorher frei, bleibt das Schild nur am abgesagten Platz; übernimmt Ben ihn, verschwinden Schild **und** Zeile (auch bei Ben selbst), obwohl der andere Platz frei ist. Wer am Termin in diesem Dienst schon eingeteilt ist, sieht „Übernehmen“ nie.
7. **Ohne das Recht `+entry free`:** „Übernehmen" sagt **„Du darfst dich hier nicht selbst eintragen – frag die Leitung."**, der Platz
   bleibt frei, die Zeile bleibt stehen.
8. **Die Markierung bleibt:** Anna speichert nach der Suche in „Verfügbarkeit" etwas Neues → das Schild in „Planen" und die Zeile
   bei Ben stehen weiter (die Markierung steckt im selben Wert wie ihre Antworten und darf beim Speichern nicht verloren gehen).
9. **Teil-Fehlschläge (nur mit Test-Aufbau):** eine gefragte Person **ohne Mail-Adresse** → das Fenster sagt, für wen ChurchTools keine
   Adresse hat, und bietet kein „Erneut senden" dafür an. Fällt der Mailversand aus (ChurchTools antwortet nicht), steht „Abgesagt.
   Mail an … nicht verschickt." – „Erneut senden" schickt **nur** an die ohne Mail, und nur auf Klick. Fehlt der Speicher „Antworten …"
   der Dienstgruppe, sagt das Fenster, dass **nichts abgesagt** wurde.
10. Aufräumen: den Dienst wieder zusagen lassen, die Antworten und Markierungen entfernen (Termin vergangen, oder in „Verfügbarkeit" speichern
    nach Ablauf).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/vertretung.ts`, `shared/dienstplan/verfuegbarkeit.ts`, `shared/dienstplan/antworten.ts`, `dienstplaner/src/VertretungFenster.tsx`, `dienstplaner/src/VertretungTeile.tsx`, `dienstplaner/src/vertretungAblauf.ts`, `dienstplaner/src/ladeVertretung.ts`, `dienstplaner/src/useVertretung.ts`, `dienstplaner/src/TauschTeile.tsx`, `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/Planen.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/vertretung.test.ts` (wen man fragen kann, gilt-nur-bei-freiem-Platz, „Für dich offen", Schilder, Mail-Texte, Übernehmen mit allen Zweigen), `shared/dienstplan/verfuegbarkeit.test.ts` (Markierung im eigenen Wert, Erhalt beim Speichern aus „Verfügbarkeit"), `shared/dienstplan/antworten.test.ts` (Absagen nach der Zusage), `dienstplaner/src/vertretungAblauf.test.ts` (Reihenfolge Markierung → Absage → Mails, Teil-Fehlschläge, „Erneut senden"), `dienstplaner/src/Vertretung.test.tsx` (Fenster, Knopf neben „Tauschen", Startseite), `dienstplaner/src/useVertretung.test.tsx` (Übernehmen), `dienstplaner/src/Planen.vertretung.test.tsx` (Schild), `dienstplaner/src/ladeVertretung.test.ts`; **nur von Hand:** dass die Mails wirklich ankommen (Absender, Knopf, Kopie), die Rechte (`+entry free`, Speicher „Antworten …") an der Instanz und die Bedienung am Handy
- **Historie:** Dienstplaner E5c-6 (21.11.2026), Entwurf `e5c-6-vertretung.html` v1; Messung `messung-e5c.md` § E5c-6

</details>

### TF-VERF-20 · Erinnerungen in ChurchTools einrichten: Hilfsgruppe, Routine, zwei Rechte je Planer

**Das brauchst du:** Die **Test-Instanz**, den Dienstplaner mit dem aktuellen Paket, ein Konto mit **„Berechtigungen verwalten“**
(Admin) und ein Planer-Konto ohne dieses Recht. Eine Dienstgruppe, deren Planer du kennst (Recht „Dienste einzelner
Dienstkategorien bearbeiten“ und/oder Leitung der Team-Gruppe). Nach dem Test die Hilfsgruppe in ChurchTools wieder löschen.

**Das muss passieren:** Der Admin richtet die Erinnerungen einer Dienstgruppe ein – nachdem das Fenster vorher gesagt hat, was
angelegt wird. Danach stehen in ChurchTools Gruppe, Routine und je Planer die zwei globalen Rechte „Gruppe inkl. ihrer Gruppenmitglieder sehen“ und „Gruppenmitgliedschaften einer Gruppe bearbeiten“ – nur für diese Gruppe, kein Leiter –, und der Dienstplaner zeigt „eingerichtet“.

1. Als **Planer ohne Admin-Recht**: **Einstellungen › Erinnerungen per Mail**, **„Erinnerungen per Mail“ einschalten** (der Kasten fehlt bei „aus“). Im Kasten **„In ChurchTools“** steht, warum es das
   braucht, und „Bitte einen Admin, die Erinnerungen einzurichten.“ – **kein** Knopf „Einrichten …“.
2. Als **Admin**: derselbe Kasten mit dem Knopf **„Einrichten …“**. Hat der Plan ungespeicherte Änderungen, ist er gesperrt
   („Erst speichern, dann einrichten.“).
3. **„Einrichten …“** öffnet „Erinnerungen für <Dienstgruppe> einrichten“. **Vor** dem Klick steht dort: die Gruppe „Dienstplaner:
   Antwort fehlt – <Dienstgruppe>“ (Gruppentyp „Dienstplaner“, ohne Obergruppe), die Routine „Dienstplaner: Erinnerungen
   <Dienstgruppe>“, **die Namen der Planer, die die zwei Rechte (genau so benannt, „nur für die Gruppe …“) bekommen**, dazu „Mitarbeitende sehen die Gruppe unter ‚Meine
   Gruppen‘ und können austreten“ und „Alles lässt sich in ChurchTools ansehen.“ In ChurchTools ist noch **nichts** angelegt.
4. **Einrichten** klicken. Das Fenster zeigt, was angelegt wurde (Gruppe, Beschreibung, „automatisch annehmen“, Routine,
   Einrichtung gespeichert, Rechte je Planer). In ChurchTools nachsehen: die Gruppe hat den Typ „Dienstplaner“, Status aktiv, keine
   Obergruppe, „Anfragen automatisch annehmen“ ist an, eine Beschreibung steht da; an der Gruppe hängt **eine** Routine (an der Rolle
   Teilnehmer, eingeschaltet, noch ohne Schritte); **jeder Planer** hat in der Rechteverwaltung die zwei Rechte mit genau dieser Gruppe als Einschränkung – und ist **nicht** Mitglied der Gruppe (kein Leiter). Hatte ein Planer schon Rechte für eine **andere** Hilfsgruppe (zweite Dienstgruppe), sind sie **noch da** (wäre das `PUT` ersetzend, bricht das Einrichten ab und nennt den Planer).
5. Zurück im Kasten: grünes Etikett **„eingerichtet“**, „Gruppe „…“ mit einer Routine, die diesen Plan verschickt.“ und das leise **„Wie funktioniert das?“**
   (ganz unten auf der Seite, klappt die Erklärung auf – dort steht auch der Satz mit dem Namen der Gruppe). Die Hinweise „noch nicht eingerichtet“ sind auch im Fenster „Abfrage“ weg; es steht dort leise, dass ChurchTools die Erinnerungen gegen 0:15 Uhr verschickt.
6. **Wiederholen:** „Planer prüfen …“ → das Fenster sagt „Alles ist eingerichtet“. Einen neuen Planer anlegen (Recht für die
   Dienstgruppe) → „Planer prüfen …“ → Knopf **„Rechte nachtragen“** → nur er bekommt die zwei Rechte, es entsteht keine zweite Gruppe und keine zweite Routine.
7. **Nichts wird weggenommen:** Einem Planer von Hand ein Recht der Hilfsgruppe lassen, obwohl er kein Planer mehr ist, und einen Leiter aus einer früheren Einrichtung in der Gruppe stehen lassen → beide bleiben unangetastet.
8. **Fehlender Gruppentyp:** In einer Instanz ohne Typ „Dienstplaner“ steht er als erster Punkt im Fenster („wird angelegt“). Nach
   **Einrichten** gibt es ihn in ChurchTools einmal, ohne Beiträge; seine Rolle Teilnehmer hat „Gruppeninfos sehen“ (Stufe 1) und „Aus
   Gruppe austreten“. Bei der nächsten Dienstgruppe steht der Punkt nicht mehr da. Nimmst du der Rolle „Aus Gruppe austreten“ weg, nennt
   „Planer prüfen …“ das fehlende Recht und ergänzt es.
9. **Verschwundene Gruppe:** Die Hilfsgruppe in ChurchTools löschen → „Planer prüfen …“ meldet, dass es sie nicht mehr gibt, und legt eine neue an.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/abfrageAutomatik.ts`, `dienstplaner/src/einrichtenAbfragen.ts`, `dienstplaner/src/EinrichtenFenster.tsx`, `dienstplaner/src/ErinnerungsplanAbschnitt.tsx`, `dienstplaner/src/useErinnerungsplan.ts`, `dienstplaner/src/abfragenTexte.ts`, `shared/dienstplan/abfragen.ts`, `shared/ct/gruppenart.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfrageAutomatik.test.ts` (Planer-Liste aus beiden Quellen, Soll gegen Ist mit den zwei Rechten), `dienstplaner/src/einrichtenAbfragen.test.ts` (Reihenfolge, Rechte vor und nach dem Schreiben gelesen, ersetzendes `PUT` erkannt, Fehlerzweige einzeln, Wiederholen ohne Doppel), `dienstplaner/src/EinstellungenSeite.einrichten.test.tsx` (Kasten für Admin und Nicht-Admin, Fenster nennt die Planer und die zwei Rechte); **nur von Hand:** dass ChurchTools die Gruppe wirklich so anlegt (Typ, „automatisch annehmen“, Beschreibung, Routine), dass `PUT /permissions/person/{id}` die Rechte **hinzufügt** statt zu ersetzen, und die Form der Antwort von `GET /permissions/person/{id}`
- **Historie:** Dienstplaner R-5a (25.11.2026), Gruppentyp selbst anlegen mit ER-4 (01.01.2027), umgestellt auf „Planer wie alle“ mit R-5b, Bauplan „Abfragen mit Frist + Erinnerungsplan“; Messung `messung-runden.md`

</details>

### TF-VERF-21 · Abfrage mit Automatik: Start, Austritt beim Antworten, Abgleich, Beenden

**Das brauchst du:** Die **Test-Instanz**, eine Dienstgruppe, für die die Erinnerungen **eingerichtet** sind (TF-VERF-20) und bei der **„Erinnerungen per Mail“ an** ist (TF-VERF-27; der Standard ist „aus“), ein **Planer-Konto**
(nicht Admin, hat die zwei Rechte der Hilfsgruppe) und **zwei Mitarbeitende** der Dienstgruppe mit E-Mail-Adresse (eine/r ohne Adresse
zusätzlich, falls möglich). **Achtung:** Der Start trägt echte Personen in eine echte Gruppe ein und die Routine **verschickt echte Mails** –
nur Test-Konten verwenden. Nach dem Test die Abfrage beenden.

**Das muss passieren:** Beim Start trägt der Dienstplaner alle, die offen sind, in die Hilfsgruppe ein; ChurchTools verschickt die Erinnerungen
selbst. Wer antwortet, steht danach nicht mehr in der Gruppe.

1. Als Planer **Planen → ⋯ → Abfrage …**, Dienstgruppe wählen, Frist, Zeitraum und „Sofort“ einstellen, **Abfrage starten**. Darunter steht:
   „Erinnerungen verschickt ChurchTools gegen 0:15 Uhr an alle, die dann noch offen sind.“
2. Nach dem Start steht dort „Die Abfrage läuft. N Personen bekommen Erinnerungen.“ In ChurchTools: Die Hilfsgruppe enthält genau die
   Offenen als **Teilnehmer** (Pausierte nicht, Planer im Team ja); an der Routine stehen die Schritte (Mail, „warten bis …“, …, „warten bis
   Beginn des Zeitraums“, austragen); die **erste Mail kommt sofort** (nicht für Personen ohne Adresse – sie bleiben trotzdem in der Gruppe). Der
   Absender ist der Standard-Absender von ChurchTools („<Gemeinde>“ <noreply@churchtools.de>), **nicht** der Planer, der gestartet hat (ChurchTools übernimmt `senderId` nicht); der Knopf in der Mail öffnet „Verfügbarkeit“ mit der Abfrage (**mit Band**).
3. **Neu starten, solange jemand in der Gruppe steht:** Eine zweite Abfrage lässt sich nicht starten – das Fenster nennt die Namen („Reste einer
   früheren Abfrage“), nichts wurde geändert; **„Gruppe leeren“** trägt sie aus, danach geht der Start.
4. Als **Mitarbeitende/r**: Startseite zeigt die Karte. Alle Termine beantworten und **Speichern** (oder die Startseite neu laden): Die Person ist
   **nicht mehr** Mitglied der Hilfsgruppe (ChurchTools: „Meine Gruppen“) – ihr Lauf endet, es kommt keine Mail mehr. Noch ein Termin offen →
   sie bleibt drin.
5. Als Planer **Abfrage … → Stand** öffnen: Eine Person, die inzwischen **eingeteilt wurde** (oder pausiert), steht nicht mehr in der Gruppe; leise
   steht „N Personen ausgetragen, die inzwischen geantwortet haben.“ und „N Personen bekommen noch Erinnerungen.“ Der Abgleich **trägt nie ein**: Wer
   mitten in der Abfrage neu ins Team kam, steht nicht in der Gruppe.
6. **Fehlende nachtragen:** Beim Start scheitert das Eintragen einer Person (z. B. ihr in ChurchTools die Mitgliedschaft sperren) → die Meldung nennt
   sie; am **Starttag** trägt **„Fehlende nachtragen“** nur sie ein; an einem späteren Tag fehlt der Knopf (Hinweis: per „Erinnern“).
7. **Beenden:** „Abfrage beenden“ → alle Teilnehmer sind aus der Gruppe ausgetragen, dann steht die Abfrage als beendet da. Lässt sich jemand nicht
   austragen, bleibt die Abfrage **offen** und die Meldung nennt sie.
8. **Plan ändern während einer Abfrage:** Einstellungen › Erinnerungen per Mail (Mail an) zeigt leise „Eine Abfrage läuft gerade – Änderungen am Plan gelten
   erst für die nächste.“; die laufende Routine ändert sich nicht.
9. **Ohne Recht an der Hilfsgruppe** (Planer-Konto ohne die zwei Rechte): Die Abfrage startet trotzdem, mit Hinweis „ohne automatische Erinnerungen“;
   nichts wird eingetragen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/abfrageAutomatik.ts`, `shared/ct/routinen.ts`, `dienstplaner/src/abfrageAutomatikLauf.ts`, `dienstplaner/src/AbfrageFenster.tsx`, `dienstplaner/src/AbfrageStand.tsx`, `dienstplaner/src/useAbfragen.ts`, `dienstplaner/src/Abwesenheiten.tsx`, `dienstplaner/src/abfragenTexte.ts`, `shared/dienstplan/abfrageStand.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfrageAutomatik.test.ts` (Routine-Schritte aus `erinnerungsTage`), `dienstplaner/src/abfrageAutomatikLauf.test.ts` (Start-Stufen, Eintragen/Nachlesen, Leeren, Abgleich, Austritt, Fehlerzweige einzeln), `dienstplaner/src/Planen.abfrage.test.tsx` (Reihenfolge Schritte → Dokument → Eintragen, Beenden, Abgleich im Fenster), `dienstplaner/src/Startseite.abfrage.test.tsx` und `Abwesenheiten.abfrage.test.tsx` (Austritt nur bei sicherem „nichts mehr offen“); **nur von Hand:** dass ChurchTools die Schritte der Routine übernimmt und ausführt, die Mail wirklich kommt, Austragen den Lauf beendet und `skipIfEmailAddressMissing` greift
- **Historie:** Dienstplaner R-5b (25.11.2026), Bauplan „Abfragen mit Frist + Erinnerungsplan“; Messung `messung-runden.md`

</details>

### TF-VERF-22 · Verfügbarkeit fragen: „Ja · Vielleicht · Nein“ oder „Nur abwesend“ je Dienstgruppe

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein **Planer-Konto** für mindestens eine Dienstgruppe (besser zwei, eine davon ohne Planer-Recht für
dieses Konto), ein Konto **ohne** Planer-Recht, und Zugriff auf ChurchTools zum Nachsehen (Ablage „Einstellungen“ des Dienstplaners).

**Das muss passieren:** Planer stellen je Dienstgruppe ein, wie die Verfügbarkeit gefragt wird; die Wahl wird mit dem „Speichern“ der Leiste auf der Seite „Einstellungen“ gespeichert und gilt
sofort. Wer nicht plant, sieht die Wahl nicht. (Dass die Oberfläche sich danach richtet, steht in TF-VERF-23, die Abfrage mit „Fertig“ in TF-VERF-24; das Planen in TF-VERF-25 – hier prüfst du nur die Einstellung.)

1. Als Planer **Einstellungen › Verfügbarkeit fragen** öffnen (Unterseite `#/einstellungen/verfuegbarkeit`): Sie zeigt die Wahl **„Verfügbarkeit fragen“** als Karte mit zwei Wahlpunkten mit je einer kurzen Unterzeile
   („Jede Person antwortet je Termin.“ / „Jede Person hakt nur an, wann sie nicht kann.“). Vorgewählt ist **Ja · Vielleicht · Nein**. Die langen Sätze („… Die Planer sehen „Ja“ und „Vielleicht“ beim Einteilen.“, „Alle anderen Termine gelten als „kann““, wann es gilt) stehen erst unter **„Wie funktioniert das?“**.
2. **Nur abwesend** wählen → unten erscheint die Leiste „1 Änderung nicht gespeichert“, **Speichern** → die Leiste verschwindet (die Seite bleibt). Die Seite neu öffnen: **Nur abwesend** ist gewählt. (ChurchTools: Das Dokument der Dienstgruppe enthält `verfuegbarkeit: abwesend`;
   Erinnerungsplan und eingerichtete Erinnerungen sind unverändert.)
3. Zurück auf **Ja · Vielleicht · Nein** → Speichern → bleibt so. **Nichts ändern**: es gibt keine Leiste, es wird nichts geschrieben (die Version in ChurchTools
   bleibt gleich).
4. Mehrere Dienstgruppen: In Gruppe A **Nur abwesend** wählen, noch nicht speichern, die Gruppe wechseln → Rückfrage „Änderungen verwerfen?“; „Abbrechen“ behält die Wahl.
   Gruppe B hat ihre **eigene** Wahl (Startwert, wenn nie gesetzt).
5. **Konflikt:** In zwei Browser-Fenstern (zwei Planer, dieselbe Gruppe) in beiden eine andere Wahl treffen, im ersten Speichern, dann im zweiten → „… hat das inzwischen geändert – nichts
   überschrieben“, es steht der Stand des ersten da.
6. Als Konto **ohne** Planer-Recht: In den Einstellungen gibt es **keine** Wahl „Verfügbarkeit fragen“ (nur „Meine Anzeige“ und die Live-Ansicht).
7. Ein Planer ohne Recht an der Ablage „Einstellungen“: Speichern scheitert mit dem Hinweis auf die fehlenden Rechte, nichts wird verändert.
8. **Mailtext je Art:** Bei einer Gruppe mit **Ja · Vielleicht · Nein** unter „Erinnerungen“ die Zeile **„Mailtext ›“** antippen (Fenster „Mailtext“): Der Standardtext sagt „… an welchen Terminen du kannst (Ja, Vielleicht oder Nein).“ Auf **Nur abwesend** umstellen (noch nicht speichern): Der Text wechselt sofort zu „… an welchen Terminen du nicht kannst, und tippe auf „Fertig“.“, **kein** „Auf Standard zurücksetzen“, die Leiste zählt **1 Änderung** (nur die Art). Speichern → im Dokument steht nur `verfuegbarkeit: abwesend`, kein Mailtext. Einen eigenen Text eintippen und „Auf Standard zurücksetzen“ → wieder der Text von „Nur abwesend“. **Fertig** übernimmt den Text in die Seite (Zeile „Eigener Text“, Leiste „1 Änderung“); schließt du das Fenster mit dem ✕ statt mit „Fertig“, ist die Änderung verworfen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/abfragen.ts`, `shared/dienstplan/abfragenSpeicher.ts`, `shared/dienstplan/abfragePlan.ts`, `shared/dienstplan/abfrageMail.ts`, `dienstplaner/src/useErinnerungsplan.ts`, `dienstplaner/src/ErinnerungsplanAbschnitt.tsx`, `dienstplaner/src/abfragenTexte.ts`, `dienstplaner/src/EinstellungenSeite.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfragen.test.ts` (Schema: Altbestand ohne Feld → „zusagen“, ungültiger Wert → unlesbar; `fragtZusagen`), `dienstplaner/src/EinstellungenSeite.erinnerungen.test.tsx` (nur für Planer sichtbar, Speichern schreibt das Feld und lässt Plan/Einrichtung unberührt, nichts geändert → kein Schreiben, Konflikt, Gruppenwechsel, Standardtext folgt der Art), `shared/dienstplan/abfragePlan.test.ts` und `shared/dienstplan/abfrageMail.test.ts` (Standardtext je Art, `istStandardText`). Von Hand bleibt der Durchklick mit echtem ChurchTools.
- **Historie:** Dienstplaner V-2 (26.11.2026), Bauplan „Zuschnitt V“, Entwurf `verfuegbarkeit-einstellungen-v4.html`

</details>

### TF-VERF-23 · Verfügbarkeit: „Abwesenheiten | Zusagen“, „Deine Zeiträume“, „Alle Einträge …“

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein Konto in **zwei** Dienstgruppen (z. B. Musik und Technik) mit bereitem Speicher „Antworten …“, ein
**Planer-Konto**, das für Technik **Nur abwesend** einstellt (TF-VERF-22), eine Abwesenheit **über mehrere Tage** und eine **ganztägige** (in ChurchTools oder über
„+ Zeitraum eintragen“), eine laufende Abfrage von Musik (TF-VERF-21) und ein Konto, das **nur** in der Gruppe mit „Nur abwesend“ ist.

**Das muss passieren:** Unter den Reitern steht genau **eine** Werkzeugzeile. Links der Umschalter **Abwesenheiten | Zusagen** – nur, wenn mindestens eine **deiner** Dienstgruppen nach
Zusagen fragt. Beim Öffnen ist **Abwesenheiten** gewählt; über die Abfrage einer Gruppe mit Zusagen (Karte auf dem Start, Mail) **Zusagen**.

1. **Verfügbarkeit** öffnen (Musik fragt Zusagen, Technik „Nur abwesend“): links **Abwesenheiten | Zusagen**, **Abwesenheiten** ist gewählt. Die Liste zeigt **alle** Termine mit dem Haken
   **Abwesend**. Oben steht die Karte **Deine Zeiträume** mit dem mehrtägigen und dem ganztägigen Eintrag (Grund als Etikett, „· ganztägig“ beim Tag); ein Tipp öffnet **Abwesenheit
   ändern**. Ein Haken an einem einzelnen Termin (mit Uhrzeit) steht **nicht** in der Karte. Ohne solche Einträge fehlt die Karte. Mit ‹ › im Zeitraum wechseln: Die Karte zeigt nur, was
   den gezeigten Zeitraum schneidet.
2. Rechts **⋯ → Alle Einträge …**: ein Fenster mit **Anstehend (n) | Früher (n)** und allen Einträgen; ein Tipp öffnet das Ändern-Fenster darüber, mit **‹** und **Abbrechen** zurück zur Liste (das X schließt beide). Das Fenster mit der Liste hat keine Fußzeile, das X schließt. Im **⋯** steht außerdem **Hilfe**.
   (Das „+ Zeitraum eintragen“ rechts ist das einzige grüne; am Handy das runde Plus.)
3. **Zusagen** wählen (als einfaches Mitglied **ohne** Recht an der Dienstgruppe, die nicht „für alle sichtbar“ ist: **alle** Termine, ohne Schild – ChurchTools liefert dort nur die eigenen Plätze, ein Filter ließe die Termine ohne Einteilung weg; mit dem Recht, die Gruppe zu sehen oder zu planen, oder bei „für alle sichtbar“ wie folgt): **Ja · Vielleicht · Nein** je Termin – **nur** an Terminen, an denen Musik Dienste hat (ein Termin nur mit Technik-Diensten oder ohne Dienste fehlt), mit dem Schild
   **Musik** in der Unterzeile. Es gibt kein **+ Zeitraum eintragen** und kein **⋯**. Der Zeitraum und der Filter bleiben. Am Handy stehen **Ja · Vielleicht · Nein** ausgeschrieben, gleich breit,
   unter dem Termin (kein „Vl.“).
4. In **Zusagen** bei einem Termin **Nein** wählen, **nicht** speichern, zu **Abwesenheiten** wechseln: Der Haken **Abwesend** sitzt schon (vorgemerkt), unten steht **eine** Leiste
   „1 Änderung vorgemerkt“. **Speichern** → in ChurchTools eine Abwesenheit mit der Terminzeit.
5. **Über die Abfrage:** Aus der Karte der Musik-Abfrage auf dem Start (oder dem Link `#/abwesenheiten?abfrage=<Musik>`) öffnen → **Zusagen** ist gewählt, das Band steht darüber, die Liste zeigt den
   Zeitraum der Abfrage. Ohne Abfrage in der Adresse öffnet wieder **Abwesenheiten**. Über die Abfrage einer Gruppe mit **Nur abwesend** (TF-VERF-24) öffnet **Abwesenheiten** mit dem Band „… dann: Fertig“.
6. **Konto nur in der „Nur abwesend“-Gruppe:** **kein** Umschalter, nur die Abwesenheiten (Haken, „Deine Zeiträume“, **⋯ → Alle Einträge …**).
7. Wenn ChurchTools beim Lesen der Einstellung einer Gruppe nicht antwortet: der Umschalter ist trotzdem da (die Gruppe gilt als „Zusagen“, nichts geht verloren).
8. **Musik-App** (Abwesenheiten in ChurchTools): unverändert – **Termine | Einträge** wie bisher (TF-VERF-09).
9. Aufräumen: Abwesenheiten und Antworten wieder entfernen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `ui/abwesenheiten/zeitraeume.ts`, `dienstplaner/src/Abwesenheiten.tsx`, `dienstplaner/src/useVerfuegbarkeitAnsichten.ts`, `shared/dienstplan/verfuegbarkeitAnsicht.ts`, `dienstplaner/src/ladeTermine.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/verfuegbarkeitAnsicht.test.ts` (welche Gruppen fragen Zusagen, Start-Ansicht, Termine mit Diensten), `ui/abwesenheiten/zeitraeume.test.ts` („Deine Zeiträume“), `dienstplaner/src/Abwesenheiten.ansichten.test.tsx` (Umschalter mit/ohne Zusagen-Gruppe, Lesefehler, Zusagen-Liste gefiltert mit Schild, unvollständige Plätze, „Deine Zeiträume“, „Alle Einträge …“, Hilfe, Fenster über Fenster), `dienstplaner/src/Abwesenheiten.abfrage.test.tsx` (Start-Ansicht über die Abfrage), `dienstplaner/src/Abwesenheiten.werkzeug.test.tsx`. Von Hand bleibt der Durchklick mit echtem ChurchTools (Termine mit Diensten sichtbar für einfache Mitglieder) und das Handy.
- **Historie:** Dienstplaner V-3 (26.11.2026), Bauplan „Zuschnitt V“, Entwurf `verfuegbarkeit-einstellungen-v4.html`

</details>

### TF-VERF-24 · Abfrage bei „Nur abwesend“: Häkchen setzen, „Fertig“, Austritt

**Das brauchst du:** Die **Test-Instanz**, eine Dienstgruppe mit **Nur abwesend** (TF-VERF-22, z. B. Technik) mit **bereitem** Speicher „Antworten Technik“, dafür eingerichtete Erinnerungen
(TF-VERF-20), ein **Planer-Konto**, **zwei Mitarbeitende** dieser Gruppe mit E-Mail-Adresse (bei einer/m eine Abwesenheit an **allen** Terminen des Zeitraums möglich). **Achtung:** Der Start trägt
echte Personen ein, die Routine **verschickt echte Mails** – nur Test-Konten. Nach dem Test die Abfrage beenden und die Abwesenheiten entfernen.

**Das muss passieren:** Ein freier Termin ist bei „Nur abwesend“ keine Antwort. Fertig ist, wer **„Fertig“** gedrückt hat – oder an allen Terminen der Abfrage abwesend ist. Wer fertig ist, steht nicht
mehr in der Hilfsgruppe und bekommt keine Mail mehr. Gespeichert wird nur „hat geantwortet“, kein „Ja“.

1. Als Planer **Planen → ⋯ → Abfrage …**, die Gruppe wählen, Zeitraum und Frist einstellen, **Abfrage starten**. **Alle** Mitglieder, die nicht an allen Terminen abwesend sind, werden in die
   Hilfsgruppe eingetragen (auch wer früher einmal Ja gesagt hatte – Ja zählt nicht). Die erste **Mail** sagt: „… trag im Dienstplaner ein, an welchen Terminen du nicht kannst, und tippe auf „Fertig“.“
2. Als Mitarbeiter/in: Auf der **Startseite** steht die Karte „Wann kannst du im …?“ mit „<Gruppe> fragt für N Termine (…). Trag ein, wann du nicht kannst, und tippe auf „Fertig“.“ – **ohne** Zahl offener
   Termine und **ohne** Fortschrittsbalken. **Jetzt eintragen** (und der Knopf in der Mail) öffnet **Verfügbarkeit → Abwesenheiten** mit dem Zeitraum der Abfrage – auch, wenn die Person zusätzlich in einer
   Zusagen-Gruppe ist (dann steht der Umschalter da, **Abwesenheiten** ist gewählt).
3. Über der Liste steht das **blaue Band**: Etikett „bis <Frist>“, „Abfrage <Gruppe> · <Zeitraum> – Häkchen setzen, wo du nicht kannst, dann:“, der Knopf **Fertig** und rechts „Alle Termine zeigen“. Kein
   „noch n von m offen“. **Fertig** ist ein Neben-Knopf (weiß mit Rand), solange das grüne **+ Zeitraum eintragen** (am Handy das runde Plus) da ist – nur ein gefüllter Knopf je Ansicht.
4. Einen Haken **Abwesend** setzen (vorgemerkt): Statt des Knopfs steht im Band **erst speichern**. **Verwerfen** → der Knopf ist wieder da. Den Haken setzen und **Speichern** → in ChurchTools steht die
   Abwesenheit; das Band zeigt wieder **Fertig** (gespeichert ist noch keine Bestätigung).
5. **Fertig** tippen → das Band wird **grün**: „fertig · Danke! An allen anderen Terminen im Zeitraum kannst du. Ändern geht jederzeit.“ In ChurchTools (Ablage „Antworten Technik“, Wert der Person):
   `fertig` mit der Abfrage-ID und dem Zeitpunkt, `antworten` leer. **Die Startseite** zeigt keine Karte mehr; die Person ist **nicht mehr Mitglied der Hilfsgruppe** (ChurchTools: „Meine Gruppen“) – es
   kommt keine Mail mehr.
6. Danach noch einen Haken setzen und speichern (oder wieder abhaken): Das Band bleibt **grün**.
7. **Nicht beantwortet, aber überall abwesend:** Die Person, die an **allen** Terminen der Abfrage eine Abwesenheit hat, ist ohne „Fertig“ schon fertig (grünes Band, keine Karte, nicht mehr in der Gruppe).
   Wer an einem Termin **nicht** abwesend ist und nicht „Fertig“ gedrückt hat, bleibt offen.
8. Als Planer **Abfrage … → Stand**: Wer „Fertig“ gedrückt hat, steht unter **Fertig**; die übrigen unter **Noch offen** – **ohne** „x von y offen“. Beim Öffnen werden Fertige aus der Hilfsgruppe
   ausgetragen (leise Zeile). **Erinnern**: Wer „Fertig“ gedrückt hat, bekommt keine Mail; der Text im Fenster nennt „Fertig“. Ohne laufende Abfrage ist die Gruppe gesperrt („Erinnern geht in einer
   laufenden Abfrage“).
9. **Ablage fehlt (Einrichten und Start):** Gibt es „Antworten <Gruppe>“ noch nicht, nennt **Einstellungen › Erinnerungen per Mail → „Einrichten …“** sie **vor dem Klick** als eigene Zeile („Ablage „Antworten Technik“ – wird angelegt.“; ist sie da: „schon da.“). Nach **Einrichten** steht „Ablage „Antworten Technik“ angelegt“ im Bericht, in ChurchTools gibt es die Kategorie, der Admin hat alle Rechte darauf. Vor dem Einrichten: **Abfrage starten** bei „Nur abwesend“ meldet „Für Technik fehlt die Ablage „Antworten Technik“ – erst „Einrichten …“ in den Einstellungen.“, startet **nicht** und trägt niemanden ein. Eine Gruppe mit **Zusagen** startet unverändert.
10. **Fehlerfälle:** Ist „Antworten <Gruppe>“ nicht eingerichtet oder nicht freigegeben, sagt **Fertig** das („… nicht eingerichtet oder nicht freigegeben. Bitte die Leitung fragen.“) und schreibt nichts; bei
    einem Aussetzer von ChurchTools steht „… antwortet gerade nicht. Nichts verloren – …“ unter dem Band, der Knopf bleibt, es wird nichts wiederholt. Eine Gruppe mit **Zusagen** ist unverändert (Band
    „noch n von m offen“, kein **Fertig**, Karte mit Fortschritt).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/verfuegbarkeit.ts`, `shared/dienstplan/erinnern.ts`, `shared/dienstplan/abfrageStand.ts`, `shared/dienstplan/abfrageMail.ts`, `shared/dienstplan/personenAntworten.ts`, `dienstplaner/src/ladeVerfuegbarkeit.ts`, `dienstplaner/src/ladeAntworten.ts`, `dienstplaner/src/useAbfragen.ts`, `dienstplaner/src/useAbfrageLage.ts`, `dienstplaner/src/useAbfrageRegeln.ts`, `dienstplaner/src/AbfrageBand.tsx`, `dienstplaner/src/AbfrageKarte.tsx`, `dienstplaner/src/Abwesenheiten.tsx`, `dienstplaner/src/ErinnernFenster.tsx`, `dienstplaner/src/einrichtenAbfragen.ts`, `dienstplaner/src/EinrichtenFenster.tsx`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfrageFertig.test.ts` (die Tabelle bestätigt / alle abwesend / teils / nichts für beide Arten, Planer und Mitarbeitende rechnen gleich, Regel einer Gruppe, Texte), `shared/dienstplan/verfuegbarkeit.test.ts` („Fertig“: alter Wert lesbar, Erhalt, Nachlesen, Konflikt, kaputtes Feld, anderer Fassung unangetastet), `dienstplaner/src/Abwesenheiten.abfrage.test.tsx` (Band, Fertig, grünes Band, „erst speichern“, R1, Fehler, Austritt nach Fertig), `dienstplaner/src/Startseite.abfrage.test.tsx` (Karte, kein Balken, Austritt), `dienstplaner/src/Planen.abfrage.test.tsx` (Stand, Eintragen beim Start, Abgleich), `dienstplaner/src/Planen.erinnern.test.tsx` (Erinnern schließt Bestätigte aus, Sperren, Einleitung), `dienstplaner/src/ladeVerfuegbarkeit.test.ts`, `dienstplaner/src/ladeAntworten.test.ts`, `dienstplaner/src/einrichtenAbfragen.test.ts` und `dienstplaner/src/EinstellungenSeite.einrichten.test.tsx` (Ablage einrichten), `dienstplaner/src/Planen.abfrage.test.tsx` (Start ohne Ablage). Von Hand bleibt der Durchklick mit echtem ChurchTools (Hilfsgruppe, Mails, Rechte an der Antworten-Ablage) und das Handy.
- **Historie:** Dienstplaner V-4 (26.11.2026), Bauplan „Zuschnitt V“, Entwurf `verfuegbarkeit-einstellungen-v4.html` (Abschnitt „Abfragen“ in v2)

</details>

### TF-VERF-25 · Planen bei „Nur abwesend“: keine Ja/Vielleicht, nur die Abwesenheit

**Das brauchst du:** Die **Test-Instanz** (oder die Demo `?demo`: dort fragt Technik „Nur abwesend“), ein **Planer-Konto**, zwei Dienstgruppen – eine mit **Ja · Vielleicht · Nein**,
eine mit **Nur abwesend** (TF-VERF-22). In der „Nur abwesend“-Gruppe hat eine Person früher **Ja** oder **Vielleicht** zu einem Termin gesagt, eine andere hat dort eine **Abwesenheit**.

**Das muss passieren:** Bei „Nur abwesend“ zeigt Planen nur die Abwesenheit. Gespeicherte Ja/Vielleicht sind ausgeblendet, nicht gelöscht.

1. **Planen → Personen:** In den Blöcken der „Nur abwesend“-Gruppe steht **kein** Ja/Vielleicht (keine grüne oder gelbe Zelle, kein „Ja“ im Tooltip) und **kein** Hinweis „Antworten nicht sichtbar“.
   Die Abwesenheit steht wie gewohnt rot schraffiert mit Grund („Urlaub“).
2. Die Blöcke der Gruppe mit **Ja · Vielleicht · Nein** zeigen Ja/Vielleicht unverändert. Der Spaltenkopf „n ja · m vielleicht“ zählt nur Personen aus diesen Blöcken.
3. Fragen **alle** gezeigten Gruppen „Nur abwesend“ (Filter auf diese Gruppe): kein Spaltenkopf „n ja · m vielleicht“, keine Farblegende Ja/Vielleicht.
4. An einem freien Platz der „Nur abwesend“-Gruppe **Wer kann?** öffnen: eine Liste wie früher (ohne Abschnitte „Hat Ja gesagt“ / „Vielleicht“); Abwesende sind als abwesend markiert.
   Der **Zauberstab** für diesen Dienst schlägt vor, ohne auf Ja/Vielleicht zu achten.
5. Als Mitarbeiter/in dieser Gruppe an einem zugesagten Dienst **Vertretung suchen** öffnen: Statt „Hat Ja gesagt · Vielleicht · Ohne Antwort“ steht **„Team“** mit allen, die in Frage kommen – **ohne** den Hinweis „nicht lesbar“, nichts vorab angehakt; wer abwesend ist, fehlt.
6. In **Einstellungen** die Gruppe zurück auf **Ja · Vielleicht · Nein** stellen und speichern, Planen neu öffnen: Die früheren Ja/Vielleicht sind wieder da (auch in „Vertretung suchen“ wieder die Abschnitte).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/personenAntworten.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/useAbfrageRegeln.ts`, `dienstplaner/src/App.tsx`, `shared/dienstplan/vertretung.ts`, `dienstplaner/src/ladeVertretung.ts`, `dienstplaner/src/VertretungFenster.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/personenAntworten.einordnung.test.ts` (`antwortFuer`/`antwortenFuerPlatz` bei „Nur abwesend“, nur ausgeblendet), `shared/dienstplan/personenRaster.antworten.test.ts` (Block `nurAbwesend`, Abwesenheit bleibt, Spaltenkopf), `dienstplaner/src/useAbfrageRegeln.test.ts` (`nurAbwesendAus` aus `ladeRegeln`, Lesefehler zählen nicht, `ladeAntwortenMitArt`), `shared/dienstplan/vertretung.test.ts` und `dienstplaner/src/Vertretung.test.tsx` („Vertretung suchen“ bei „Nur abwesend“). Von Hand bleibt der Durchklick mit echtem ChurchTools und das Handy.
- **Historie:** Dienstplaner V-5 (26.11.2026), Bauplan „Zuschnitt V“, Entwurf `verfuegbarkeit-einstellungen-v4.html`

</details>

### TF-VERF-26 · Einstellungen als Seite: Leiste, Verwerfen, Rückfrage

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein **Planer-Konto** für mindestens zwei Dienstgruppen, ein Konto **ohne** Planer-Recht, Rechner und Handy.

**Das muss passieren:** „Einstellungen“ ist eine Seite mit der Adresse `…#/einstellungen`, kein Fenster. Unten steht eine Leiste, solange etwas nicht gespeichert ist; wer die Seite so verlässt, wird vorher gefragt.

1. Reiter **„Einstellungen“** öffnen (am Handy unten rechts): Der Reiter ist markiert, oben steht die Überschrift **Einstellungen**, **kein** „Hallo …“ und keine Karten der Startseite. Zu sehen ist die **Übersicht** mit den Blöcken „Für mich“ (Meine Anzeige), der Dienstgruppe (Verfügbarkeit fragen, Erinnerungen per Mail, Zauberstab – nur für Planer) und „Für alle“ (Live-Ansicht, ggf. ProPresenter, Bildschirme).
2. Nichts geändert: **keine** Leiste. In **Meine Anzeige** einen Haken umlegen: wirkt sofort, die Leiste erscheint **nicht**.
3. In **Live-Ansicht** eine andere Betriebsart wählen: unten erscheint **„1 Änderung nicht gespeichert“** mit **Verwerfen** und **Speichern**. Zusätzlich bei einer Dienstgruppe die Art („Nur abwesend“) ändern und eine Erinnerung entfernen: **„2 Änderungen …“**, dann **„3 Änderungen …“**. Die Leiste steht auf der Übersicht und auf jeder Unterseite. Am Handy steht die Leiste **über** der unteren Reiterleiste und verdeckt keinen Reiter.
4. **Verwerfen**: alle drei Wahlen springen auf den gespeicherten Stand zurück, die Leiste verschwindet, nichts wird geschrieben.
5. Wieder zwei Dinge ändern, **Speichern**: „Wird gespeichert …“, beide Knöpfe gesperrt; danach verschwindet die Leiste, die Seite **bleibt offen** und zeigt den neuen Stand. Scheitert ein Teil (Netz kurz weg): Meldung in der Leiste („Live-Ansicht: … Gespeichert: Erinnerungen für Technik.“), die Zahl sinkt auf das, was noch fehlt.
6. Etwas ändern, dann oben auf einen **anderen Reiter** tippen: Fenster **„Änderungen verwerfen?“**. **Abbrechen** → du bleibst auf der Seite, die Änderung steht noch da. Nochmal tippen, **Verwerfen und wechseln** → du bist auf dem Reiter, die Änderung ist weg (Seite neu öffnen: gespeicherter Stand).
7. Etwas ändern, dann im Browser **Zurück** (aus den Einstellungen heraus): dieselbe Rückfrage, die Adresse bleibt die bisherige Einstellungen-Seite, es kommt **genau eine** Rückfrage. **Abbrechen** → du bleibst; **Verwerfen und wechseln** → du gehst dorthin, wo „Zurück“ hinführt.
8. Etwas ändern, die Seite **neu laden** oder den Tab schließen: der Browser warnt. Ohne Änderung (oder nach Verwerfen/Speichern) warnt er nicht.
9. Auf der Übersicht oder einer Dienstgruppen-Unterseite die Dienstgruppe wechseln, während deren Plan oder Zauberstab geändert ist: **eine** Rückfrage (mit dem Gruppennamen), keine zweite; nach „Verwerfen und wechseln“ sind beide Entwürfe weg.
10. Als Konto **ohne** Planer-Recht: Live-Ansicht nur zum Ansehen, keine Leiste, auch nach Umlegen eines „Meine Anzeige“-Hakens; beim Reiterwechsel keine Rückfrage.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/EinstellungenSeite.module.scss`, `dienstplaner/src/einstellungenTexte.ts`, `dienstplaner/src/useErinnerungsplan.ts`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/App.tsx`, `ui/erweiterung/ErweiterungsSeite.tsx`
- **Automatisiert:** weitgehend – `dienstplaner/src/EinstellungenSeite.test.tsx` (Leiste mit Zahl, Verwerfen, „Wird gespeichert …“, `beforeunload` nur bei Änderungen, Meldung an die App, `anzahlAenderungen`/`aenderungenText`, Fehlerzweige), `dienstplaner/src/EinstellungenSeite.erinnerungen.test.tsx` (2 und 3 Änderungen, Verwerfen mit allen Teilen, Teilfehler: N sinkt, Gruppenwechsel nur eine Rückfrage), `dienstplaner/src/EinstellungenSeite.meineAnzeige.test.tsx` („Meine Anzeige“ erzeugt keine Leiste, ohne Planer-Recht keine Leiste), `dienstplaner/src/App.test.tsx` (Seite unter `#/einstellungen` ohne Startseite/„Hallo“/Termine, Reiter markiert, Rückfrage bei Reiterklick und `hashchange` – beide Antworten, keine Schleife). Von Hand bleiben die Lage der Leiste am Handy über der Reiterleiste, das echte „Zurück“/Neuladen im Browser und ChurchTools mit Rechten.
- **Historie:** Dienstplaner V-6 (26.11.2026), Bauplan „Zuschnitt V“, Entwurf V v2 Abschnitt 4 / v4

</details>

### TF-VERF-27 · Erinnerungen per Mail ein-/ausschalten, Start ohne Mails

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz**, ein **Planer-Konto** für zwei Dienstgruppen (eine davon mit **eingerichteten** Erinnerungen, TF-VERF-20), Rechner und Handy. **Achtung:** Mit „an“ und Automatik gehen **echte Mails** raus – nur Test-Konten; nach dem Test Abfragen beenden.

**Das muss passieren:** Jede Dienstgruppe hat standardmäßig **keine** Erinnerungs-Mails; ein Planer schaltet sie ein oder aus. Bei „aus“ startet eine Abfrage ohne Automatik und „Was passiert wann“ sagt es ehrlich.

1. **Einstellungen › Erinnerungen per Mail**, eine Gruppe, die noch nie eingestellt wurde: **„Erinnerungen per Mail“** steht **aus**, darunter „Aus – per Hand erinnern geht trotzdem: Planen → „Mehr“ → „Erinnern“.“ Es gibt **keine** Liste, **kein** „Erinnerung hinzufügen“, **keine** Zeile „Mailtext“, **keine** Vorschau und **keinen** Kasten „In ChurchTools“ – auch nicht bei der eingerichteten Gruppe.
2. Schalter **einschalten**: Die vier Punkte stehen da (beim Öffnen · 2 Tage vor der Frist · am Tag der Frist · nach der Frist jeden Tag, höchstens 3-mal), dazu die Zeile „Mailtext ›“ (Unterzeile „Standard“), die Vorschau und (bei Bedarf) die Zeile „In ChurchTools“. Die Sätze zu Zeitpunkt (gegen 0:15 Uhr), Frist („Die Frist legst du beim Start der Abfrage fest: Planen → „Mehr“ → „Abfrage …“.“) und Einrichtung stehen erst unter „Wie funktioniert das?“. Unten die Leiste „1 Änderung nicht gespeichert“; **Speichern**, Seite neu laden: der Schalter ist an.
3. Einen Punkt ändern und wieder **ausschalten**, **Speichern**: Nach dem Neuladen ist der Schalter aus; wieder **einschalten** füllt erneut den Vorschlag. Mit eigenem **Betreff** und dann aus + speichern + wieder an: der Betreff steht noch da.
4. **Abfrage starten** bei **„aus“** (Planen → „Mehr“ → Abfrage …): „Was passiert wann“ zeigt **„Keine Erinnerungs-Mails (in den Einstellungen aus). Per Hand: „Erinnern“.“** statt Mail-Zeilen, darunter steht, dass die Mails in den Einstellungen aus sind. **Abfrage starten** geht sofort (auch bei der eingerichteten Gruppe): In ChurchTools wird **niemand** in die Hilfsgruppe eingetragen und die Routine nicht verändert; die Karte erscheint auf der Startseite.
5. **Ausschalten, während eine Abfrage läuft** (Schalter an → aus, noch nicht gespeichert): Direkt unter dem Schalter steht „Die laufende Abfrage (Frist <Datum>) erinnert noch nach dem bisherigen Plan. Sofort stoppen: Planen → „Mehr“ → „Abfrage …“ → „Abfrage beenden“.“ Wieder an: der Hinweis geht. Ist „aus“ schon gespeichert, kommt er nicht.
6. **Mit Automatik gestartete Abfrage, dann ausschalten + speichern:** „Abfrage beenden“ trägt alle aus der Hilfsgruppe aus und beendet (die Hilfsgruppe ist danach leer).
7. **Planen → „Mehr“ → „Erinnern“** (egal ob an oder aus): In der Mail-Vorschau steht neben „Betreff:“ leise **„nur Ansicht“**; der Knopf in der Mail öffnet nichts.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/abfragen.ts`, `shared/dienstplan/abfragePlan.ts`, `shared/dienstplan/abfrageFenster.ts`, `dienstplaner/src/ErinnerungsplanAbschnitt.tsx`, `dienstplaner/src/useErinnerungsplan.ts`, `dienstplaner/src/AbfrageFenster.tsx`, `dienstplaner/src/abfragenTexte.ts`, `dienstplaner/src/ErinnernFenster.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfragePlan.test.ts` (Standard leer, aus + Standardmail → `plan: null`, an → eigener Plan, eigener Text bleibt), `shared/dienstplan/abfrageFenster.test.ts` (Zeile „keine Erinnerungs-Mails“), `dienstplaner/src/EinstellungenSeite.erinnerungen.test.tsx` (Schalter, ausgeblendete Teile, Hinweis bei laufender Abfrage), `dienstplaner/src/Planen.abfrage.test.tsx` (Start ohne Automatik, Beenden leert trotzdem), `dienstplaner/src/Planen.erinnern.test.tsx` („nur Ansicht“). Von Hand: ChurchTools-Seite (nichts eingetragen, Hilfsgruppe leer) und die Optik am Handy.
- **Historie:** Dienstplaner R-6 (30.11.2026, Alwin: „Manche Gruppen möchten das ja gar nicht“), Entwurf `erinnerungen-schalter.html`; Alwin schaltet die Erinnerungen der Gruppe Technik nach dem Update selbst ein

</details>

### TF-VERF-28 · Kategorien des Dienstplaners heißen „Dienstplaner: …“ – Nachziehen beim Öffnen

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz** (Modul „Dienstplaner“, noch mit den alten Namen „Einstellungen“, „Live-Verlauf“, „ProPresenter“, „Entwürfe Technik“ …) und zwei Konten: eines **mit** dem ChurchTools-Recht „Kategorie bearbeiten“ (`edit custom category`) für diese Kategorien (Admin oder Spike Musiker), eines **ohne**. Zum Nachsehen: ChurchTools in einem zweiten Tab (`/api/custommodules/<Modul-ID>/customdatacategories`, nur lesen) und die Rechteverwaltung.

**Das muss passieren:** Wer das Recht hat, zieht die Namen aller vorhandenen Kategorien des Dienstplaners beim **Öffnen** einmal nach. **Nur der Name** ändert sich – ID, Kürzel (`dienstplaner-…`), Beschreibung, Werte und Rechte bleiben. Wer es nicht hat, merkt nichts, und nichts geht kaputt.

1. **Vorher** nachsehen: `/api/custommodules/<Modul-ID>/customdatacategories` – Namen, IDs und Kürzel notieren (Test-Instanz: Modul 16, Kategorien 33, 39, 93, 96, 111, 114, 148).
2. Als Konto **ohne** das Recht den Dienstplaner öffnen und alles durchklicken (Start, Planen, Verfügbarkeit, Einstellungen). Alles geht wie gewohnt, **kein Hinweis** zu Kategorien. Die Namen in ChurchTools sind **unverändert**.
3. Als Konto **mit** dem Recht den Dienstplaner öffnen, ein paar Sekunden warten, die Seite im Tab mit der Kategorien-Liste neu laden: **alle sieben** heißen „Dienstplaner: Einstellungen“, „Dienstplaner: Live-Verlauf“, „Dienstplaner: ProPresenter“, „Dienstplaner: Entwürfe Technik“, „…Entwürfe Musik“, „…Antworten Technik“, „…Antworten Musik“. **IDs, Kürzel und Beschreibungen sind gleich** wie in Schritt 1.
4. **Nichts ging verloren:** In Planen einen Entwurf ansehen (Werte der „Entwürfe“), in Verfügbarkeit die eigene Antwort sehen, in Einstellungen die Betriebsart der Live-Ansicht – alles wie vorher. In der Rechteverwaltung (Gruppentyp „Dienstbereich“ → Rechte auf Kategorien) stehen die neuen Namen, die gesetzten Haken sind **dieselben** geblieben.
5. **Noch einmal öffnen:** Es werden keine weiteren Änderungen geschrieben (in ChurchTools ändert sich nichts mehr; im Netzwerk-Reiter des Browsers kein `PUT` auf eine Kategorie).
6. **Fehlermeldungen nennen den neuen Namen:** Ein Konto ohne Schreibrecht auf „Einstellungen“ versucht dort zu speichern – die Meldung sagt „… die Kategorie „Dienstplaner: Einstellungen“ bearbeiten darf.“
7. **Langer Gruppenname (optional, nur Test-Instanz):** Eine Dienstgruppe mit einem Namen von über 30 Zeichen anlegen, „Einrichten“ im Dienstplaner – die Kategorie heißt „Dienstplaner: Entwürfe <Anfang des Namens>…“ (genau höchstens 50 Zeichen), und „Planen“ findet sie trotzdem (Kürzel unverändert).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/kategorieNamen.ts`, `shared/ct/modulDaten.ts`, `shared/ct/modulRechte.ts`, `dienstplaner/src/kategorienNachziehen.ts`, `dienstplaner/src/start.ts`, `dienstplaner/src/App.tsx`, `shared/dienstplan/entwuerfe.ts`, `shared/dienstplan/verfuegbarkeit.ts`, `shared/dienstplan/liveEinstellungen.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `shared/propresenter/ablage.ts`
- **Automatisiert:** weitgehend – `shared/dienstplan/kategorieNamen.test.ts` (Namen, 50 Zeichen, lange Gruppe, Kürzel unverändert), `shared/ct/modulDaten.test.ts` (Name weicht ab + Recht → PUT mit vollem Rumpf und Nachlesen; ohne Recht, Name gleich, Lesefehler, PUT-Fehler, Nachlesen), `shared/ct/modulRechte.test.ts`, `dienstplaner/src/kategorienNachziehen.test.ts` (einmal je Seite, ohne Recht keine Anfrage), `dienstplaner/src/App.test.tsx`. Von Hand: das Zusammenspiel mit der echten Rechteverwaltung und die Namen in ChurchTools.
- **Historie:** Dienstplaner Z-K (14.12.2026), Messung `dienstplaner-planung/docs/messung-z0.md` Z0c

</details>

---

### TF-VERF-29 · Abfrage beim Starten als Beitrag in der Gruppe veröffentlichen

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz** (Demo: `?demo&beitrag=…`), eine Dienstgruppe ohne laufende Abfrage und ein Konto, das sie planen darf und in deren ChurchTools-Gruppe Beiträge schreiben darf; ein zweites Konto ohne dieses Gruppenrecht. **Achtung:** Dieser Test veröffentlicht in der Test-Instanz wirklich einen Beitrag, und je nach Einstellung der Abfrage gehen Mails raus. Den Beitrag danach in ChurchTools selbst löschen.

**Das muss passieren:** Der Beitrag erscheint nur, wenn man den Haken setzt, und genau einmal – nach der Abfrage.

1. „⋯ → Abfrage …“ öffnen: Der Haken „Als Beitrag in der Gruppe veröffentlichen“ steht unter dem Zeitplan und ist **aus**.
2. Haken setzen: Die Gruppe ist genannt (bei mehreren zur Wahl, alle angehakt), Titel und Text sind vorgeschlagen, ohne Platzhalter.
3. Frist ändern: Der Text folgt. Text selbst ändern, Frist erneut ändern: Der eigene Text bleibt.
4. Titel leeren: „Abfrage starten“ ist gesperrt, darunter steht der Grund.
5. „Öffnet: An einem Tag“ mit einem späteren Tag: Statt des Hakens steht, dass ein Beitrag nur beim sofortigen Start geht.
6. Sofort starten, zweimal schnell auf den Knopf: Die Abfrage läuft, die Meldung nennt die Gruppe. In ChurchTools steht **genau ein** Beitrag, nur für die Gruppe sichtbar, Zeilenumbrüche wie im Feld, Kommentare aus. Den Link antippen (ist er anklickbar? führt er zur Abfrage?).
7. Fenster neu öffnen (nach „Abfrage beenden“): Der Haken ist wieder aus.
8. Konto ohne das Gruppenrecht: kein Haken, ein Satz sagt warum; die Abfrage startet wie bisher.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/abfrageBeitrag.ts`, `dienstplaner/src/abfrageBeitragSenden.ts`, `dienstplaner/src/useAbfrageBeitrag.ts`, `dienstplaner/src/AbfrageBeitrag.tsx`, `dienstplaner/src/AbfrageFenster.tsx`
- **Automatisiert:** weitgehend – `shared/dienstplan/abfrageBeitrag.test.ts`, `dienstplaner/src/abfrageBeitragSenden.test.ts` (403, 429, Netz, 5xx, Nachlesen), `dienstplaner/src/AbfrageFenster.beitrag.test.tsx` (Haken, Vorschlag, Sperren, Recht, Doppelklick). Von Hand: echtes Recht der Gruppenrolle, Aussehen des Beitrags in ChurchTools, Link.
- **Historie:** Dienstplaner Z5 (29.12.2026), Messung `dienstplaner-planung/docs/messung-z0.md` Z0a

</details>
