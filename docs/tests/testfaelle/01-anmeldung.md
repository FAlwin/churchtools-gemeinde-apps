# Anmelden

Der Bereich mit den teuersten Fehlern: Wer hier hängt, kommt gar nicht erst an seine Lieder – und
das merkt man meistens fünf Minuten vor dem Gottesdienst.

### TF-AUTH-01 · Anmelden und Abmelden

**Das muss passieren:** Nach dem Anmelden bist du direkt bei den Terminen. Nach dem Abmelden
kommt wieder die Anmeldemaske, und du kannst dich sofort neu anmelden – ohne die App zu schließen.

1. Falls du angemeldet bist: unten auf **Einstellungen** tippen, ganz nach unten scrollen, **Abmelden**.
2. E-Mail und Passwort eingeben, **Anmelden** tippen.
3. Warten, bis die Liste der Gottesdienste erscheint.
4. Unten auf **Einstellungen**, dann **Abmelden**.
5. Noch einmal anmelden.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/pages/Login.tsx`, `client/src/services/api.ts`, `server/src/routes/auth.ts`, `server/src/middleware/session.ts`, `server/src/services/ctAuth.ts`
- **Automatisiert:** teilweise – `server/src/services/ctAuth.test.ts` deckt die Cookie-Formen und die
  Fehlerzweige ab; der volle Anmelde-Ablauf braucht einen ChurchTools-Ersatz (#174)
- **Historie:** #381
- **Achtung (#381):** Dieser Fall fängt auch einen **Vertragsbruch von ChurchTools** – am 03.09.2026
  hatte CT das Session-Cookie von `ChurchTools_…` auf `ChurchToolsV2_…` umbenannt, worauf sich
  **niemand** mehr anmelden konnte. Bleibt die Anmeldung mit „Der Server antwortet gerade nicht"
  hängen, während ChurchTools im Browser läuft: im Container-Protokoll nach
  `[churchtools] login → …` sehen.

</details>

### TF-AUTH-02 · Vertippt beim Passwort – die Offline-Lieder bleiben trotzdem da

**Das brauchst du:** Die Lieder müssen vorher offline gespeichert sein (siehe TF-OFFLINE-01).

**Das muss passieren:** Bei Schritt 3 steht sinngemäß **„E-Mail oder Passwort stimmt nicht"** – und
NICHT „Sitzung abgelaufen". Bei Schritt 6 sind die Lieder trotzdem noch da. Ein Tippfehler darf die
Offline-Lieder nicht löschen.

1. Unten auf **Einstellungen**, dann **Abmelden**.
2. Deine E-Mail eintragen, aber ein **falsches** Passwort.
3. **Anmelden** tippen und die Fehlermeldung lesen.
4. Jetzt mit dem richtigen Passwort anmelden.
5. **Flugmodus einschalten.**
6. Einen Termin öffnen und durch die Lieder blättern.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/api.ts`, `client/src/utils/loginError.ts`, `client/src/pages/Login.tsx`, `client/src/utils/clearDeviceData.ts`
- **Automatisiert:** teilweise – `client/src/services/api.session401.test.ts`, `client/src/utils/loginError.test.ts`
- **Historie:** #210

</details>

### TF-AUTH-03 · Abgelaufene Anmeldung führt zurück zum Anmelden

**Das brauchst du:** Die Anmeldung muss ungültig werden. Am einfachsten: dich in ChurchTools (im
Browser) mit demselben Konto abmelden, während die App offen bleibt.

