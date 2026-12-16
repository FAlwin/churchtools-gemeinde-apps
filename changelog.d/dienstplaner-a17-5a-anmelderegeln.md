### Intern

- **Anmelde-Regeln an einer Stelle** (Dienstplaner A17-5a): „falsches Passwort“ (400/401/403), der Zwei-Faktor-Schritt nach
  einer 200 von `/api/login` (`data.status` = `success`/`totp`/`twoFactorSetup`) und „brauchbarer Anmelde-Schlüssel“ stehen jetzt
  in `shared/ct/anmeldung.ts`. Der Server der Musik-App nutzt sie mit; die Einrichtungsseite der ProPresenter-Brücke braucht
  sie als Nächstes. Am Verhalten der Musik-App ändert sich nichts – den Zwei-Faktor-Schritt wertet sie weiter nicht aus (#1373).
