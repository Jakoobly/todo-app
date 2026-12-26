# Dezenter Rahmen beim Anklicken von Feldern

- **Was:** Angeklickte Textfelder zeigen nur noch eine 1px dünne Linie, die sanft einblendet. Felder ohne eigenen Rand (Neue Aufgabe, Suche) bekommen sie in Grau (`field-ring`), bei Feldern mit grauem Rand wird der Rand dunkel.
- **Warum:** Der blaue, 2px starke Rahmen war Jakob zu aggressiv. Browser zeigen ihn bei Textfeldern auch nach einem Klick.
- **Tastatur:** Wer mit Tab bedient, sieht überall weiter den blauen Rahmen. `watchTabKey` setzt dafür `data-tab-focus` am `html`, der nächste Klick entfernt es.
- **Kontrast:** Die graue Linie hält mindestens 3:1 zum Hintergrund, in hell und dunkel. Neue Farbwerte daran messen.
- **Hinweis:** Beide Rahmen liegen genau auf dem Rand, es ist nie ein zweiter Rand zu sehen.
