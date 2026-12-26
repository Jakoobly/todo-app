import { t } from '../i18n/language.ts';
import { FormSheet } from '../ui/FormSheet.tsx';
import { TextField } from '../ui/TextField.tsx';
import { addLink } from './queries.ts';

export const LinkSheet = ({ taskId, onClose }: { taskId: string; onClose: () => void }) => (
  <FormSheet
    title={t('attachments.newLink')}
    onClose={onClose}
    save={(text) => addLink(taskId, { url: text('url'), title: text('title') })}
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
    <TextField label={t('attachments.linkTitle')} name="title" maxLength={200} autoComplete="off" />
  </FormSheet>
);
