import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  CalendarDays,
  CircleDashed,
  Clock,
  Flag,
  List as ListIcon,
  MapPin,
  Rows3,
  UserRound,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { Member } from '../../shared/lists.ts';
import type { Task, TaskChange } from '../../shared/tasks.ts';
import { localDate } from '../../shared/urgency.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { listsQuery } from '../lists/queries.ts';
import { Button } from '../ui/Button.tsx';
import { AfterRow } from './AfterRow.tsx';
import { DetailGroup, DetailRow } from '../ui/DetailRow.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Select, TextArea } from '../ui/fields.tsx';
import { FormSheet } from '../ui/FormSheet.tsx';
import { Calendar } from '../ui/Calendar.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { TextField } from '../ui/TextField.tsx';
import { TimeWheel } from '../ui/TimeWheel.tsx';
import { changesOf, type Draft, draftOf, moveDate, moveList } from './draft.ts';
import { dateText, timeText } from './dueText.ts';
import { priorityLabel, priorityOptions, statusLabel, statusOptions } from './labels.ts';
import { repeatDraftOf } from './repeatDraft.ts';
import { RepeatRow } from './RepeatRow.tsx';
import { TagsRow } from './TagsRow.tsx';
import { TaskExtras } from './TaskExtras.tsx';
import { IconRow } from './IconRow.tsx';
import { isGoal } from './Progress.tsx';
import { askForSubtasks, deleteTask, hasOpenSubtasks, updateTask } from './queries.ts';

type TaskSheetProps = {
  /** As it was when the sheet was opened. The form compares with it. */
  task: Task;
  /** The same task with the latest numbers. */
  current: Task;
  onClose: () => void;
  onDeleted: () => void;
};

