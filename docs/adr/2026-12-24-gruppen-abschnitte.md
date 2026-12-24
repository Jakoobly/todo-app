# Gruppen und Abschnitte

- **Gruppen** ordnen Listen und gehören einer Person. Auch wer eine Liste nur ansehen darf, kann sie bei sich einsortieren. Ob eine Gruppe zugeklappt ist, merkt sich der Server, damit es auf allen Geräten gleich aussieht.
- **Abschnitte** ordnen Aufgaben und gehören zur Liste. Ändern darf sie, wer die Liste bearbeiten darf. Untertickets haben keinen, sie stehen bei ihrem Ziel.
- **Löschen** entfernt nur die Überschrift. Listen und Aufgaben bleiben, das sichert die Datenbank mit `ON DELETE SET NULL`.
- **Verschieben** geht in einem Fenster per Griff oder mit Tasten, zusätzlich über ein Auswahlfeld in den Details. So löst Scrollen auf der Seite nie ein Verschieben aus.
