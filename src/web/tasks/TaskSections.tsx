import type { Task } from '../../shared/tasks.ts';
import { TaskRows, useTaskDetails } from './TaskList.tsx';

export type Section = { title: string; tasks: Task[] };

/** Tasks from several lists under headings. Empty sections are left out. */
export function TaskSections({ sections }: { sections: Section[] }) {
  // Not part of a section, because a task changes its section once it is overdue.
  const { setOpen, details } = useTaskDetails(sections.flatMap(({ tasks }) => tasks));
  return (
    <>
      {sections
        .filter(({ tasks }) => tasks.length > 0)
        .map(({ title, tasks }) => (
          <section key={title} data-folds>
            <h2 className="mb-2 px-1 text-[0.9375rem] font-semibold">{title}</h2>
            <TaskRows tasks={tasks} onOpen={setOpen} />
          </section>
        ))}
      {details}
    </>
  );
}
