import { expect, it } from 'vitest';
import type { Task } from '../../shared/tasks.ts';
import { changesOf, draftOf, moveDate } from './draft.ts';

const task: Task = {
  id: '1',
  listId: 'a',
  title: 'Paket',
  notes: '',
  priority: 'none',
  place: '',
  status: 'open',
  completedAt: null,
  repeat: null,
  assigneeId: null,
  sectionId: null,
  icon: null,
  flagged: false,
  tags: ['Post'],
  commentCount: 0,
  attachmentCount: 0,
  level: 0,
  subtasks: { done: 0, total: 0 },
  parent: null,
  after: [{ id: '2', title: 'Karton', done: false }],
  due: { date: '2027-01-15', time: '18:00', timeZone: 'Asia/Tokyo', end: null },
  dueAt: '2027-01-15T09:00:00.000Z',
  overdueAt: '2027-01-15T09:00:00.000Z',
};
const change = (values: object) => changesOf(task, { ...draftOf(task), ...values });

it('sends only what was changed', () => {
  expect(change({})).toEqual({});
  expect(change({ title: ' Paket ' })).toEqual({});
  expect(change({ tagText: 'post' })).toEqual({});
  expect(change({ tagText: '#Eilig' })).toEqual({ tags: ['Post', 'Eilig'] });
  expect(change({ after: ['2', '3'] })).toEqual({ after: ['2', '3'] });
  expect(change({ after: [], listId: 'b' })).toEqual({ listId: 'b', assigneeId: null });
  expect(change({ priority: 'high' })).toEqual({ priority: 'high' });
});

it('keeps the time zone and builds a period', () => {
  expect(change({ endTime: '19:00' })).toEqual({
    due: { ...task.due, end: { date: '2027-01-15', time: '19:00' } },
  });
  expect(change({ endTime: '01:00', endDate: '2027-01-16' })).toMatchObject({
    due: { end: { date: '2027-01-16', time: '01:00' } },
  });
});

it('builds a repetition and drops it together with the date', () => {
  const weekly = { ...draftOf(task).repeat, unit: 'week' as const, every: '2', weekdays: [5, 2] };
  const repeat = {
    unit: 'week',
    every: 2,
    weekdays: [2, 5],
    from: 'due',
    until: null,
    times: null,
  };
  expect(change({ repeat: weekly })).toEqual({ repeat });
  expect(change({ repeat: { ...weekly, ends: 'times', times: '3' } })).toEqual({
    repeat: { ...repeat, times: 3 },
  });
  expect(change({ repeat: weekly, date: '' })).toEqual({ due: null });
  const { repeat: monthly } = change({ repeat: { ...weekly, unit: 'month' } });
  expect(monthly?.weekdays).toEqual([]);
});

it('drops the time together with the date, and the end together with the time', () => {
  expect(change({ date: '' })).toEqual({ due: null });
  expect(change({ time: '', endTime: '19:00' })).toMatchObject({ due: { time: null, end: null } });
});

it('moves the end of a period along with its date', () => {
  const period = { date: '2027-02-27', endDate: '2027-03-01' };
  expect(moveDate(period, '2027-03-30')).toEqual({ date: '2027-03-30', endDate: '2027-04-01' });
  expect(moveDate(period, '2027-02-20')).toEqual({ date: '2027-02-20', endDate: '2027-02-22' });
  // The field is empty for a moment while somebody types.
  expect(moveDate(period, '')).toEqual({ date: '', endDate: '2027-03-01' });
  expect(moveDate({ date: '', endDate: '2027-03-01' }, '2027-03-05')).toEqual({
    date: '2027-03-05',
    endDate: '',
  });
  // So are the first digits of a year.
  const typing = moveDate(period, '0002-02-27');
  expect(typing).toEqual({ date: '0002-02-27', endDate: '0002-03-01' });
  expect(moveDate(typing, '2028-02-27')).toEqual({ date: '2028-02-27', endDate: '2028-02-29' });
  expect(moveDate({ date: '', endDate: '' }, '2027-03-05')).toEqual({
    date: '2027-03-05',
    endDate: '',
  });
});
