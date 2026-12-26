import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { doneTodaySchema, taskPageSchema, tasksSchema } from '../../shared/tasks.ts';
import { tasks } from '../db/schema.ts';
import { setupPeople } from '../testing/people.ts';

const berlin = 'Europe/Berlin';
type Person = Awaited<ReturnType<typeof setupPeople>>['alex'];

const due = (date: string, time: string | null = null) => ({
  date,
  time,
  timeZone: berlin,
  end: null,
});

async function view(person: Person, name: 'today' | 'planned', timeZone = berlin) {
  const path = `/${name}?timeZone=${encodeURIComponent(timeZone)}`;
  const response = await person.send('GET', path);
  return tasksSchema.parse(await response.json()).map(({ title }) => title);
}

async function search(person: Person, q: string, archive = false) {
  const response = await person.send(
    'GET',
    `/search?${new URLSearchParams({ q })}&archive=${archive}`,
  );
  return taskPageSchema.parse(await response.json()).tasks.map(({ title }) => title);
}

async function doneToday(person: Person, timeZone = berlin) {
  const response = await person.send('GET', `/today/done?${new URLSearchParams({ timeZone })}`);
  return doneTodaySchema.parse(await response.json()).count;
}

describe('today and planned', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-05T10:00Z'), toFake: ['Date'] });
  });
  afterEach(() => vi.useRealTimers());

  it('sort by day, with whole days before times', async () => {
    const { alex } = await setupPeople();
    await alex.add({ title: 'Ohne Datum' });
    await alex.add({ title: 'Morgen', due: due('2027-01-06') });
    await alex.add({ title: 'Heute 18 Uhr', due: due('2027-01-05', '18:00') });
    await alex.add({ title: 'Heute 9 Uhr', due: due('2027-01-05', '09:00') });
    await alex.add({ title: 'Heute', due: due('2027-01-05') });
    await alex.add({ title: 'Letzte Woche', due: due('2026-12-29') });
    const done = await alex.add({ title: 'Schon fertig', due: due('2027-01-05') });
    await alex.change(done.id, { status: 'done' });

    const today = ['Letzte Woche', 'Heute', 'Heute 9 Uhr', 'Heute 18 Uhr'];
    expect(await view(alex, 'today')).toEqual(today);
    expect(await view(alex, 'planned')).toEqual([...today, 'Morgen']);
  });

  it('put high priority first today, but keep the time otherwise', async () => {
    const { alex } = await setupPeople();
    await alex.add({ title: 'Heute', due: due('2027-01-05') });
    await alex.add({ title: 'Mittel', due: due('2027-01-05', '17:00'), priority: 'medium' });
    await alex.add({ title: 'Heute 16 Uhr', due: due('2027-01-05', '16:00') });
    await alex.add({ title: 'Hoch 18 Uhr', due: due('2027-01-05', '18:00'), priority: 'high' });
    await alex.add({ title: 'Hoch', due: due('2027-01-05'), priority: 'high' });
    await alex.add({ title: 'Niedrig', due: due('2027-01-05', '15:00'), priority: 'low' });
    const byTime = ['Niedrig', 'Heute 16 Uhr', 'Mittel'];
    expect(await view(alex, 'today')).toEqual(['Hoch', 'Hoch 18 Uhr', 'Heute', ...byTime]);
    // Planned stays a calendar.
    const planned = await view(alex, 'planned');
    expect(planned.slice(2)).toEqual([...byTime, 'Hoch 18 Uhr']);
  });

  it('change the day at midnight of the person', async () => {
    const { alex } = await setupPeople();
    await alex.add({ title: 'Mittwoch', due: due('2027-01-06') });
    vi.setSystemTime(new Date('2027-01-05T22:59:59Z'));
    expect(await view(alex, 'today')).toEqual([]);
    vi.setSystemTime(new Date('2027-01-05T23:00:00Z'));
    expect(await view(alex, 'today')).toEqual(['Mittwoch']);
    expect(await view(alex, 'today', 'America/New_York')).toEqual([]);
  });

  it('place a time on the day it has where the person is', async () => {
    const { alex } = await setupPeople();
    // 01:00 in Berlin is still the evening before in New York.
    await alex.add({ title: 'Anruf', due: due('2027-01-06', '01:00') });
    expect(await view(alex, 'today')).toEqual([]);
    expect(await view(alex, 'today', 'America/New_York')).toEqual(['Anruf']);
  });

  it('refuse unknown time zones', async () => {
    const { alex } = await setupPeople();
    expect((await alex.send('GET', '/today')).status).toBe(400);
    expect((await alex.send('GET', '/planned?timeZone=Mars')).status).toBe(400);
  });
});

