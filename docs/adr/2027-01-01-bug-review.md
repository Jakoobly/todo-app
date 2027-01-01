# Second review for bugs

- **Details stay open:** The sheet with the details of a task belongs to the page, not to a section of it. A task changes its section once it is overdue, and what was typed would be lost.
- **Typing a date:** The browser reports unfinished dates such as the year 0002, and nothing at all in between. The end of a period keeps its distance through all of that. Date fields end at 9998, because browsers otherwise accept years with six digits.
- **Another list:** In private lists the assignee is calculated, see [Assignee](2026-12-24-assignee.md). When a task moves to another list, the app therefore always sends who takes care of it, and only offers people who take part there.
- **Unsaved changes:** A form compares its fields without their order, because choices can be sorted anew once they are loaded.
- **Sharing link:** Changing or removing a member can end the link. The sheet then no longer shows its address.
- **Bar on phones:** The place of a swipe is forgotten as soon as the page changes.
