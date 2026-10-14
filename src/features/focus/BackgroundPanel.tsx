import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { STUDY_BACKGROUNDS, studyBackground, studyBackgroundThumb } from '../../assets/backgrounds';
import { isCloud } from '../../cloud/config';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { OWN_MAX, useOwnBackgrounds } from '../../lib/ownBackgrounds';
import { useStudyBackground } from '../../lib/studyBgPref';
import { toast } from '../../lib/toast';
import { useStudyPicture } from './useStudyPicture';

/**
 * Over a background the Study page keeps the picture bright and darkens it only enough for
 * white words on it: most at the top, where the headline sits. The cards below it are paper
 * as ever; the timer's card is a darker pane of the same picture (`FocusTimer`).
 */
const SCRIM =
  'linear-gradient(180deg, rgba(10,10,9,0.6) 0%, rgba(10,10,9,0.42) 34%, rgba(10,10,9,0.36) 100%)';

/**
 * The picture behind the Study page, from under the header to the foot of the window. It is
 * fixed, so the page scrolls over it. `App` draws it ahead of `<main>` in its own box (only
 * faded, never moved: a fixed box inside a transformed one is placed against that box, and
 * the page itself arrives on a transform), and `<main>` is positioned, so the page paints
 * over it. A negative z-index on `<body>` was tried first: `html` and `body` both carry the
 * canvas colour, and body's covered it. Leaving the page, or choosing another picture,
 * fades it.
 *
 * Its height is the large viewport's (`lvh`), not the window's: on a phone the browser's
 * address bar hides and comes back as the page scrolls, a box pinned to the foot of the
 * window grew and shrank with it, and the picture, re-cropped each time, slid up and down
 * under the page (the owner, October 2026). Sized to the largest the window gets, it never
 * changes; the strip below the screen it may cover while the bar is out is not seen.
 */
