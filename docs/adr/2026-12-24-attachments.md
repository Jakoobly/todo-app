# Pictures and links

> For pictures, replaced by [No pictures](2026-12-26-no-pictures.md).

- **Storage:** Files are in the `attachments` folder next to the database, named after their ID. Only the API serves them, and it checks permissions every time.
- **Checks:** The server recognizes JPEG, PNG and WebP by their content and copies only the parts the picture needs. Location, time, device and comments are dropped; only the JPEG rotation stays. The picture is not re-encoded, so no extra package is needed.
- **HEIC:** iPhone and Mac give the app JPEG on their own. Otherwise the browser converts the picture or explains that it is not possible. The server does not accept HEIC.
- **Previews** are made by the browser. The server does not fetch anything for links either, so that nobody can reach the home network through it.
- **Deleting** is final. The daily job cleans up files of deleted tasks. Limits: 10 MB per picture, 30 attachments per task, 100 pictures in 10 minutes.
