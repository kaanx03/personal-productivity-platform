import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';

/**
 * Inputs sit *in* the surface rather than being drawn on top of it: a sunken well, no
 * outline. Focusing lifts it to white; the hairline edge that marks focus is defined once
 * in `index.css`, where text fields are deliberately excluded from the halo every other
 * control uses — see the comment there.
 */
const well =
  'w-full rounded bg-surface-sunken text-ink border-0 shadow-inset ' +
  'placeholder:text-ink-4 ' +
  'transition-[background-color,box-shadow] duration-2 ease-out ' +
  'hover:bg-surface-sunken-hover focus:bg-surface ' +
  'disabled:opacity-45 disabled:cursor-not-allowed';

const inputClass = `${well} h-10 px-3 text-body`;

export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function TextInput({ invalid, className = '', ...rest }, ref) {
  return (
    <input
      ref={ref}
      // `!` because the well's own `shadow-inset` is emitted later in the stylesheet and
      // silently won: the red edge was never drawn, and the only sign of a missing name
      // was the message.
      className={`${inputClass} ${invalid ? '!shadow-[inset_0_0_0_1.5px_theme(colors.danger.DEFAULT)]' : ''} ${className}`}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
});

/** A text field for writing at length — the same well as `TextInput`, grown to a page. */
export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className = '', ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={`${well} block px-3.5 py-3 text-body resize-none ${className}`}
      {...rest}
    />
  );
});

/**
 * Label, control, and its supporting line, aligned the same way everywhere.
 *
 * An error sits at the right end of the label row, not on a line of its own under the
 * control. That row is always there, so a message appearing or clearing moves nothing:
 * as a new line it pushed every field below it down, and the whole form jumped the moment
 * it was submitted. `leading-none` keeps the message inside the label's line height, so
 * the row cannot grow by the two pixels the larger text would otherwise add. A hint is
 * always present when given, so it can stay below — it never appears or disappears.
 */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}) {
  const id = useId();
  const errorId = error ? `${id}-err` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <label htmlFor={id} className="block font-ui text-label uppercase text-ink-3">
          {label}
        </label>
        {error ? (
          <p
            id={errorId}
            role="alert"
            className="fade-in min-w-0 truncate text-meta leading-none text-danger-text"
          >
            {error}
          </p>
        ) : null}
      </div>
      {children(id, describedBy)}
      {hint ? (
        <p id={hintId} className="mt-2 text-meta text-ink-4">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Segmented control. The active segment is marked by a sliding surface rather than by
 * recolouring each option, so switching reads as one object moving.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  onPhoto = false,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** Over a picture: a dark well and a white thumb, the same in both themes. */
  onPhoto?: boolean;
}) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`relative flex p-1 rounded ${
        onPhoto ? 'on-dark bg-black/40' : 'bg-surface-sunken shadow-inset'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 bottom-1 left-1 rounded-sm shadow-raise transition-transform duration-3 ease-out ${
          onPhoto ? 'bg-white' : 'bg-surface'
        }`}
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`pressable relative z-10 flex-1 h-9 rounded-sm font-ui text-button transition-colors duration-2 ease-out ${
            onPhoto
              ? value === o.value
                ? 'text-on-white'
                : 'text-white/85 hover:text-white'
              : value === o.value
                ? 'text-ink'
                : 'text-ink-3 hover:text-ink-2'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
