// Creates the key pair for backups: npm run backup:key
import { generateX25519Identity, identityToRecipient } from 'age-encryption';

const identity = await generateX25519Identity();
const recipient = await identityToRecipient(identity);

process.stdout.write(`Diese Zeile gehört in die Datei .env:

BACKUP_RECIPIENT=${recipient}

Diesen geheimen Schlüssel brauchst du nur zum Wiederherstellen. Bewahre ihn NICHT auf diesem Gerät
auf, sondern zum Beispiel im Passwortmanager und auf Papier. Ohne ihn sind alle Sicherungen wertlos:

${identity}

`);
