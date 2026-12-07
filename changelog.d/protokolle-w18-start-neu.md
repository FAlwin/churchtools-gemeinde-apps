### Neu (Protokolle)

- **„Neu ⌄“ auf der Startseite** (W18): ein grüner Knopf (am Handy das schwebende Plus) mit allem, was man anlegen kann – Neue
  Sitzung, Neues Protokoll, Protokoll nachtragen, Punkt vorschlagen, Neues To-Do und Neue Reihe, je unter dem Reiter, zu dem es gehört (Sitzungen, To-Dos, Reihen). Es steht nur
  da, was man in einer seiner Gruppen darf; die Gruppe wählt man im Fenster, vorbelegt mit der zuletzt gewählten. Vorher bot die
  Startseite nur „Neues Protokoll“.

### Intern (Protokolle)

- Das Feld „Gruppe“ der Fenster steht einmal in `GruppeFeld.tsx` (vorher fünfmal kopiert); „Neue Sitzung“ und „Protokoll
  nachtragen“ kennen es jetzt auch (`gruppenwahl`). Die Mitglieder mehrerer Gruppen lädt `mitgliederJeGruppe.ts` für den Reiter
  „To-Dos“ und den Start. Was man in einer Gruppe anlegen darf (Sitzung, Reihe, To-Do), steht in `shared/protokolle/zugang.ts`
  (`darfSitzungFestlegen`, `darfReiheAnlegen`, `darfToDoAnlegen`) – die Reiter und der Start nutzen dieselbe Regel.
