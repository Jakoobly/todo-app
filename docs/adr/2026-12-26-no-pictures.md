# No pictures

- **What:** Tasks only have links now. Uploading, showing and previewing pictures has been removed.
- **Why:** Jakob's request. Pictures need a lot of storage, in every backup too, and are not needed.
- **Earlier pictures** are permanently deleted at the next start, with Jakob's consent: the entries by migration `0016`, the files by `src/server/pictures.ts`. Entries in the history stay.
- **Backups** no longer contain pictures. Old ones keep them until their retention period ends; they are dropped when restoring.
- **Security:** No request may be larger than 64 KB anymore.
