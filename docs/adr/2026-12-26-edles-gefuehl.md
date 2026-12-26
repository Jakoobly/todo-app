# Edles Gefühl: Bewegung, Schrift und schwebende Navigation

**Was:** Schrift Inter (lokal, OFL-1.1), weiche Schatten, schwebende Navigation, Tagesring auf „Heute“ (`GET /api/today/done`), animierter Haken, am Handy wegziehbare Pop-ups, Kalender und Zeitrad, kurzer Moment bei „Ziel geschafft“.

**Warum:** Jakob wünscht sich eine App, die sich luxuriös anfühlt, und hat den Entwurf dazu freigegeben.

**Hinweise:** Alles ohne Animationsbibliothek, Bausteine in `src/web/ui` (`motion.ts`, `leaveBehind.ts`, `stage.ts`, `useSheetDrag.ts`). Reduzierte Bewegung schaltet alles ab. Datums- und Zeitfelder des Browsers bleiben für genaue Eingaben. Der Ring speichert nichts, er zählt nur heute Erledigtes, und fehlt, wenn nichts offen ist: Dann steht es in Worten auf der Seite. Das Zeitrad reagiert auf das Mausrad erst nach einem Klick, damit Scrollen keine Zeit verstellt. Gezeichnete Linien starten in der Lücke ihres Strichmusters (`--hidden`), sonst blitzt der Haken vorher auf.
