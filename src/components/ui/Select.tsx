import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { snappy } from '../../lib/motion';
import { Icon } from './Icon';

export type SelectOption<T extends string> = { value: T; label: string; group?: string };

type Placement = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

const MAX_HEIGHT = 320;
const GAP = 6;

/**
 * A designed dropdown — never the browser's `<select>`.
 *
 * The trigger is a well like a text field; the list opens as a popover on the page's own
 * surface, grouped under small labels. It is portalled to `<body>` and positioned from the
 * trigger, so a scrolling panel cannot clip it, and it flips upward when there is no room
 * below.
 *
 * Focus never leaves the trigger: the highlighted option is announced through
 * `aria-activedescendant`, which is also what keeps a sheet's focus trap intact. Arrow keys
 * move, Enter picks, Escape closes (and only closes — the listener sits on `window` in the
 * capture phase, ahead of the sheet's own Escape), and typing a letter jumps to the next
 * option starting with it.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  icon?: string;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<Placement | null>(null);
  // The key handler lives outside React's render, so it reads the highlight from here.
  const activeRef = useRef(active);
  activeRef.current = active;

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const current = options[selectedIndex];

  function show() {
    setActive(selectedIndex);
    setOpen(true);
  }

  function pick(index: number) {
    const o = options[index];
    if (o) onChange(o.value);
    setOpen(false);
  }

  // Position from the trigger, and keep it there while anything scrolls or resizes.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = triggerRef.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - GAP - 12;
      const above = r.top - GAP - 12;
      const up = below < Math.min(MAX_HEIGHT, 200) && above > below;
      setPlace({
        left: r.left,
        width: r.width,
        maxHeight: Math.min(MAX_HEIGHT, up ? above : below),
        ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
      });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open]);

  // The highlighted option stays in view as the arrows move it.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // Keyboard, while open. See the comment above for why this is on `window`, capturing.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === 'Escape') {
        stop();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        stop();
        setActive((i) => Math.min(options.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        stop();
        setActive((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        stop();
        setActive(0);
      } else if (e.key === 'End') {
        stop();
        setActive(options.length - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        stop();
        pick(activeRef.current);
      } else if (e.key === 'Tab') {
        setOpen(false);
      } else if (e.key.length === 1 && /\S/.test(e.key)) {
        const ch = e.key.toLowerCase();
        setActive((i) => {
          for (let k = 1; k <= options.length; k++) {
            const j = (i + k) % options.length;
            if (options[j].label.toLowerCase().startsWith(ch)) return j;
          }
          return i;
        });
      }
    }
    function onPointer(e: PointerEvent) {
      const t = e.target as Node;
      if (listRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
    // `pick` closes over `options` and `onChange`, both of which are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, options, onChange]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            show();
          }
        }}
        className="pressable w-full h-10 pl-3 pr-2.5 flex items-center gap-2 rounded bg-surface-sunken shadow-inset text-left text-body text-ink hover:bg-surface-sunken-hover"
      >
        {icon ? <Icon name={icon} className="text-[17px] text-ink-3" /> : null}
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        {current?.group ? (
          <span className="font-ui text-meta text-ink-4 shrink-0">{current.group}</span>
        ) : null}
        <motion.span
          className="grid place-items-center text-ink-3"
          animate={{ rotate: open ? 180 : 0 }}
          transition={snappy}
        >
          <Icon name="keyboard_arrow_down" className="text-[18px]" />
        </motion.span>
      </button>

      {createPortal(
        <AnimatePresence>
          {open && place ? (
            <motion.div
              ref={listRef}
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              className="fixed z-[70] overflow-y-auto rounded-md bg-surface shadow-panel p-1.5 border border-hairline"
              style={{
                left: place.left,
                width: place.width,
                top: place.top,
                bottom: place.bottom,
                maxHeight: place.maxHeight,
              }}
              initial={{ opacity: 0, y: place.top !== undefined ? -4 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={snappy}
            >
              {options.map((o, i) => {
                const header = o.group && o.group !== options[i - 1]?.group;
                const selected = o.value === value;
                return (
                  <div key={o.value}>
                    {header ? (
                      <p
                        className={`px-2.5 pb-1 font-ui text-label uppercase text-ink-4 ${
                          i === 0 ? 'pt-1.5' : 'pt-3'
                        }`}
                      >
                        {o.group}
                      </p>
                    ) : null}
                    <div
                      id={`${id}-opt-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={selected}
                      onPointerEnter={() => setActive(i)}
                      onClick={() => pick(i)}
                      className={`flex items-center gap-2 h-9 px-2.5 rounded-sm cursor-pointer text-body-sm ${
                        i === active ? 'bg-surface-sunken text-ink' : 'text-ink-2'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                      {selected ? <Icon name="check" className="text-[16px] text-ink" /> : null}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
