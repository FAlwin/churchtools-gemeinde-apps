### Intern (Musik-App + Dienstplaner + Protokolle)

- Ein einzelner Ablaufpunkt wird per `PATCH …/items/{id}` statt über das veraltete `PUT` gespeichert (Termin und Vorlage); nur die geänderten Felder gehen mit, Gruppen-Infos und Lied-Verknüpfung bleiben unberührt (#1239).
