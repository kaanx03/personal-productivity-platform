import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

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
  'hover:bg-[#eeeef1] focus:bg-surface ' +
  'disabled:opacity-45 disabled:cursor-not-allowed';

export const inputClass = `${well} h-10 px-3 text-body`;

export function TextInput({
  invalid,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={`${inputClass} ${invalid ? 'shadow-[inset_0_0_0_1.5px_theme(colors.danger.DEFAULT)]' : ''} ${className}`}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

/** Label, control, and its supporting line, aligned the same way everywhere. */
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
  const helpId = error ? `${id}-err` : hint ? `${id}-hint` : undefined;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block font-ui text-label uppercase text-ink-3 mb-2">
        {label}
      </label>
      {children(id, helpId)}
      {error ? (
        <p id={helpId} className="fade-in mt-2 text-meta text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={helpId} className="mt-2 text-meta text-ink-4">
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
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative flex p-1 rounded bg-surface-sunken shadow-inset"
    >
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-1 rounded-sm bg-surface shadow-raise transition-transform duration-3 ease-out"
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
            value === o.value ? 'text-ink' : 'text-ink-3 hover:text-ink-2'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
