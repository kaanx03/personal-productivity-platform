import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { Icon } from './Icon';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerQuiet'
  | 'onDark'
  | 'onPhoto'
  | 'onPhotoSolid';
export type ButtonSize = 'sm' | 'md' | 'lg';

type Base = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onAnimationStart' | 'onDragStart' | 'onDragEnd' | 'onDrag'
>;

type ButtonProps = Base & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Material Symbols glyph placed before the label. */
  icon?: string;
  /** Swaps the label for a spinner and blocks input, without changing width. */
  loading?: boolean;
  block?: boolean;
  /** No give under the press: the meditation screen's controls, where the owner wanted none. */
  still?: boolean;
  children?: ReactNode;
};

/**
 * One button, a few voices (two of them for paper turned dark or a picture).
 *
 * Only `primary` is solid ink: at most one per region, so the eye always finds the next
 * action. Hover changes colour and nothing else — buttons used to rise a pixel under the
 * pointer, and a screen of controls shifting as the mouse crossed it was restless rather
 * than responsive. The press is a spring, so a rapid click does not queue up.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    icon,
    loading = false,
    block = false,
    still = false,
    className = '',
    children,
    disabled,
    // Never the browser's default of "submit": inside a form, a Cancel or a close button
    // used to submit it — saving a rename that was being abandoned, or creating the day
    // whose name was just dismissed. Submitting is asked for with `type="submit"`.
    type = 'button',
    ...rest
  },
  ref,
) {
  const iconSize = size === 'lg' ? 'text-[18px]' : size === 'md' ? 'text-[16px]' : 'text-[15px]';
  const off = disabled ?? loading;

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={off}
      aria-busy={loading || undefined}
      whileTap={off || still ? undefined : { scale: 0.96 }}
      transition={snappy}
      className={[
        'relative inline-flex items-center justify-center gap-1.5 rounded select-none font-ui whitespace-nowrap',
        'transition-colors duration-150 ease-out disabled:opacity-40 disabled:cursor-not-allowed',
        SIZES[size],
        VARIANTS[variant],
        block ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <motion.span
        className="inline-flex items-center gap-1.5"
        animate={{ opacity: loading ? 0 : 1 }}
        transition={snappy}
      >
        {icon ? <Icon name={icon} className={iconSize} /> : null}
        {children}
      </motion.span>

      <AnimatePresence>
        {loading ? (
          <motion.span
            className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={snappy}
          >
            <Spinner />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.button>
  );
});

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-button-sm tap-pad',
  md: 'h-10 px-4 text-button',
  lg: 'h-11 px-5 text-button',
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-action text-on-action hover:bg-action-hover shadow-raise',
  secondary: 'bg-surface text-ink shadow-raise hover:bg-surface-hover',
  ghost: 'bg-transparent text-ink-2 hover:bg-action-soft hover:text-ink',
  danger: 'bg-danger text-white hover:brightness-110 shadow-raise',
  // The way into something that cannot be undone (Start over): red words on the plain
  // button, filling red under the pointer, as GitHub's Danger zone buttons do.
  dangerQuiet: 'bg-surface text-danger-text shadow-raise hover:bg-danger hover:text-white',
  onDark: 'on-dark bg-white/15 text-white hover:bg-white/25',
  // Over a picture that stays bright (the timer's background): `onDark`'s white tint
  // would lighten what is behind the words, so these darken it instead, and the one
  // action that matters is white, as `primary` is the one solid button on paper.
  onPhoto: 'on-dark bg-black/40 text-white hover:bg-black/55',
  onPhotoSolid: 'on-dark bg-white text-on-white hover:bg-white/85 shadow-raise',
};

function Spinner() {
  return (
    <motion.svg
      viewBox="0 0 16 16"
      className="w-4 h-4"
      aria-hidden="true"
      animate={{ rotate: 360 }}
      transition={{ duration: 0.75, repeat: Infinity, ease: 'linear' }}
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

/**
 * Icon-only control. Square so a row of them aligns, and it always carries a label for
 * screen readers because a glyph alone is not a name.
 */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Base & {
    icon: string;
    label: string;
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** No give under the press (see `Button`). */
    still?: boolean;
  }
