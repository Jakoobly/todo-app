# Levels and dependencies

- **Levels:** Three levels are possible below a goal. Progress only counts the direct subtasks, and the question about completion moves up level by level.
- **“Only after”:** A task can wait for up to 20 others from the same list. The server refuses to complete it as long as one of them is open.
- **Cycles:** The server checks dependencies and subtasks together, because a goal also waits for its subtasks. Tasks in the trash count too, because they can come back.
- **Deleting** releases waiting tasks; restoring blocks them again. Dependencies end when a task moves to another list.
- **What is already done** stays done when the task before it is reopened.
