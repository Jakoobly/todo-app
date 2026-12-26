import { Repeat as RepeatIcon } from 'lucide-react';
import { weekdayNames } from '../i18n/dates.ts';
import { t } from '../i18n/language.ts';
import { DetailRow } from '../ui/DetailRow.tsx';
import { Select } from '../ui/fields.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { TextField } from '../ui/TextField.tsx';
import { type RepeatDraft, repeatOf, repeatText } from './repeatDraft.ts';

type RepeatRowProps = { draft: RepeatDraft; change: (draft: RepeatDraft) => void };

const units = ['', 'day', 'week', 'month', 'year'] as const;

export function RepeatRow({ draft, change }: RepeatRowProps) {
  const { unit } = draft;
  const repeat = repeatOf(draft);
  const set = (values: Partial<RepeatDraft>) => change({ ...draft, ...values });

  return (
    <DetailRow icon={RepeatIcon} label={t('repeat.title')} value={repeat ? repeatText(repeat) : ''}>
      <div className="space-y-4">
        <Select
          label={t('repeat.howOften')}
          name="unit"
          value={unit}
          onChange={(event) => {
            const next = units.find((value) => value === event.target.value);
            if (next !== undefined) set({ unit: next });
          }}
        >
          {units.map((value) => (
            <option key={value} value={value}>
              {value ? t(`repeat.always.${value}`) : t('repeat.never')}
            </option>
          ))}
        </Select>
        {unit && (
          <>
            <TextField
              label={t(`repeat.howMany.${unit}`)}
              name="every"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              required
              value={draft.every}
              onChange={(event) => set({ every: event.target.value })}
            />
            {unit === 'week' && <Weekdays draft={draft} set={set} />}
            <Segmented
              legend={t('repeat.nextFrom')}
              name="from"
              options={[
                { value: 'due', label: t('repeat.fromDue') },
                { value: 'completion', label: t('repeat.fromCompletion') },
              ]}
              value={draft.from}
              onChange={(from) => set({ from })}
            />
            <Ending draft={draft} set={set} />
          </>
        )}
      </div>
    </DetailRow>
  );
}

type PartProps = { draft: RepeatDraft; set: (values: Partial<RepeatDraft>) => void };

function Weekdays({ draft: { weekdays }, set }: PartProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-secondary">{t('repeat.onWeekdays')}</legend>
      <div className="grid grid-cols-7 gap-1">
        {weekdayNames().map((name, index) => {
          const day = index + 1;
          return (
            <label
              key={name}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-control bg-subtle text-sm transition-colors duration-200 has-checked:bg-primary has-checked:font-medium has-checked:text-canvas focus-ring"
            >
              <input
                type="checkbox"
                name="weekdays"
                value={day}
                checked={weekdays.includes(day)}
                onChange={(event) =>
                  set({
                    weekdays: event.target.checked
                      ? [...weekdays, day]
                      : weekdays.filter((other) => other !== day),
                  })
                }
                className="sr-only"
              />
              {name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Ending({ draft: { ends, until, times }, set }: PartProps) {
  return (
    <div className="space-y-3">
      <Segmented
        legend={t('repeat.ends')}
        name="ends"
        options={[
          { value: 'never', label: t('repeat.never') },
          { value: 'until', label: t('repeat.endsUntil') },
          { value: 'times', label: t('repeat.endsTimes') },
        ]}
        value={ends}
        onChange={(value) => set({ ends: value })}
      />
      {ends === 'until' && (
        <TextField
          label={t('repeat.lastDate')}
          name="until"
          type="date"
          required
          value={until}
          onChange={(event) => set({ until: event.target.value })}
        />
      )}
      {ends === 'times' && (
        <TextField
          label={t('repeat.timesLeft')}
          name="times"
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
          required
          value={times}
          onChange={(event) => set({ times: event.target.value })}
        />
      )}
    </div>
  );
}
