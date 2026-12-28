import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  startTransition,
  type ReactNode,
} from 'react';
import { PresenceContext, motion } from 'motion/react';
import { Icon } from '../components/ui/Icon';
import { useI18n } from '../i18n';
import { snappy } from '../lib/motion';
import type { NavItem, View } from './nav';
import { PageLifeContext, type PageLife } from './pageActive';

/**
 * Nothing on a page animates its way in. On a phone a page is built when it is needed and
 * as it waits beside the one on screen, and every rise, fade and cascade a section had for
 * its arrival played whenever that happened, often as a swipe brought it in: sections slid
 * up, rows came in sideways, the habits' stamps were pressed again (the owner, October 2026:
 * "everything stays still"). A presence that says "do not animate the first appearance"
 * (what `AnimatePresence initial={false}` says to its children) holds for the whole page;
 * what changes later (a habit added, a sheet, a set logged) has its own presence and still
 * moves.
 */
const STILL = {
  id: 'pager',
  initial: false as const,
  isPresent: true,
  custom: undefined,
  onExitComplete: () => undefined,
  register: () => () => undefined,
};

/** How far a page must be pulled, as a share of the screen, to go on to the next. */
const COMMIT = 0.3;
/** Or how fast it is flung, in pixels a millisecond. */
const FLING = 0.45;
/** Pulled past the first or the last page, it gives a quarter of the way. */
const RESIST = 0.25;

/**
 * The pages on a phone, side by side: a swipe across the screen goes to the page beside
 * this one, following the finger, and can be held halfway, as a phone's apps do (the
 * owner, October 2026). Let go past a third of the screen, or flung, it goes on; else it
 * springs back. The bar at the foot still goes anywhere in one press.
 *
 * The pages either side are built ahead, out of sight, once this one has settled, in a
 * transition so the build never holds a frame; until then a swipe shows the page's name
 * where it will be. They sit fixed under the header, showing their top, each on a layer of
 * its own, so pulling them along is only the compositor moving layers. The page on screen
 * is the only one in the flow (the window still scrolls); at the end of a swipe the window
 * goes back to the top while that page is out of sight, and the one pulled in takes its
 * place. Nothing is built again: the pages only change places, and a swipe back is
 * instant.
 *
 * What a swipe never starts on: a field, a control that holds (`touch-none`: a stepper's
 * ±, a drag handle), anything marked `data-no-swipe`, and a strip that scrolls sideways
 * of its own (the lift pills); there the finger does what it did.
 */
