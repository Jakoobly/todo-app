import { useQuery } from '@tanstack/react-query';
import { Hash, X } from 'lucide-react';
import { t } from '../i18n/language.ts';
import { DetailRow } from '../ui/DetailRow.tsx';
import { TextField } from '../ui/TextField.tsx';
import { tagsQuery } from './queries.ts';
import { addTags, suggestTags } from './tagDraft.ts';

type TagsRowProps = {
  listId: string;
  tags: string[];
  /** What is typed but not added yet. The form adds it when saving. */
  text: string;
  onChange: (values: { tags?: string[]; tagText: string }) => void;
};

const chip =
  'inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-control px-3 text-sm';

export function TagsRow({ listId, tags, text, onChange }: TagsRowProps) {
  const { data: known = [] } = useQuery(tagsQuery(listId));
  const suggestions = suggestTags(known, tags, text);
  const add = (added: string) => onChange({ tags: addTags(tags, added), tagText: '' });

  return (
    <DetailRow icon={Hash} label={t('task.tags')} value={tags.map((tag) => `#${tag}`).join(' ')}>
      <input type="hidden" name="tags" value={tags.join()} />
      {tags.length > 0 && (
        <ul aria-label={t('task.chosenTags')} className="mb-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag} className="max-w-full">
              <button
                type="button"
                aria-label={t('task.removeTag', { tag })}
                onClick={() =>
                  onChange({ tags: tags.filter((other) => other !== tag), tagText: text })
                }
                className={`${chip} bg-primary text-canvas`}
              >
                <span className="truncate">{tag}</span>
                <X aria-hidden size={16} className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <TextField
        label={t('task.newTag')}
        name="tagText"
        value={text}
        maxLength={60}
        autoComplete="off"
        autoCapitalize="none"
        enterKeyHint="done"
        onChange={({ target: { value } }) =>
          value.includes(',') ? add(value) : onChange({ tagText: value })
        }
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          // Enter would otherwise save the whole form.
          event.preventDefault();
          add(text);
        }}
      />
      {suggestions.length > 0 && (
        <ul aria-label={t('task.suggestedTags')} className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((tag) => (
            <li key={tag} className="max-w-full">
              <button type="button" onClick={() => add(tag)} className={`${chip} bg-subtle`}>
                <span className="truncate">{tag}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </DetailRow>
  );
}
