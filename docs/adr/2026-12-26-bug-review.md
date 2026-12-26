# Review for deadlocks and bugs

- **Deadlocks:** None found. One process uses one SQLite connection, and no transaction waits for anything inside. Keep it that way: never `await` in `db.transaction`.
- **Connection:** Changes fail at once when offline, and after 20 seconds without an answer. Before, they waited unseen and were lost on closing the app.
- **Session:** The renewed cookie now reaches the browser, so that only 30 days without use sign somebody out. A 401 leads to the sign-in and clears what was loaded.
- **Tasks:** Postponing a period moves its end along. Undo works for a reopened goal. Sorting no longer counts as an edit of the next task in a series.
- **Backup:** Leftovers of interrupted backups are deleted before the next one.
- **Note:** After a timeout the server may still have saved the change, so sending it again can create a second task.
