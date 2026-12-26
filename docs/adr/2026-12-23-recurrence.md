# Recurrence

- **What:** Checking off a task creates the next one. There is only ever one open task per series, which a unique index guarantees.
- **Rhythm:** Every due date is counted from the first date (`repeat_anchor`), not from the last one. That way, February 28 is followed by March 31 again.
- **Checked off late:** With a fixed schedule, missed dates are skipped, including one from today whose time has passed.
- **Undo:** removes the new task. If it has already been edited, it goes to the trash. If it is already done, the old one comes back without recurrence.
