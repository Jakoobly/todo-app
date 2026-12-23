import { expect, it } from 'vitest';
import type { Task } from '../../shared/tasks.ts';
import { changesOf, draftOf } from './draft.ts';

const task: Task = {
  id: '1',
  listId: 'a',
  title: 'Paket',
  notes: '',
  priority: 'none',
  place: '',
  status: 'open',
  completedAt: null,
  due: { date: '2027-01-15', time: '18:00', timeZone: 'Asia/Tokyo', end: null },
  dueAt: '2027-01-15T09:00:00.000Z',
  overdueAt: '2027-01-15T09:00:00.000Z',
};
const change = (values: object) => changesOf(task, { ...draftOf(task), ...values });

it('sends only what was changed', () => {
  expect(change({})).toEqual({});
  expect(change({ title: ' Paket ' })).toEqual({});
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

it('drops the time together with the date, and the end together with the time', () => {
  expect(change({ date: '' })).toEqual({ due: null });
  expect(change({ time: '', endTime: '19:00' })).toMatchObject({ due: { time: null, end: null } });
});
