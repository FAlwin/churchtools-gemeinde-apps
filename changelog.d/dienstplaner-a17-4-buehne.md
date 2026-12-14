### Neu (Dienstplaner)

- Bühne für ProPresenter (A17-4): Unter `…/ccm/dienstplaner/#/buehne` zeigt der Dienstplaner nur, was gerade dran ist –
  Titel, Zuständige, Restzeit, was danach kommt, Zeitkonto und voraussichtliches Ende –, durchsichtig und ohne ChurchTools-Rahmen, als
  „Füllen › Web“ in einem Bühnen-Layout. Die Schrift wird so groß, wie die Form es erlaubt; kleine Formen zeigen nur Titel und
  Restzeit, ein schmales Band nur die Restzeit. Vor Beginn zählt sie herunter, am Ende zeigt sie das Zeitkonto.
- Die Bühne meldet sich mit dem Anmelde-Schlüssel aus ihrer Adresse selbst neu an und lädt vor Ablauf der Sitzung neu. Fehlt die
  Verbindung, bleibt der letzte Stand stehen und unten erscheint ein rotes Band.

### Intern (Dienstplaner)

- Die Rechnung der Live-Ansicht steht in einer Funktion (`shared/ct/liveSicht.ts`), die Live-Ansicht und Bühne teilen; Fassung,
  Texte und Farben der Bühne in `shared/propresenter/buehne.ts`, die Fläche in `ui/buehne/`.
- Die Wahl des Termins (Ablauf lesen, Live prüfen) teilen Brücke und Bühne (`terminSuchen`); „Live läuft“ ist eine Regel
  (`liveAnsichtLaeuft`, auch für den roten Punkt am Knopf „Live“).
- Anleitung: Konto „Bühne“ mit nur Leserechten (Schritt 16) und Einrichten in ProPresenter.
