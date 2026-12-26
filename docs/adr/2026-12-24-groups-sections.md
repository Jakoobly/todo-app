# Groups and sections

- **Groups** organize lists and belong to one person. Even someone who can only view a list can sort it into their own groups. The server remembers whether a group is collapsed, so that it looks the same on all devices.
- **Sections** organize tasks and belong to the list. Anyone who can edit the list can change them. Subtasks have none; they stay with their goal.
- **Deleting** only removes the heading. Lists and tasks stay, which the database guarantees with `ON DELETE SET NULL`.
- **Moving** happens in a window by handle or keyboard, and also through a select field in the details. That way, scrolling the page never triggers a move.
