import { Repeat as RepeatIcon } from 'lucide-react';
import { DetailRow } from '../ui/DetailRow.tsx';
import { Select } from '../ui/fields.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { TextField } from '../ui/TextField.tsx';
import { type RepeatDraft, repeatOf, repeatText, weekdayNames } from './repeatDraft.ts';

type RepeatRowProps = { draft: RepeatDraft; change: (draft: RepeatDraft) => void };

const units = [
  { value: '', label: 'Nie' },
  { value: 'day', label: 'Täglich' },
  { value: 'week', label: 'Wöchentlich' },
  { value: 'month', label: 'Monatlich' },
  { value: 'year', label: 'Jährlich' },
] as const;

const plurals = { day: 'Tage', week: 'Wochen', month: 'Monate', year: 'Jahre' };

export function RepeatRow({ draft, change }: RepeatRowProps) {
  const { unit } = draft;
  const repeat = repeatOf(draft);
  const set = (values: Partial<RepeatDraft>) => change({ ...draft, ...values });

  return (
    <DetailRow icon={RepeatIcon} label="Wiederholung" value={repeat ? repeatText(repeat) : ''}>
      <div className="space-y-4">
        <Select
          label="Wie oft?"
          name="unit"
          value={unit}
          onChange={(event) => {
            const next = units.find(({ value }) => value === event.target.value);
            if (next) set({ unit: next.value });
          }}
        >
          {units.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        {unit && (
          <>
            <TextField
              label={`Alle wie viele ${plurals[unit]}?`}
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
              legend="Nächster Termin zählt ab"
              name="from"
              options={[
                { value: 'due', label: 'festem Termin' },
                { value: 'completion', label: 'Abhaken' },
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
      <legend className="mb-2 text-sm text-secondary">
        An diesen Tagen (ohne Auswahl: Wochentag des Datums)
      </legend>
      <div className="grid grid-cols-7 gap-1">
        {weekdayNames.map((name, index) => {
          const day = index + 1;
          return (
            <label
              key={name}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-control bg-subtle text-sm has-checked:bg-primary has-checked:font-medium has-checked:text-canvas has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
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
        legend="Endet"
        name="ends"
        options={[
          { value: 'never', label: 'Nie' },
          { value: 'until', label: 'Am Datum' },
          { value: 'times', label: 'Nach Anzahl' },
        ]}
        value={ends}
        onChange={(value) => set({ ends: value })}
      />
      {ends === 'until' && (
        <TextField
          label="Letztes mögliches Datum"
          name="until"
          type="date"
          required
          value={until}
          onChange={(event) => set({ until: event.target.value })}
        />
      )}
      {ends === 'times' && (
        <TextField
          label="Wie oft noch, dieses Mal eingeschlossen?"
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
