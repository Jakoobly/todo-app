# Fewer things on the screen

**What:** The bar on phones has three symbols without text: “Today”, “Planned” and “Lists”. It leaves while the page scrolls down, the field for new tasks takes its place, and both return on the way up. The search, “Assigned to me”, “Flagged”, “Done” and the settings are reached from “Lists”. A task shows only its title and when it is due, on every screen size. The field just says “New task”.

**Why:** Jakob wants the app to be more minimalist and chose these ideas and the place for the search (2026-12-26).

**Notes:** Names of the symbols and the words “Overdue” and “Due soon” remain for screen readers. The dot stands next to the date, so color is never the only sign. The symbol somebody chose, the progress bar of a goal, the indent and the lock of a waiting task stay. Everything else is in the details, which now also name the goal of a subtask. Only real scrolling moves the bar: `layout/retreat.ts` ignores the jumps browsers make when a task above folds away. The keyboard and every new page bring it back. This replaces the word next to the dot from 2026-12-23 and the line “Only after that”. A finger can also swipe along the bar: the selection follows it, and letting go opens the entry below (`layout/TabBar.tsx`).
