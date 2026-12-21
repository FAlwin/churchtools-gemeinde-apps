### Neu (Musik-App)

- **Versionen direkt in der Liste umbenennen und löschen:** Im Lied-Menü unter Arrangement/Version hat jede eigene
  Version rechts ein „⋯“ mit „Umbenennen …“ und „Löschen …“ – auch, wenn gerade eine andere Version oder das Original
  gezeigt wird. Das Original hat keins. Die Zeile „„…“ löschen“ unter der Liste entfällt. Wird die gezeigte Version
  umbenannt, bleibt das Blatt auf ihr; wird sie gelöscht, zeigt es das Original.

### Intern (Musik-App)

- Eine Version ändern samt Mitnehmen von Aussehen und Anmerkungen steht jetzt an EINER Stelle
  (`versionAendernUndMitnehmen` in `services/versionUmbenannt.ts`) – für Editor, „Dateien verwalten“ und das neue „⋯“.
  Das Fenster „Version umbenennen“ ist dasselbe wie in „Dateien verwalten“ (`DateiUmbenennenFenster` mit `version`).
