# Weicher Übergang bei Umschaltern

- **Was:** Das helle Feld in `Segmented` ist ein einzelnes Element und gleitet zur neuen Auswahl. Das gilt überall, wo der Baustein genutzt wird. Wochentage und Symbolauswahl blenden ihre Farbe über.
- **Hell und Dunkel:** Die Farbwerte sind per `@property` als Farben angemeldet und blenden auf `:root` gemeinsam über. Neue Farben dort und in der `transition` ergänzen.
- **Eigene Farbe `selected`:** Im dunklen Pop-up hatten Feld und Hintergrund dieselbe Farbe, die Auswahl war kaum zu sehen.
- **Warum:** Wunsch von Jakob, die App soll sich hochwertig anfühlen. Nur CSS, kein Animationspaket. Gleiche Kurve wie beim `Sheet`.
- **Hinweis:** Alle Felder eines Umschalters sind gleich breit. Bei `prefers-reduced-motion` springt alles ohne Animation um.
