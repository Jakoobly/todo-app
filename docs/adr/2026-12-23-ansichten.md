# Heute, Geplant und Suche

- **Tagesgrenze:** Der Browser schickt seine Zeitzone mit, der Server ordnet danach ein. Ein Datum ohne Uhrzeit ist überall derselbe Tag.
- **Suche:** Eine eigene SQLite-Funktion `fold` gleicht Groß- und Kleinschreibung, Umlaute und ß an. „mull“ findet auch „Müll“. Alle Wörter müssen vorkommen.
- **Warum kein Suchindex:** Der Volltextindex von SQLite findet keine Wortteile in der Mitte. Bei 2.000 Aufgaben bleibt jede Ansicht unter 300 ms, das prüft ein Test.
- **Neue Aufgabe in „Heute“:** landet mit heutigem Datum in der ersten Liste.