export function TaskSheet({ task, current, onClose, onDeleted }: TaskSheetProps) {
  const [draft, setDraft] = useState(() => draftOf(task));
  const { data: lists = [] } = useQuery(listsQuery);
  const list = lists.find(({ id }) => id === draft.listId);
  const members = list?.members ?? [];
  const sections = list?.sections ?? [];
  const targets = lists.filter(({ role }) => role !== 'view');
  const change = (values: Partial<Draft>) => setDraft((before) => ({ ...before, ...values }));
  const remove = useMutation({ mutationFn: () => deleteTask(task.id), onSuccess: onDeleted });

  async function save() {
    const changes: TaskChange = changesOf(task, draft);
    if (changes.status === 'done' && hasOpenSubtasks(current)) {
      if (!(await askForSubtasks(current))) return false;
      changes.completeSubtasks = true;
    }
    if (Object.keys(changes).length > 0) await updateTask(task.id, changes);
    return true;
  }

  return (
    <FormSheet
      title={t('task.details')}
      onClose={onClose}
      save={save}
      extras={
        <>
          <TaskExtras task={current} />
          <Button
            variant="danger"
            className="w-full"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            <Trash2 aria-hidden size={18} />{' '}
            {isGoal(current) ? t('task.deleteGoal') : t('task.delete')}
          </Button>
          {remove.error && <ErrorMessage>{errorText(remove.error)}</ErrorMessage>}
        </>
      }
    >
      <TextField
        label={t('task.title')}
        name="title"
        value={draft.title}
        onChange={(event) => change({ title: event.target.value })}
        maxLength={300}
        autoComplete="off"
        required
      />
      <DetailGroup>
        <DateRow draft={draft} change={change} />
        <TimeRow draft={draft} change={change} />
        {/* A goal cannot repeat. */}
        {!isGoal(current) && (
          <RepeatRow
            draft={draft.repeat}
            // A repetition needs a day to start from.
            change={(repeat) => change({ repeat, ...(draft.date ? {} : { date: dateIn(0) }) })}
          />
        )}
      </DetailGroup>
      <DetailGroup>
        {members.length > 1 && <AssigneeRow draft={draft} change={change} members={members} />}
        <DetailRow icon={CircleDashed} label={t('task.status')} value={statusLabel(draft.status)}>
          <Segmented
            legend={t('task.status')}
            name="status"
            options={statusOptions()}
            value={draft.status}
            onChange={(status) => change({ status })}
          />
        </DetailRow>
        {/* Tasks only wait for tasks of their own list. */}
        {draft.listId === task.listId && (
          <AfterRow task={task} value={draft.after} onChange={(after) => change({ after })} />
        )}
        <DetailRow
          icon={Flag}
          label={t('task.priority')}
          value={draft.priority === 'none' ? '' : priorityLabel(draft.priority)}
        >
          <Segmented
            legend={t('task.priority')}
            name="priority"
            options={priorityOptions()}
            value={draft.priority}
            onChange={(priority) => change({ priority })}
          />
        </DetailRow>
        {!task.parent && sections.length > 0 && (
          <DetailRow
            icon={Rows3}
            label={t('task.section')}
            value={sections.find(({ id }) => id === draft.sectionId)?.name ?? ''}
          >
            <Select
              label={t('task.section')}
              name="sectionId"
              value={draft.sectionId}
              onChange={(event) => change({ sectionId: event.target.value })}
            >
              <option value="">{t('task.noSection')}</option>
              {sections.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </DetailRow>
        )}
        {/* A subtask stays in the list of its goal. */}
        {!task.parent && (
          <DetailRow icon={ListIcon} label={t('task.list')} value={list?.name ?? ''}>
            <Select
              label={t('task.list')}
              name="listId"
              value={draft.listId}
              onChange={(event) => {
                const next = lists.find(({ id }) => id === event.target.value);
                change(moveList(task, draft, members, next));
              }}
            >
              {/* Until the lists are loaded, the field needs an entry for its value. */}
              {lists.length === 0 && <option value={draft.listId}>{t('common.loading')}</option>}
              {targets.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </DetailRow>
        )}
      </DetailGroup>
      <DetailGroup>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4">
          <Bookmark aria-hidden size={20} className="shrink-0 text-secondary" />
          <span className="flex-1">{t('nav.flagged')}</span>
          <input
            type="checkbox"
            name="flagged"
            checked={draft.flagged}
            onChange={(event) => change({ flagged: event.target.checked })}
            className="size-5 accent-primary outline-offset-2"
          />
        </label>
        <IconRow value={draft.icon} onChange={(icon) => change({ icon })} />
        <TagsRow listId={draft.listId} tags={draft.tags} text={draft.tagText} onChange={change} />
      </DetailGroup>
      <DetailGroup>
        <DetailRow icon={StickyNote} label={t('task.notes')} value={draft.notes}>
          <TextArea
            label={t('task.notes')}
            name="notes"
            value={draft.notes}
            onChange={(event) => change({ notes: event.target.value })}
            maxLength={10_000}
          />
        </DetailRow>
        <DetailRow icon={MapPin} label={t('task.place')} value={draft.place}>
          <TextField
            label={t('task.place')}
            name="place"
            hint={t('task.placeHint')}
            value={draft.place}
            onChange={(event) => change({ place: event.target.value })}
            maxLength={200}
            autoComplete="off"
          />
        </DetailRow>
      </DetailGroup>
    </FormSheet>
  );
}

type AssigneeRowProps = RowProps & { members: Member[] };

function AssigneeRow({ draft, change, members }: AssigneeRowProps) {
  const person = members.find(({ id }) => id === draft.assigneeId);
  return (
    <DetailRow icon={UserRound} label={t('task.assignee')} value={person?.name ?? ''}>
      <Select
        label={t('task.assignee')}
        name="assigneeId"
        // After choosing another list, the person may not take part there.
        value={person?.id ?? ''}
        onChange={(event) => change({ assigneeId: event.target.value })}
      >
        <option value="">{t('common.nobody')}</option>
        {members.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
    </DetailRow>
  );
}

type RowProps = { draft: Draft; change: (values: Partial<Draft>) => void };

const dateIn = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
};

function DateRow({ draft, change }: RowProps) {
  // While somebody types, the field is empty for a moment. The end still keeps its distance then.
  const lastDate = useRef(draft.date);
  const choose = (date: string) => {
    change(moveDate({ date: draft.date || lastDate.current, endDate: draft.endDate }, date));
    if (date) lastDate.current = date;
  };
  return (
    <DetailRow
      icon={CalendarDays}
      label={t('task.date')}
      value={draft.date && dateText(draft.date)}
    >
      <div className="space-y-3">
        <Calendar value={draft.date} today={dateIn(0)} onChange={choose} />
        <TextField
          label={t('task.date')}
          name="date"
          type="date"
          value={draft.date}
          onChange={(event) => choose(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => choose(dateIn(0))}>{t('nav.today')}</Button>
          <Button onClick={() => choose(dateIn(1))}>{t('dates.tomorrow')}</Button>
          <Button onClick={() => choose(dateIn(7))}>{t('dates.inOneWeek')}</Button>
          {draft.date && (
            <Button
              variant="plain"
              onClick={() =>
                change({
                  date: '',
                  time: '',
                  endDate: '',
                  endTime: '',
                  repeat: repeatDraftOf(null),
                })
              }
            >
              {t('common.remove')}
            </Button>
          )}
        </div>
      </div>
    </DetailRow>
  );
}

function TimeRow({ draft, change }: RowProps) {
  const { date, time, endDate, endTime } = draft;
  const end = endTime ? { date: endDate || date, time: endTime } : null;
  // A time needs a day. Today is the obvious guess and stays visible above.
  const begin = (value: string) => change({ time: value, ...(date ? {} : { date: dateIn(0) }) });

  return (
    <DetailRow icon={Clock} label={t('task.time')} value={timeText({ date, time, end })}>
      <div className="space-y-3">
        <TimeWheel value={time} onChange={begin} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t('task.start')}
            name="time"
            type="time"
            value={time}
            onChange={(event) => begin(event.target.value)}
          />
          <TextField
            label={t('task.end')}
            name="endTime"
            type="time"
            value={endTime}
            disabled={!time}
            onChange={(event) => change({ endTime: event.target.value })}
          />
        </div>
        {endTime && time && (
          <TextField
            label={t('task.endDate')}
            name="endDate"
            type="date"
            min={date}
            value={endDate || date}
            onChange={(event) => change({ endDate: event.target.value })}
          />
        )}
        {time && (
          <Button variant="plain" onClick={() => change({ time: '', endTime: '', endDate: '' })}>
            {t('task.removeTime')}
          </Button>
        )}
      </div>
    </DetailRow>
  );
}