> ⚠️ **Seit dem Anmelde-Schlüssel (23.09.2026) gilt das nur noch für Konten OHNE Schlüssel.** Mit
> Schlüssel holt sich die App still eine neue Sitzung und **bleibt angemeldet** – dann ist das
> Verhalten aus TF-AUTH-06 richtig, nicht der Login. Für diesen Fall also ein Konto nehmen, das seinen
> Schlüssel nicht abrufen darf (im Container-Log steht beim Anmelden dann „anmeldeschluessel → 403"),
> oder in ChurchTools den Anmelde-Schlüssel des Kontos neu erzeugen – danach muss der Login kommen.

**Das muss passieren:** Die App zeigt die **Anmeldemaske**. Es darf **kein** Knopf „Erneut versuchen"
erscheinen, der immer wieder fehlschlägt – aus dieser Sackgasse kam man früher nur mit Ab- und
Neuanmelden raus.

1. App öffnen und angemeldet lassen.
2. Im Browser bei ChurchTools abmelden.
3. In der App unten auf **Termine** und einen Gottesdienst öffnen.

**Dieser Fall ist am 03.09.2026 in der Praxis durchgefallen – und er hängt an ChurchTools, nicht an
unserem Code (#381).** Der Schutz setzt voraus, dass ChurchTools eine tote Session mit **401**
beantwortet. Tut es das nicht mehr, ist die Sackgasse zurück, ohne dass sich hier eine Zeile ändert.
Vorprüfung in zwei Sekunden, ohne Anmeldung – am eigenen ChurchTools:

```
curl -s https://<instanz>.church.tools/api/whoami
```

Kommt eine Antwort mit `"id":-1` und `"lastName":"Anonymous"` (statt 401), muss die App das erkennen –
seit #381 tut sie das in `whoami()`. Kommt dagegen ein 401, gilt noch das alte Verhalten.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/services/api.ts`, `client/src/App.tsx`, `server/src/middleware/session.ts`, `server/src/services/ctAuth.ts`
- **Automatisiert:** teilweise – `client/src/services/api.session401.test.ts`, `server/src/services/ctAuth.test.ts`
- **Historie:** #186, #104, #149, #381

</details>

### TF-AUTH-04 · Nach dem Neu-Anmelden kommt alles wieder auf dem anderen Gerät an

**Das brauchst du:** Zwei Geräte, beide mit demselben Konto angemeldet.

**Das muss passieren:** Auf Gerät B sind die Notiz und die Tonart da. Früher blieb nach einem
Neu-Anmelden alles nur auf dem Gerät liegen – ohne jeden Hinweis, dass nichts mehr ankommt.

1. Auf **Gerät A**: unten **Einstellungen** → **Abmelden**, dann sofort wieder anmelden. Die App dabei
   **nicht** schließen.
2. Auf Gerät A ein Lied öffnen, oben rechts **Werkzeuge → Anmerken** tippen und etwas malen.
3. Auf den Liedtitel oben tippen und die **Tonart** ändern.
4. Auf **Gerät B** die App schließen und neu öffnen, dasselbe Lied aufrufen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/annotations.ts`, `client/src/services/schreibSchlange.ts`, `client/src/services/userSettings.ts`, `client/src/services/api.ts`
- **Automatisiert:** teilweise – `client/src/services/api.session401.test.ts`
- **Historie:** #211

</details>

### TF-AUTH-05 · Zu viele Fehlversuche werden verständlich gemeldet

**Das muss passieren:** Irgendwann kommt **nicht mehr** „Passwort falsch", sondern eine von zwei
Meldungen: „Zu viele Anmeldeversuche …" (die eigene Sperre der App, nach 50 Versuchen in 15 Minuten)
oder – wenn ChurchTools selbst früher bremst – „Der Server antwortet gerade nicht … am Passwort liegt es
nicht". Nach ein paar Minuten geht die Anmeldung wieder.

1. Abmelden.
2. Mehrmals hintereinander mit falschem Passwort anmelden, bis sich die Meldung ändert.
3. Die Meldung lesen.
4. Ein paar Minuten warten und dich richtig anmelden.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/routes/auth.ts`, `server/src/utils/ipKey.ts`, `client/src/utils/loginError.ts`
- **Automatisiert:** teilweise – `server/src/utils/ipKey.test.ts` (Schlüsselbildung), Sperre selbst nicht
- **Historie:** #146

</details>

### TF-AUTH-06 · Angemeldet bleiben, auch wenn ChurchTools seine Sitzung beendet

**Das brauchst du:** Ein **normales** Konto (kein Admin) und einen Tag Geduld – oder Staging, das bei
jedem Push neu ausgerollt wird. Zugriff auf das Container-Log hilft.

**Das muss passieren:** Man bleibt angemeldet, auch wenn man die App länger als einen Tag nicht
öffnet oder ein Update dazwischenlag (Alwin, 23.09.2026: „Warum muss man sich nach jedem Update neu
anmelden?"). ChurchTools beendet seine Sitzung nach rund einem Tag; die App holt sich dann mit dem
persönlichen Anmelde-Schlüssel still eine neue.

1. Mit dem **normalen** Konto in der App anmelden. Im Container-Log darf dabei **keine** Zeile
   „anmeldeschluessel → 403" stehen – sonst darf dieses Konto seinen Schlüssel nicht abrufen, und es
   gilt das alte Verhalten (dann den Admin fragen).
2. Die App **mehr als 24 Stunden** nicht öffnen – oder auf Staging ein, zwei Updates abwarten.
3. App öffnen: **kein** Login, die Termine erscheinen direkt.
4. Gegenprobe Abmelden: In der App **Einstellungen → Abmelden** → Login erscheint. Wieder anmelden geht.
5. Gegenprobe Schlüssel: In ChurchTools beim Konto den Anmelde-Schlüssel **neu erzeugen** (macht
   jeden alten ungültig). Beim nächsten Öffnen nach Ablauf der ChurchTools-Sitzung kommt der Login.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `server/src/controllers/authController.ts`, `server/src/services/ctAuth.ts`, `server/src/middleware/session.ts`, `client/src/services/api.ts`
- **Automatisiert:** teilweise – `server/src/controllers/authController.erneuern.test.ts` (erneuert, ungültiger Schlüssel meldet ab, Aussetzer behält die Anmeldung, ohne Schlüssel altes Verhalten, Login nimmt den Schlüssel mit), `server/src/middleware/session.rolling.test.ts` (Rollieren behält den Schlüssel), `server/src/services/ctAuth.test.ts`, `client/src/services/api.session401.test.ts` (Rückfrage vor dem Abmelden, eine für alle, „unklar" meldet nicht ab, sondern endet mit 503 – #455), `client/src/services/annotations.flush.test.ts` (Sync bleibt bei „unklar" an); von Hand bleibt, ob ein normales Konto seinen Schlüssel abrufen darf
- **Historie:** Alwin 23.09.2026

</details>

### TF-AUTH-07 · Jedes Netz hat sein eigenes Login-Kontingent

**Das brauchst du:** Einen Mac mit Terminal, ein Handy mit Hotspot. Nur auf **Prod** oder Staging (beide
laufen hinter Docker) – lokal ohne Docker sagt der Test nichts.

**Das muss passieren:** Die Bremse gegen Passwort-Raten zählt **je Anschluss**. Probiert jemand von
außen 50-mal ein falsches Passwort, ist nur sein Anschluss gesperrt – nicht die ganze Gemeinde.

1. Im WLAN zweimal ausführen und jeweils die Zeile `RateLimit-Remaining` ablesen (die Zahl sinkt um 1):
   `curl -s -D - -o /dev/null -X POST https://musik.ecg-donrath.de/api/auth/login -H 'content-type: application/json' -d '{}'`
2. Den Mac mit dem **Handy-Hotspot** verbinden (WLAN aus) und denselben Befehl einmal ausführen.
   **Vorher prüfen, dass der Mac wirklich über das Handy hinausgeht:** `curl -s https://api.ipify.org`
   muss eine andere Adresse zeigen als im WLAN. Läuft ein VPN, geht der Verkehr trotz Hotspot über die
   Heimadresse – dann beide Befehle mit `--interface en0` ausführen (am 13.10.2026 so passiert).
3. Die Zahl im Hotspot muss **unabhängig** sein – meist wieder hoch (z. B. 49), nicht die WLAN-Zahl
   minus eins. Der Befehl fragt ChurchTools nicht und meldet nur „ungültige Eingabe".

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `server/src/index.ts`, `server/src/utils/vertrauterProxy.ts`, `server/src/routes/auth.ts`
- **Automatisiert:** teilweise – `server/src/trustProxy.test.ts` (Docker-Gateway als Verbindung, eigene Kopfzeile zählt nicht); von Hand bleibt die echte Proxy-Kette am NAS
- **Historie:** #459 – an Prod bestanden am 13.10.2026 (v2.34.2): Hotspot 49, WLAN unabhängig davon 46

</details>

### TF-AUTH-08 · Abmelden auf einem Gerät lässt das andere angemeldet

**Das brauchst du:** Zwei Geräte mit demselben Konto (z. B. Handy und iPad).

**Das muss passieren:** Abmelden beendet **nur diese Anmeldung** – auch für eine Kopie davon, die
irgendwo liegt. Das andere Gerät bleibt angemeldet.

1. Auf beiden Geräten anmelden.
2. Auf dem Handy **Einstellungen → Abmelden**.
3. Auf dem iPad die App neu laden: Die Termine erscheinen, **kein** Login.
4. Auf dem Handy wieder anmelden: geht wie gewohnt.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/controllers/authController.ts`, `server/src/middleware/session.ts`, `server/src/services/abmeldungen.ts`
- **Automatisiert:** ja (Server) – `server/src/controllers/authController.abmelden.test.ts` (kopierte Sitzung tot, anderes Gerät bleibt, übersteht Neustart); von Hand bleibt das Zusammenspiel zweier echter Geräte
- **Historie:** #460

</details>

### TF-AUTH-09 · Geteiltes Gerät: die nächste Person bekommt nichts von der vorigen

**Das brauchst du:** Die Erweiterung in ChurchTools, ein Gerät, zwei Personen (z. B. Alwin und eine Testperson; in
der Test-Instanz geht auch „Person simulieren“).

**Das muss passieren:** Öffnet nach A jemand anderes die Musik-App im selben Browser, sieht B **nichts** von A
(Tonart, Kapo, Striche, zwischengespeicherte Abläufe), und **nichts** von A landet auf Bs Konto – auch nicht, was A
ohne Netz geändert und nicht mehr hochgeladen hat.

1. Als A ein Lied öffnen, die Tonart ändern und einen Strich zeichnen.
2. In ChurchTools abmelden und als B anmelden (oder B simulieren), die Musik-App öffnen.
3. Dasselbe Lied: Bs Tonart, keine Striche von A.
4. Zurück zu A: Tonart und Strich sind wieder da (vom Konto).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/utils/personenWechsel.ts`, `client/src/hooks/useAuth.ts`, `client/src/hooks/useChartSync.ts`, `client/src/utils/clearDeviceData.ts`
- **Automatisiert:** ja – `client/src/utils/personenWechsel.test.ts` (Warteschlangen mit den echten Erzeugern, A ohne Netz → nichts auf Bs Konto), `client/src/hooks/useAuth.test.tsx` (wann geprüft wird), `client/src/hooks/useChartSync.test.ts` (ohne geklärte Person nichts hochladen); von Hand bleibt der echte Wechsel in ChurchTools
- **Historie:** 30.10.2026, gefunden über die Protokolle (S7-3)

</details>

### TF-AUTH-10 · Anmeldung nennt die Zwei-Faktor-Anmeldung

**Das brauchst du:** Ein ChurchTools-Konto mit eingeschalteter Zwei-Faktor-Anmeldung und die App mit eigenem Login
(nicht die ChurchTools-Erweiterung).

**Das muss passieren:** Die App sagt, warum die Anmeldung nicht geht, und nicht „Passwort falsch“ oder „Der Server
antwortet gerade nicht“.

1. Mit diesem Konto und dem richtigen Passwort anmelden.
2. Die Meldung lesen: Sie nennt die Zwei-Faktor-Anmeldung und verweist auf die Musik App in ChurchTools.
3. Mit einem falschen Passwort anmelden: wie bisher „E-Mail oder Passwort falsch.“

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/services/ctAuth.ts`, `shared/ct/anmeldung.ts`, `client/src/utils/loginError.ts`
- **Automatisiert:** teilweise – `server/src/services/ctAuth.test.ts`, `client/src/pages/Login.test.tsx`; die Antwort
  eines echten Zwei-Faktor-Kontos ist nicht gemessen
- **Historie:** #1373

</details>
