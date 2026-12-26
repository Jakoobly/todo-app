import { t } from '../i18n/language.ts';
import { FormSheet } from '../ui/FormSheet.tsx';
import { TextField } from '../ui/TextField.tsx';

type ListNameSheetProps = {
  title: string;
  name?: string;
  save: (name: string) => Promise<unknown>;
  onClose: () => void;
};

export function ListNameSheet({ title, name = '', save, onClose }: ListNameSheetProps) {
  return (
    <FormSheet title={title} onClose={onClose} save={(text) => save(text('name'))}>
      <TextField
        label={t('common.name')}
        name="name"
        defaultValue={name}
        maxLength={80}
        autoComplete="off"
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the only field of a sheet just opened
        autoFocus
        required
      />
    </FormSheet>
  );
}
