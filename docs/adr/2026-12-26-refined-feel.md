# Refined feel: motion, font and floating navigation

**What:** Inter font (local, OFL-1.1), soft shadows, floating navigation, day ring on “Today” (`GET /api/today/done`), animated check mark, sheets that can be dragged away on phones, calendar and time wheel, a short moment for “Goal reached”.

**Why:** Jakob wants an app that feels luxurious and approved the design for it.

**Notes:** All without an animation library; the components are in `src/web/ui` (`motion.ts`, `leaveBehind.ts`, `stage.ts`, `useSheetDrag.ts`). Reduced motion turns everything off. The browser's date and time fields remain for exact input. The ring stores nothing, it only counts what was done today, and it is absent when nothing is open: the page then says so in words. The time wheel only reacts to the mouse wheel after a click, so that scrolling never changes a time. Drawn lines start in the gap of their dash pattern (`--hidden`), otherwise the check mark flashes up beforehand.
