# Keine Bilder

- **Was:** Aufgaben haben nur noch Links. Hochladen, Anzeigen und Vorschau von Bildern sind entfernt.
- **Warum:** Wunsch von Jakob. Bilder brauchen viel Speicher, auch in jeder Sicherung, und werden nicht gebraucht.
- **Frühere Bilder** löscht die App beim nächsten Start endgültig, mit Jakobs Zustimmung: die Einträge durch Migration `0016`, die Dateien durch `src/server/pictures.ts`. Einträge im Verlauf bleiben.
- **Sicherungen** enthalten keine Bilder mehr. Alte Stände behalten sie bis zu ihrer Löschfrist, beim Zurückspielen fallen sie weg.
- **Sicherheit:** Keine Anfrage darf mehr größer als 64 KB sein.
