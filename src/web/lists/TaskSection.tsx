import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Heading, List } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { t } from '../i18n/language.ts';
import { QuickAdd } from '../tasks/QuickAdd.tsx';
import { TaskList } from '../tasks/TaskList.tsx';
import { Button } from '../ui/Button.tsx';
import { HeadingMenu } from './HeadingMenu.tsx';
import { deleteSection, renameSection } from './queries.ts';

type TaskSectionProps = {
  list: List;
  section: Heading;
  tasks: Task[];
  sort?: (() => void) | undefined;
};

/** One part of a list. The field for new tasks only appears when it is needed. */
export function TaskSection({ list, section, tasks, sort }: TaskSectionProps) {
  const [adding, setAdding] = useState(false);
  const canEdit = list.role !== 'view';

  return (
    <section aria-label={section.name}>
      <header data-heading={section.id} className="mb-1 flex min-h-11 items-center">
        <h2 className="min-w-0 flex-1 px-1 font-semibold wrap-anywhere">{section.name}</h2>
        {canEdit && (
          <>
            <Button
              variant="plain"
              aria-label={t('lists.newTaskIn', { name: section.name })}
              aria-expanded={adding}
              onClick={() => setAdding(!adding)}
            >
              <Plus aria-hidden size={20} />
            </Button>
            <HeadingMenu
              heading={section}
              kind="section"
              sort={sort}
              rename={(name) => renameSection(list.id, section.id, name)}
              remove={() => deleteSection(list.id, section.id)}
            />
          </>
        )}
      </header>
      <div className="space-y-3">
        <TaskList tasks={tasks} linked />
        {adding && (
          <QuickAdd
            listId={list.id}
            sectionId={section.id}
            label={t('lists.newIn', { name: section.name })}
            focused
          />
        )}
        {tasks.length === 0 && !adding && (
          <p className="px-1 text-sm text-secondary">{t('lists.stillEmpty')}</p>
        )}
      </div>
    </section>
  );
}
