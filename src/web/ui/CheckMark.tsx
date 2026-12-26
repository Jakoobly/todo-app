type CheckMarkProps = {
  /** Draws circle and check right away, for the moment a goal is reached. */
  drawn?: boolean;
  className?: string;
};

/** The circle of a task. Whether it is filled depends on data-checked around it, see styles.css. */
export const CheckMark = ({ drawn = false, className = '' }: CheckMarkProps) => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    className={`${drawn ? 'check-drawn' : 'check-mark'} ${className}`}
  >
    <circle cx="12" cy="12" r="10.5" />
    <path d="M7.4 12.4l3.1 3.1 6.2-6.6" />
  </svg>
);
