import { z } from 'zod';

export const backupStatusSchema = z.object({
  /** "off" means that no key is configured, so nothing is backed up. */
  state: z.enum(['off', 'ok', 'failed']),
  lastBackupAt: z.iso.datetime().nullable(),
});
export type BackupStatus = z.infer<typeof backupStatusSchema>;
