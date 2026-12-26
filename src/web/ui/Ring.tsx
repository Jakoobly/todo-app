import { Check } from 'lucide-react';

const radius = 25;
const length = 2 * Math.PI * radius;

type RingProps = { done: number; total: number; label: string };

/** Closes with every completed task. The number in the middle is what is left. */
export function Ring({ done, total, label }: RingProps) {
  const open = total - done;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center text-lg font-semibold tabular-nums">
      <span className="sr-only">{label}</span>
      <svg aria-hidden viewBox="0 0 58 58" className="absolute inset-0 -rotate-90 fill-none">
        <circle cx="29" cy="29" r={radius} strokeWidth="4" className="stroke-subtle" />
        <circle
          cx="29"
          cy="29"
          r={radius}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - done / total)}
          // A round line of length zero would still be a dot.
          className={`ring-value stroke-primary ${done === 0 ? 'opacity-0' : ''}`}
        />
      </svg>
      <span key={open} aria-hidden className="ring-number">
        {open === 0 ? <Check size={24} strokeWidth={2.25} /> : open}
      </span>
    </span>
  );
}
