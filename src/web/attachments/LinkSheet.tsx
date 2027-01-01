import { useAttemptId } from '../api/useAttemptId.ts';
import { t } from '../i18n/language.ts';
import { FormSheet } from '../ui/FormSheet.tsx';
import { TextField } from '../ui/TextField.tsx';
import { addLink } from './queries.ts';

export function LinkSheet({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { idFor } = useAttemptId();
  return (
    <FormSheet
      title={t('attachments.newLink')}
      onClose={onClose}
      save={(text) => {
        const link = { url: text('url'), title: text('title') };
        return addLink(taskId, { id: idFor(JSON.stringify(link)), ...link });
      }}
    >
      <TextField
        label={t('attachments.address')}
        name="url"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={2000}
        data-autofocus
        required
      />
      <TextField
        label={t('attachments.linkTitle')}
        name="title"
        maxLength={200}
        autoComplete="off"
      />
    </FormSheet>
  );
}
