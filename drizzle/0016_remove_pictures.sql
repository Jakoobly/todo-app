-- The app no longer has pictures. Their files are deleted by removePictures in src/server/pictures.ts.
DELETE FROM `attachments` WHERE `kind` = 'image';