export function StudyBackdrop({ on, instant = false }: { on: boolean; instant?: boolean }) {
  const picture = useStudyPicture();
  // On a phone the page does not fade in and out: it is swiped in and away (`Pager`). The
  // picture is there whenever a picture is chosen, shown and hidden at once as the page
  // arrives and leaves, and moved with the page during a swipe (`data-study-backdrop`,
  // found by `App`'s `follow`). It used to fade out behind the next page, whose paper is
  // clear, so the picture flickered as the page left; and it faded in over nothing as the
  // page arrived (the owner, October 2026). Kept on screen, it is also never decoded again.
  if (instant) {
    return (
      <div
        data-study-backdrop=""
        className="fixed inset-x-0 top-0 h-lvh pointer-events-none"
        style={{ opacity: on ? 1 : 0 }}
        aria-hidden="true"
      >
        <AnimatePresence initial={false}>
          {picture ? (
            <motion.div
              key={picture}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={smooth}
            >
              <img src={picture} alt="" className="w-full h-full object-cover" />
              <div className="absolute inset-0" style={{ background: SCRIM }} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    );
  }
  return (
    <AnimatePresence initial={false}>
      {on && picture ? (
        <motion.div
          key={picture}
          className="fixed inset-x-0 top-0 h-lvh pointer-events-none"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smooth}
        >
          <img src={picture} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: SCRIM }} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * The same picture and scrim under the Study page while it waits beside the page on screen
 * for a swipe (`Pager`): its words are light for the picture and would be lost on paper. It
 * is laid out as the backdrop is, the window's width and the large viewport's height from
 * the window's top (the page's box starts under the header, `--pager-top`, and clips the
 * rest), so the picture is cut the same: filling only the page's box, it was cut taller and
 * narrower, and jumped to the backdrop's cut as the swipe ended (the owner, October 2026).
 * Nothing when no picture is chosen.
 */
export function StudyPictureLayer() {
  const picture = useStudyPicture();
  if (!picture) return null;
  return (
    <div
      className="absolute inset-x-0 h-lvh -z-10 pointer-events-none"
      style={{ top: 'calc(-1 * var(--pager-top, 0px))' }}
      aria-hidden="true"
    >
      <img src={picture} alt="" className="w-full h-full object-cover" />
      <div className="absolute inset-0" style={{ background: SCRIM }} />
    </div>
  );
}

/**
 * None, one of the pictures in `assets/backgrounds/study`, or one of the person's own (the
 * owner's request, October 2026), at the page's own proportion (4:3 is about how a window
 * crops it). A press changes it at once. Add your own opens the system's file dialog (a
 * plain hidden input, as Open a copy from a file does); the picture is drawn small, kept on
 * this machine (`lib/ownBackgrounds.ts`) and chosen. One's own can be removed, asking once.
 */
function BackgroundChoices() {
  const tx = useI18n();
  const name = useStudyBackground((s) => s.name);
  const set = useStudyBackground((s) => s.set);
  const own = useOwnBackgrounds((s) => s.items);
  const load = useOwnBackgrounds((s) => s.load);
  const add = useOwnBackgrounds((s) => s.add);
  const remove = useOwnBackgrounds((s) => s.remove);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const current = studyBackground(name) || own.some((o) => o.name === name) ? name : null;

  useEffect(() => {
    void load();
  }, [load]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const added = await add(file);
    setBusy(false);
    if (added) {
      set(added);
      toast.done(tx.t('study.bgAdded'));
    } else toast.fail(tx.t('study.bgFailed'));
  }

  return (
    <>
      <div
        role="radiogroup"
        aria-label={tx.t('study.backgroundTitle')}
        className="grid grid-cols-2 gap-3"
      >
        <Tile on={current === null} label={tx.t('study.bgNone')} onClick={() => set(null)} />
        {STUDY_BACKGROUNDS.map((n, i) => (
          <Tile
            key={n}
            on={current === n}
            photo={studyBackgroundThumb(n)}
            label={tx.t('study.bgPicture', { n: i + 1 })}
            onClick={() => set(n)}
          />
        ))}
        {own.map((o, i) => (
          <div key={o.name} className="relative">
            <Tile
              on={current === o.name}
              photo={o.thumb}
              label={tx.t('study.bgOwn', { n: i + 1 })}
              onClick={() => set(o.name)}
            />
            <ConfirmButton
              size="sm"
              icon="delete"
              onPhoto
              label={tx.t('study.bgRemove', { n: i + 1 })}
              confirm={tx.t('common.remove')}
              className="absolute top-1.5 left-1.5"
              onConfirm={() => {
                if (name === o.name) set(null);
                void remove(o.name);
              }}
            />
          </div>
        ))}
        {own.length < OWN_MAX ? (
          <button
            type="button"
            onClick={() => picker.current?.click()}
            disabled={busy}
            className="pressable aspect-[4/3] rounded-md flex flex-col items-center justify-center gap-1.5 border border-dashed border-hairline-strong font-ui text-button-sm text-ink-3 hover:text-ink hover:bg-action-soft"
          >
            <Icon name={busy ? 'hourglass_top' : 'add_photo_alternate'} className="text-[22px]" />
            {busy ? tx.t('study.bgAdding') : tx.t('study.bgAdd')}
          </button>
        ) : null}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <p className="mt-4 text-meta text-ink-4">
        {tx.t(isCloud() ? 'study.bgOwnNoteCloud' : 'study.bgOwnNote')}
      </p>
    </>
  );
}

/**
 * The choices in a sheet, opened from Background under the timer, and only there: a
 * picture for the Study page is chosen on the Study page (the owner had it taken out of
 * Settings). The page stays in view beside the sheet, so the choice is seen as it is made.
 */
export function BackgroundPanel({ onClose }: { onClose: () => void }) {
  const tx = useI18n();
  return (
    <Panel
      title={tx.t('study.backgroundTitle')}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {tx.t('common.done')}
        </Button>
      }
    >
      <BackgroundChoices />
    </Panel>
  );
}

/** One choice. A picture carries its name for a screen reader only; None says it in words. */
function Tile({
  on,
  photo,
  label,
  onClick,
}: {
  on: boolean;
  photo?: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={photo ? label : undefined}
      onClick={onClick}
      className={`relative block aspect-[4/3] rounded-md overflow-hidden transition-[box-shadow] duration-1 ease-out ${
        on
          ? 'shadow-[0_0_0_2px_rgb(var(--c-surface)),0_0_0_3.5px_rgb(var(--c-ink))]'
          : 'shadow-[inset_0_0_0_1px_rgb(var(--c-ink)/0.14)]'
      }`}
    >
      {photo ? (
        <img src={photo} alt="" width={360} height={270} className="w-full h-full object-cover" />
      ) : (
        <span className="grid place-content-center justify-items-center gap-1.5 w-full h-full bg-surface-sunken text-ink-3">
          <Icon name="hide_image" className="text-[22px]" />
          <span className="font-ui text-button-sm text-ink">{label}</span>
        </span>
      )}
      {on ? (
        <span className="absolute top-2 right-2 grid place-items-center w-5 h-5 rounded-full bg-action text-on-action">
          <Icon name="check" className="text-[14px]" />
        </span>
      ) : null}
    </button>
  );
}