>(function IconButton(
  {
    icon,
    label,
    variant = 'ghost',
    size = 'md',
    still = false,
    className = '',
    disabled,
    type = 'button',
    ...rest
  },
  ref,
) {
  const box = size === 'lg' ? 'h-11 w-11' : size === 'md' ? 'h-10 w-10' : 'h-8 w-8 tap-pad';
  const glyph = size === 'lg' ? 'text-[20px]' : size === 'md' ? 'text-[18px]' : 'text-[16px]';

  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled}
      whileTap={disabled || still ? undefined : { scale: 0.92 }}
      transition={snappy}
      className={`inline-grid place-items-center rounded transition-colors duration-150 ease-out disabled:opacity-40 disabled:cursor-not-allowed ${box} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      <Icon name={icon} className={glyph} />
    </motion.button>
  );
});

/**
 * A destructive action that asks once.
 *
 * The first press arms it — the button turns red and says what the second press will do —
 * and a second press within four seconds does it. Otherwise it quietly disarms. That is
 * the whole confirmation: no dialog to read, but no one-click loss of a day's program or a
 * habit's history either (Nielsen's "error prevention"). Pass `icon` and `label` for the
 * small icon-only form; it arms into a compact labelled button in the same place.
 *
 * Each state pops in where the other was — it used to cut, and the red appeared from
 * nowhere. Confirming leaves it armed: whatever it deleted is on its way out, and the
 * control fading with it should still say what was done. `className` is for placing it
 * (`mr-auto`, a hover reveal) and sits on the wrapper, so reveal it on `focus-within`.
 */
export function ConfirmButton({
  children,
  confirm,
  onConfirm,
  size = 'md',
  icon,
  label,
  plain = false,
  onPhoto = false,
  still = false,
  className = '',
}: {
  children?: ReactNode;
  confirm?: string;
  onConfirm: () => void;
  size?: ButtonSize;
  /**
   * The glyph, in both states — `delete` when not given. With `label` the button is icon-only
   * and `label` is the name a screen reader hears; with children it sits beside the words.
   * An action that deletes nothing (a restore, a slip, a reset) says so with its own glyph.
   */
  icon?: string;
  label?: string;
  /**
   * Starts as an ordinary button rather than red words: for an action that loses nothing
   * for good, like going back to a copy (what it replaces is kept). It still arms in red.
   */
  plain?: boolean;
  /**
   * Over a photograph (a quit's card): dark glass and white words until armed, since red
   * words on a dark picture are under 3:1. It still arms in the red fill.
   */
  onPhoto?: boolean;
  /** No give under the press (see `Button`). */
  still?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const glyph = icon ?? 'delete';
  // The first render shows as it is; only a change of state pops.
  const settled = useRef(false);

  useEffect(() => {
    settled.current = true;
  }, []);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);

  const control = armed ? (
    // Disarmed as it acts: a button that outlives its action (a slip, a restore) would
    // otherwise stay armed for its four seconds, and a second press would do it twice.
    <Button
      size={size}
      variant="danger"
      icon={glyph}
      still={still}
      type="button"
      onClick={() => {
        setArmed(false);
        onConfirm();
      }}
      autoFocus
    >
      {confirm ?? t('common.yesDelete')}
    </Button>
  ) : icon && label ? (
    <IconButton
      icon={icon}
      label={label}
      size={size}
      variant={onPhoto ? 'onPhoto' : undefined}
      still={still}
      type="button"
      onClick={() => setArmed(true)}
    />
  ) : (
    <Button
      size={size}
      // Quiet until armed: the ghost's grey words, and red only once pressed. A red text class
      // sat here, but Tailwind writes the reds before the inks, so the ghost's grey always won.
      variant={onPhoto ? 'onPhoto' : plain ? 'secondary' : 'ghost'}
      icon={glyph}
      still={still}
      type="button"
      onClick={() => setArmed(true)}
    >
      {children}
    </Button>
  );

  return (
    <span className={`inline-flex ${className}`}>
      <motion.span
        key={armed ? 'armed' : 'idle'}
        className="inline-flex"
        initial={settled.current ? { opacity: 0, scale: 0.9 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={snappy}
      >
        {control}
      </motion.span>
    </span>
  );
}
