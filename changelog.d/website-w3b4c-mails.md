### Neu (Website)

- **Mails je Bereich (W3b-4c):** Reicht jemand eine Seite einer Untergruppe ein oder fragt ihr Löschen an, bekommen die Leitung der
  Untergruppe **und** die Leitung der Website eine Mail – jede Person genau eine, nie die handelnde Person selbst. Der Text nennt den
  Bereich („… hat die Seite „Jugendabend“ im Bereich „Website – Jugend“ zur Prüfung eingereicht.“); Seiten der Website bekommen den Text
  wie bisher. Vorher bekam die Leitung der Untergruppe nie eine Mail, und wer nur in der Untergruppe war, erreichte auch die Leitung
  der Website nicht.

### Intern (Website)

- Neuer Wert `website-empfaenger` in „Entwürfe“ (`shared/website/mailWerte.ts`): die Personen-IDs der Leitung der Website, festgehalten
  beim Öffnen durch die Leitung der Website (`empfaengerNachziehen`) – nur bei Abweichung, nie nach einem Lesefehler oder bei leerer
  Mitgliederliste. Das Lesen der Website überspringt ihn wie die anderen Sonderwerte.
- Empfänger-Regel in `shared/website/mail.ts` geteilt: `leitungVon` (wer ist Leitung) und `ohneMich` (vereinigen, je Person einmal, dann
  ohne den Handelnden); `leitungEmpfaenger` ist nur noch eine Hülle. Neu `mailGruppe`: Alle Mails im Freigabe-Weg werden mit einer Gruppe
  gesendet, in der der Handelnde Mitglied ist (`group_id`).
