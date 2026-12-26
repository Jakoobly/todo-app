# Dezenter Rahmen beim Anklicken von Feldern

- **Was:** Angeklickte Textfelder bekommen einen 2px starken Rahmen in einem sanfteren Blau (`--focus-soft`), der weich einblendet. Er ist dicker als der normale Feldrand und liegt genau darauf.
- **Warum:** Das kräftige Blau war Jakob zu aggressiv. Eine dünne graue Linie wurde ausprobiert und gefiel ihm nicht.
- **Tastatur:** Wer mit Tab bedient, sieht überall weiter das kräftige Blau. `watchTabKey` setzt dafür `data-tab-focus` am `html`, der nächste Klick entfernt es.
- **Kontrast:** `--focus-soft` hält mindestens 3:1 zu Feld und Seite, in hell und dunkel. Heller darf es im hellen Modus nicht werden.