describe('done today', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-05T10:00Z'), toFake: ['Date'] });
  });
  afterEach(() => vi.useRealTimers());

  it('counts what was completed since midnight of the person', async () => {
    const { alex } = await setupPeople();
    const first = await alex.add({ title: 'Eins' });
    await alex.add({ title: 'Noch offen', due: due('2027-01-05') });
    await alex.change(first.id, { status: 'done' });
    expect(await doneToday(alex)).toBe(1);

    await alex.change(first.id, { status: 'open' });
    expect(await doneToday(alex)).toBe(0);
    await alex.change(first.id, { status: 'done' });
    vi.setSystemTime(new Date('2027-01-05T22:59:59Z'));
    expect(await doneToday(alex)).toBe(1);
    vi.setSystemTime(new Date('2027-01-05T23:00:00Z'));
    expect(await doneToday(alex)).toBe(0);
    expect(await doneToday(alex, 'America/New_York')).toBe(1);
  });

  it('keeps private tasks from others and refuses unknown time zones', async () => {
    const { alex, bea } = await setupPeople();
    const task = await alex.add({ title: 'Privat' });
    await alex.change(task.id, { status: 'done' });
    expect(await doneToday(bea)).toBe(0);
    expect((await alex.send('GET', '/today/done?timeZone=Mars')).status).toBe(400);
  });
});

describe('search', () => {
  it('finds umlauts, parts of words and every field', async () => {
    const { alex } = await setupPeople();
    await alex.add({ title: 'MÜLLTONNE rausstellen' });
    await alex.add({ title: 'Paket', notes: 'Größe prüfen' });
    await alex.add({ title: 'Termin', place: 'Übersee-Museum' });
    expect(await search(alex, 'müll')).toEqual(['MÜLLTONNE rausstellen']);
    expect(await search(alex, 'tonne raus')).toEqual(['MÜLLTONNE rausstellen']);
    expect(await search(alex, 'GRÖSSE')).toEqual(['Paket']);
    expect(await search(alex, 'übersee')).toEqual(['Termin']);
    // The same letter written as "u" plus a combining mark, as some keyboards do.
    expect(await search(alex, 'mu\u0308ll')).toHaveLength(1);
    expect(await search(alex, 'müll paket')).toEqual([]);
    expect(await search(alex, '%')).toEqual([]);
    expect(await search(alex, '  ')).toEqual([]);
  });

  it('includes the archive only on request, and never the trash', async () => {
    const { alex } = await setupPeople();
    const done = await alex.add({ title: 'Milch alt' });
    await alex.change(done.id, { status: 'done' });
    await alex.add({ title: 'Milch neu' });
    const deleted = await alex.add({ title: 'Milch weg' });
    await alex.send('DELETE', `/tasks/${deleted.id}`);
    expect(await search(alex, 'milch')).toEqual(['Milch neu']);
    expect(await search(alex, 'milch', true)).toEqual(['Milch neu', 'Milch alt']);
  });
});

it('shows nobody the tasks of someone else', async () => {
  const { alex, bea } = await setupPeople();
  await alex.add({ title: 'Geheim', due: due('2020-01-01') });
  expect(await view(alex, 'today')).toEqual(['Geheim']);
  expect(await view(bea, 'today')).toEqual([]);
  expect(await view(bea, 'planned')).toEqual([]);
  expect(await search(bea, 'geheim', true)).toEqual([]);
});

it('answers within 300 ms with 2,000 tasks', async () => {
  const { alex, db } = await setupPeople();
  const start = Date.now();
  db.insert(tasks)
    .values(
      Array.from({ length: 2000 }, (_, index) => {
        const day = new Date(start + (index - 1000) * 6 * 60 * 60_000).toISOString();
        const done = index % 4 === 0;
        return {
          listId: alex.listId,
          title: `Aufgabe Nummer ${index}`,
          notes: 'Ein paar Sätze, wie man sie üblicherweise dazuschreibt. '.repeat(5),
          dueDate: day.slice(0, 10),
          dueTime: day.slice(11, 16),
          dueTimeZone: berlin,
          status: done ? ('done' as const) : ('open' as const),
          completedAt: done ? new Date() : null,
        };
      }),
    )
    .run();
  const paths = [
    `/today?timeZone=${berlin}`,
    `/planned?timeZone=${berlin}`,
    '/archive',
    `/lists/${alex.listId}/tasks`,
    '/search?q=nummer%20199&archive=true',
  ];
  for (const path of paths) {
    const before = performance.now();
    // oxlint-disable-next-line no-await-in-loop -- measures one request at a time
    const response = await alex.send('GET', path);
    // oxlint-disable-next-line no-await-in-loop -- the body belongs to the measured time
    expect((await response.json()).error).toBeUndefined();
    expect(performance.now() - before, path).toBeLessThan(300);
  }
});
