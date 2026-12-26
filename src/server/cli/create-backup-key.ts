// Creates the key pair for backups: npm run backup:key
import { generateX25519Identity, identityToRecipient } from 'age-encryption';

const identity = await generateX25519Identity();
const recipient = await identityToRecipient(identity);

process.stdout.write(`Add this line to the .env file:

BACKUP_RECIPIENT=${recipient}

You only need this secret key for restoring. Do NOT keep it on this device, but for example in a
password manager and on paper. Without it, all backups are worthless:

${identity}

`);