export function Pager({
  view,
  dayKey,
  items,
  render,
  behind,
  follow,
  onSwipe,
}: {
  view: View;
  dayKey: string;
  items: readonly NavItem[];
  render: (v: View) => ReactNode;
  /** What a page waiting beside this one has under it (the Study page's picture). */
  behind?: (v: View) => ReactNode;
  /**
   * What is drawn for the page on screen outside it, and is swiped away with it (the Study
   * page's picture, fixed behind the page so the page scrolls over it).
   */
  follow?: (v: View) => HTMLElement | null;
  onSwipe: (v: View) => void;
}) {
  const order = items.map((i) => i.view);
  const at = order.indexOf(view);
  const left = at > 0 ? order[at - 1] : null;
  const right = at >= 0 && at < order.length - 1 ? order[at + 1] : null;

  // The pages built. The ones either side are built, and a page no longer beside this one
  // let go, in the same quiet moment once the page has settled: an idle moment, or two
  // seconds at the latest. Building a page, and taking one down, each end in a block of work
  // that cannot be sliced (a fifth of a second at a sixth of the speed); done the moment a
  // swipe ended, it was a hitch right after it. Until then a page that left the side waits
  // out of sight.
  const [built, setBuilt] = useState<View[]>([view]);
  useEffect(() => {
    const near = [view, left, right].filter((v): v is View => v !== null);
    const settle = () => startTransition(() => setBuilt(near));
    let idle = -1;
    const id = setTimeout(() => {
      if ('requestIdleCallback' in window) idle = requestIdleCallback(settle, { timeout: 2000 });
      else settle();
    }, 600);
    return () => {
      clearTimeout(id);
      if (idle !== -1) cancelIdleCallback(idle);
    };
  }, [view, left, right]);

  const slots = useRef(new Map<View, HTMLDivElement>());
  const busy = useRef(false);
  const track = useRef<HTMLDivElement>(null);
  const live = useRef({ view, left, right, onSwipe, follow });
  live.current = { view, left, right, onSwipe, follow };
  // What moves with the page on screen during this swipe (`follow`), if anything.
  const followed = useRef<HTMLElement | null>(null);
  const letGo = () => {
    const f = followed.current;
    if (f) {
      f.style.transform = '';
      f.style.willChange = '';
    }
    followed.current = null;
  };

  // Each built page's life on screen (`useLeave`), one per page as built, so it never
  // changes and nothing re-renders when a swipe ends.
  const lives = useRef(new Map<string, PageLife & { leave: Set<() => void> }>());
  const lifeOf = (key: string, v: View) => {
    let life = lives.current.get(key);
    if (!life) {
      const leave = new Set<() => void>();
      life = {
        leave,
        active: () => live.current.view === v,
        onLeave: (cb) => {
          leave.add(cb);
          return () => leave.delete(cb);
        },
      };
      lives.current.set(key, life);
    }
    return life;
  };

  // A page beside this one waits exactly where it will be on screen: from the header's foot
  // to the bar's top, as measured. They were written in (57px), the header was 50, and every
  // page landed seven pixels higher than it had waited: a small jump after each swipe. Each
  // is found by a mark of its own: by its words ("Pages"), a change of text would have lost it.
  useLayoutEffect(() => {
    const el = track.current;
    const header = document.querySelector<HTMLElement>('[data-app-header]');
    const bar = document.querySelector<HTMLElement>('[data-page-bar]');
    if (!el) return;
    const measure = () => {
      if (header) el.style.setProperty('--pager-top', `${header.offsetHeight}px`);
      if (bar) el.style.setProperty('--pager-bottom', `${bar.offsetHeight}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (header) ro.observe(header);
    if (bar) ro.observe(bar);
    return () => ro.disconnect();
  }, []);

  // The pages have changed places: the transforms the swipe left on them go, and the
  // classes put each where it now belongs; the page that was on screen is told it was left.
  // A page that was waiting beside this one showed its top; arriving by a press on the bar
  // it starts at its top too, before it is painted (by a swipe the window is there already).
  const was = useRef(view);
  useLayoutEffect(() => {
    for (const el of slots.current.values()) {
      el.style.transform = '';
      el.style.willChange = '';
    }
    letGo();
    busy.current = false;
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
    if (was.current !== view) {
      const left = lives.current.get(`${was.current}:${dayKey}`);
      left?.leave.forEach((cb) => cb());
      was.current = view;
    }
  }, [view, dayKey]);

  useEffect(() => {
    // The swipe is taken anywhere between the header and the bar at the foot (the whole of
    // `main`), not only on the page: a short page (Quit with one card) left most of the
    // screen empty below it, and a swipe begun there did nothing (the owner, October 2026).
    const track_ = track.current;
    if (!track_) return;
    const el = track_.closest('main') ?? track_;
    const touchWas = el.style.touchAction;
    el.style.touchAction = 'pan-y';
    let id = -1;
    let x0 = 0;
    let y0 = 0;
    let mode: 'idle' | 'h' | 'v' = 'idle';
    let dx = 0;
    let samples: { x: number; t: number }[] = [];
    let suppressClick = false;

    const width = () => window.innerWidth;
    const cur = () => slots.current.get(live.current.view);
    const side = (d: number) => {
      const v = d < 0 ? live.current.right : live.current.left;
      return v ? (slots.current.get(v) ?? null) : null;
    };
    const place = (d: number) => {
      const c = cur();
      if (c) c.style.transform = d ? `translate3d(${d}px,0,0)` : '';
      if (followed.current) followed.current.style.transform = d ? `translate3d(${d}px,0,0)` : '';
      const w = width();
      const { left: l, right: r } = live.current;
      const le = l ? slots.current.get(l) : null;
      const re = r ? slots.current.get(r) : null;
      if (le) le.style.transform = `translate3d(${-w + Math.max(0, d)}px,0,0)`;
      if (re) re.style.transform = `translate3d(${w + Math.min(0, d)}px,0,0)`;
    };

    const blocked = (target: EventTarget | null): boolean => {
      let n = target as HTMLElement | null;
      while (n && n !== el) {
        if (
          n.matches(
            'input, textarea, select, [contenteditable="true"], .touch-none, [data-no-swipe]',
          )
        )
          return true;
        // A strip that really scrolls sideways (the lift pills, a wide set table). A box that
        // scrolls up and down and overflows across by a few pixels is not one: the meal
        // lists did, and a swipe begun on one never left the Calories page.
        const s = getComputedStyle(n);
        if (
          (s.overflowX === 'auto' || s.overflowX === 'scroll') &&
          n.scrollWidth > n.clientWidth + 12
        )
          return true;
        n = n.parentElement;
      }
      return false;
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || busy.current || id !== -1) return;
      if (blocked(e.target)) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      mode = 'idle';
      dx = 0;
      samples = [{ x: e.clientX, t: e.timeStamp }];
    };

    const move = (e: PointerEvent) => {
      if (e.pointerId !== id || mode === 'v') return;
      const mx = e.clientX - x0;
      const my = e.clientY - y0;
      if (mode === 'idle') {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        if (Math.abs(mx) <= Math.abs(my) * 1.2) {
          mode = 'v';
          return;
        }
        mode = 'h';
        const c = cur();
        if (c) c.style.willChange = 'transform';
        followed.current = live.current.follow?.(live.current.view) ?? null;
        if (followed.current) followed.current.style.willChange = 'transform';
      }
      // No page that way: it gives a little and comes back.
      dx = side(mx) ? mx : mx * RESIST;
      place(dx);
      samples.push({ x: e.clientX, t: e.timeStamp });
      if (samples.length > 6) samples.shift();
    };

    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (mode !== 'h') return;
      mode = 'idle';
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 350);

      const first = samples[0];
      const last = samples[samples.length - 1];
      const speed = last && first && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
      const next = dx < 0 ? live.current.right : live.current.left;
      const go =
        next !== null &&
        (Math.abs(dx) > width() * COMMIT ||
          (Math.abs(speed) > FLING && Math.sign(speed) === Math.sign(dx)));
      const w = width();
      const to = go ? Math.sign(dx) * w : 0;
      busy.current = true;

      // The page and the one beside it run to their places together, on the compositor (a
      // Web Animation of the transform alone). Quicker the faster it was let go, and never
      // slower than a third of a second.
      const ms = Math.round(
        Math.min(320, Math.max(160, Math.abs(to - dx) / Math.max(Math.abs(speed), 1.4))),
      );
      const run = (node: HTMLElement | null | undefined, from: number, end: number) => {
        if (!node) return null;
        node.style.transform = `translate3d(${end}px,0,0)`;
        return node
          .animate(
            [
              { transform: `translate3d(${from}px,0,0)` },
              { transform: `translate3d(${end}px,0,0)` },
            ],
            { duration: ms, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
          )
          .finished.catch(() => undefined);
      };
      const c = cur();
      const s = side(dx);
      const base = dx < 0 ? w : -w;
      void Promise.all([
        run(c, dx, to),
        run(s, base + dx, base + to),
        run(followed.current, dx, to),
      ]).then(() => {
        if (go && next) {
          // Out of sight now: the window goes back to the top before the page pulled in
          // (showing its top) takes this one's place in the flow. The transforms go as the
          // pages change places (the layout effect above).
          window.scrollTo({ top: 0 });
          live.current.onSwipe(next);
        } else {
          // Back where they were: the classes hold them there again.
          for (const node of slots.current.values()) {
            node.style.transform = '';
            node.style.willChange = '';
          }
          letGo();
          busy.current = false;
        }
      });
    };

    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (mode === 'h') {
        up(e);
        return;
      }
      id = -1;
      mode = 'idle';
    };

    // A swipe that began on a button is not a press on it.
    const click = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
    };

    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      el.removeEventListener('click', click, true);
      el.style.touchAction = touchWas;
    };
  }, []);

  const shown = order.filter((v) => v === view || v === left || v === right || built.includes(v));
  return (
    // Up and down is the window's; across is the swipe's. Clipped across (`clip`, which is
    // not a scroller, so the window still scrolls the page): the page pulled aside reached
    // past the screen, the browser widened its layout to hold it (390 to 421 wide), and the
    // pages fixed beside it were laid out again at that width while the finger moved, text
    // breaking into new lines and cards growing, then all of it went back as the swipe
    // ended. The owner saw every page move after a swipe; this was it.
    <div ref={track} style={{ touchAction: 'pan-y', overflowX: 'clip' }}>
      {shown.map((v) => {
        const role: Role =
          v === view ? 'current' : v === left ? 'left' : v === right ? 'right' : 'far';
        const item = items.find((i) => i.view === v)!;
        return (
          <Slot
            key={`${v}:${dayKey}`}
            role={role}
            setRef={(node) => {
              if (node) slots.current.set(v, node);
              else slots.current.delete(v);
            }}
          >
            {role !== 'current' ? behind?.(v) : null}
            <div className="space-y-section h-full">
              {role === 'current' || built.includes(v) ? (
                <PageLifeContext.Provider value={lifeOf(`${v}:${dayKey}`, v)}>
                  <PresenceContext.Provider value={STILL}>{render(v)}</PresenceContext.Provider>
                </PageLifeContext.Provider>
              ) : (
                <Ahead icon={item.icon} label={item.label} />
              )}
            </div>
          </Slot>
        );
      })}
    </div>
  );
}

type Role = 'current' | 'left' | 'right' | 'far';

/**
 * One page's place. On screen it is in the flow, as a page always was; beside it, fixed
 * under the header and above the bar at the foot, out of sight to one side, on a layer of
 * its own, and out of reach (inert, hidden from a screen reader); further away (waiting to
 * be let go), not drawn at all. A page that arrives on screen without having been beside it
 * fades in; one swiped in is already there.
 *
 * In either place the page has the same padding inside its slot, and the slot is a layout
 * root (`layoutRoot`): what animates its layout inside a page (the habit wall, a list's
 * rows) measures against the slot, so the slot travelling across the screen, or turning
 * from fixed to the flow, is never taken for the page's own things moving.
 */
function Slot({
  role,
  setRef,
  children,
}: {
  role: Role;
  setRef: (node: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  const aside = role !== 'current';
  const place =
    role === 'left'
      ? '-translate-x-full [will-change:transform]'
      : role === 'right'
        ? 'translate-x-full [will-change:transform]'
        : 'invisible translate-x-[200%]';
  return (
    <motion.div
      ref={setRef}
      layoutRoot
      initial={aside ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={snappy}
      aria-hidden={aside || undefined}
      {...(aside ? { inert: '' } : {})}
      className={
        aside
          ? `fixed isolate inset-x-0 z-10 top-[var(--pager-top,calc(3.5rem+1px+env(safe-area-inset-top)))] bottom-[var(--pager-bottom,calc(59px+env(safe-area-inset-bottom)))] overflow-hidden bg-canvas px-4 pt-6 ${place}`
          : 'relative px-4 pt-6'
      }
    >
      {children}
    </motion.div>
  );
}

/** A page not built yet, as a swipe shows it: its name where it will be. */
function Ahead({ icon, label }: { icon: string; label: NavItem['label'] }) {
  const { t } = useI18n();
  return (
    <div className="h-full grid place-content-center justify-items-center gap-2 text-ink-3">
      <Icon name={icon} className="text-[28px]" />
      <span className="font-ui text-label uppercase">{t(label)}</span>
    </div>
  );
}
