import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Heading, List } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { QuickAdd } from '../tasks/QuickAdd.tsx';
import { TaskList } from '../tasks/TaskList.tsx';
import { Button } from '../ui/Button.tsx';
import { HeadingMenu } from './HeadingMenu.tsx';
import { deleteSection, renameSection } from './queries.ts';

type TaskSectionProps = { list: List; section: Heading; tasks: Task[] };

/** One part of a list. The field for new tasks only appears when it is needed. */
export function TaskSection({ list, section, tasks }: TaskSectionProps) {
  const [adding, setAdding] = useState(false);
  const canEdit = list.role !== 'view';

  return (
    <section aria-label={section.name}>
      <header className="mb-1 flex min-h-11 items-center">
        <h2 className="min-w-0 flex-1 px-1 font-semibold wrap-anywhere">{section.name}</h2>
        {canEdit && (
          <>
            <Button
              variant="plain"
              aria-label={`Neue Aufgabe in „${section.name}“`}
              aria-expanded={adding}
              onClick={() => setAdding(!adding)}
            >
              <Plus aria-hidden size={20} />
            </Button>
            <HeadingMenu
              heading={section}
              kind="Abschnitt"
              hint="Die Aufgaben bleiben in der Liste."
              rename={(name) => renameSection(list.id, section.id, name)}
              remove={() => deleteSection(list.id, section.id)}
            />
          </>
        )}
      </header>
      <div className="space-y-3">
        <TaskList tasks={tasks} />
        {adding && (
          <QuickAdd
            listId={list.id}
            sectionId={section.id}
            label={`Neu in „${section.name}“`}
            focused
          />
        )}
        {tasks.length === 0 && !adding && <p className="px-1 text-sm text-secondary">Noch leer</p>}
      </div>
    </section>
  );
}
