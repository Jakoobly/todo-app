# The field for new tasks stays above the navigation

**What:** On phones, “New task” is fixed right above the floating navigation on “Today”, in lists and in goals, no matter how many tasks there are. Larger screens keep it below the tasks. The field that “+” opens inside a section stays in the section.

**Why:** On empty pages it stood somewhere in the middle of the screen. Jakob chose this place: always the same and easy to reach with the thumb.

**Notes:** The page hands its field to the layout through a portal (`layout/dock.ts`), because `position: fixed` does not hold inside a page that slides or steps back. Phones lay the keyboard over the page, so the field follows the visual viewport while somebody types in it. `--dock` keeps the space free for the last task, messages and the edge where dragging scrolls. It comes from the styles, not from a script, or going back would lose the scroll position. A new task scrolls into view, because the field no longer stands next to it.
