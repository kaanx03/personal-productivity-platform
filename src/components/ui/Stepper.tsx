import { useEffect, useRef, useState } from 'react';
import { decimalsForStep, digitsFor, numberDraft, numberFrom } from '../../domain/format';
import { useI18n } from '../../i18n';
import { Icon } from './Icon';

type StepperProps = {
  value: number;
  step: number;
  unit?: string;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  /** `dark` sits on a photograph; `light` sits on paper. */
  tone?: 'dark' | 'light';
  label: string;
  /**
   * Renders the value instead of the default `number + unit` — used by time habits,
   * which are stored in minutes but read as `1h 30m`. Editing still takes the raw
   * number, so the field shows `90` and says what that means.
   */
  format?: (value: number) => string;
  /** Sits next to the field while typing, when `format` hides what the number means. */
  editUnit?: string;
  /**
   * Enter in the typed field: commit the number *and* act on it. The weight card logs on
   * Enter this way — typing a new weight and pressing Enter used to update only the
   * stepper, leaving the reading unsaved until the button was pressed as well.
   */
  onSubmit?: (value: number) => void;
  /**
   * Decimals the value keeps — typed or stepped. The step's own by default: a step of 1 or
   * 500 means whole numbers (steps, calories, reps), 0.1 means one decimal (a weight).
   */
  decimals?: number;
};

/**
 * Changing a number, without the browser's arrows.
 *
 * Native `<input type=number>` spinners are two-pixel targets that look like a form from
 * 2005, so they are turned off globally in `index.css` and this replaces them. Three
 * things make it feel like a real control:
 *
 *  - **Hold to repeat.** Press and hold accelerates — 400 ms, then every 90 ms, then
 *    every 40 ms. Getting from 0 to 10,000 steps is one long press, not twenty clicks.
 *  - **Type when you know the number.** Click the figure and it becomes a plain field;
 *    Enter or blur commits, Escape abandons. No spinner, no scroll-to-change.
 *  - **Both ends are honest.** The minus dims at the floor rather than silently doing
 *    nothing.
 *  - **Only a number goes in.** The typed field takes digits and, where the value keeps
 *    decimals, one separator — no minus, no exponent, no letters, and no more decimals or
 *    digits than the field can hold (`numberDraft`). What is committed is rounded and held
 *    within the range (`numberFrom`), so -100 or 5.5 steps can never be recorded.
 */
export function Stepper({
  value,
  step,
  unit,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  onChange,
  tone = 'light',
  label,
  format,
  editUnit,
  onSubmit,
  decimals = decimalsForStep(step),
}: StepperProps) {
  const { t, num } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const f = 10 ** decimals;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * f) / f));
  const atMin = value <= min;
  const atMax = value >= max;

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function commit(submit = false) {
    const next = numberFrom(draft, { decimals, min, max }) ?? value;
    if (next !== value) onChange(next);
    setEditing(false);
    if (submit) onSubmit?.(next);
  }

  const dark = tone === 'dark';
  const btn = dark
    ? 'bg-white/15 text-white hover:bg-white/25 active:bg-white/30'
    : 'bg-surface-sunken text-ink-2 hover:bg-action-soft hover:text-ink';

  return (
    <div
      className={`flex items-center gap-2 ${dark ? 'on-dark' : ''}`}
      role="group"
      aria-label={label}
    >
      <RepeatButton
        icon="remove"
        label={t('common.decrease', { label })}
        className={btn}
        disabled={atMin}
        onPress={() => onChange(clamp(value - step))}
      />

      <div className="min-w-0 flex-1 text-center">
        {editing ? (
          <div className="flex items-center justify-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              inputMode={decimals > 0 ? 'decimal' : 'numeric'}
              autoComplete="off"
              value={draft}
              onChange={(e) => setDraft(numberDraft(e.target.value, decimals, digitsFor(max)))}
              onBlur={() => commit()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  // Inside a form this would also submit it; the stepper decides instead.
                  e.preventDefault();
                  commit(true);
                }
                if (e.key === 'Escape') setEditing(false);
              }}
              aria-label={label}
              className={`figure min-w-0 flex-1 h-9 text-center text-num-md rounded border-0 px-1 ${
                dark ? 'bg-white/20 text-white' : 'bg-surface-sunken text-ink'
              }`}
            />
            {editUnit ? (
              <span
                className={`font-ui text-meta shrink-0 ${dark ? 'text-white/60' : 'text-ink-4'}`}
              >
                {editUnit}
              </span>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(numberDraft(String(value), decimals, digitsFor(max)));
              setEditing(true);
            }}
            title={t('common.typeValue')}
            className={`pressable w-full h-9 rounded px-1 ${
              dark ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-surface-sunken'
            }`}
          >
            <span className="figure text-num-md">{format ? format(value) : num(value)}</span>
            {unit && !format ? (
              <span className={`font-ui text-meta ml-1 ${dark ? 'text-white/60' : 'text-ink-4'}`}>
                {unit}
              </span>
            ) : null}
          </button>
        )}
      </div>

      <RepeatButton
        icon="add"
        label={t('common.increase', { label })}
        className={btn}
        disabled={atMax}
        onPress={() => onChange(clamp(value + step))}
      />
    </div>
  );
}

const FIRST_DELAY = 400;
const FAST_AFTER = 6;

/** Press-and-hold with acceleration. Cleans up on pointer loss, not just on pointer up. */
function RepeatButton({
  icon,
  label,
  className,
  disabled,
  onPress,
}: {
  icon: string;
  label: string;
  className: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const count = useRef(0);
  // A key on it is down: the click that key may send is not another step.
  const keyed = useRef(false);
  const latest = useRef(onPress);
  latest.current = onPress;

  const stop = () => {
    clearTimeout(timer.current);
    count.current = 0;
  };

  useEffect(() => stop, []);
  // Reaching the floor or the ceiling ends a hold: the button turns disabled under the
  // pointer, and a disabled button may never hear the pointer come up.
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);

  const tick = () => {
    latest.current();
    count.current += 1;
    const gap = count.current > FAST_AFTER ? 40 : 90;
    timer.current = setTimeout(tick, gap);
  };

  const start = () => {
    if (disabled) return;
    latest.current();
    count.current = 1;
    timer.current = setTimeout(tick, FIRST_DELAY);
  };

  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      // Keyboard users get one step per press; holding a key already repeats.
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          keyed.current = true;
          latest.current();
        }
      }}
      // Cleared after the click a key may still send on its way up has been and gone.
      onKeyUp={() => setTimeout(() => (keyed.current = false), 0)}
      // A click with no pointer behind it (`detail` 0): a screen reader's "activate", voice
      // control, `element.click()`. Those send no pointerdown, so the button did nothing for
      // them. A press by pointer is a click too, with `detail` 1, already counted on the way
      // down, and a key's own click is not counted twice (`keyed`).
      onClick={(e) => {
        if (e.detail === 0 && !keyed.current && !disabled) latest.current();
      }}
      className={`pressable tap-pad grid place-items-center w-9 h-9 shrink-0 rounded select-none touch-none ${className}`}
    >
      <Icon name={icon} className="text-[18px]" />
    </button>
  );
}
