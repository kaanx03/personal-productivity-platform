import { motion, type Variants } from 'motion/react';
import { welcomePhoto } from '../../assets/backgrounds';
import { isCloud } from '../../cloud/config';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import type { MessageKey } from '../../i18n/en';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';

/**
 * What Aura is, in three lines: the promise the rest of the app keeps. Kept in an account,
 * the promise is a different one (no "never leaves this computer", no "works offline", and
 * no copies to a file, which only the desktop's own record has).
 */
const POINTS: { icon: string; title: MessageKey; body: MessageKey }[] = isCloud()
  ? [
      { icon: 'lock', title: 'intro.e2eTitle', body: 'intro.e2eBody' },
      { icon: 'devices', title: 'intro.syncTitle', body: 'intro.syncBody' },
      { icon: 'delete', title: 'intro.cloudKeepTitle', body: 'intro.cloudKeepBody' },
    ]
  : [
      { icon: 'lock', title: 'intro.privateTitle', body: 'intro.privateBody' },
      { icon: 'wifi_off', title: 'intro.offlineTitle', body: 'intro.offlineBody' },
      { icon: 'inventory_2', title: 'intro.keepTitle', body: 'intro.keepBody' },
    ];

/** The words arrive one after another, each rising a little; the photograph only fades. */
const column: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07, delayChildren: 0.12 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: smooth },
};

/**
 * The first thing a new install shows, before the setup's first question (the owner's
 * request, October 2026): what Aura is for and what it promises. Everything stays on this
 * computer, it works offline, and the record is the person's own to keep. A photograph
 * takes half the window and the words the other half, on paper, so nothing is ever set
 * over the picture and every line keeps the tested contrast.
 *
 * The photograph is `images/welcome.jpg` once there is one (`pnpm images`); until then it
 * borrows the daytime hero. It only fades in: it is a large clipped surface, and scaling
 * one costs a re-raster every frame (CLAUDE.md, rule 13).
 */
export function Intro({ onStart }: { onStart: () => void }) {
  const tx = useI18n();
  const photo = welcomePhoto();

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <motion.div
        className="relative h-[34vh] md:h-auto overflow-hidden bg-surface-sunken"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={smooth}
      >
        {photo ? (
          <img
            src={photo.src}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: photo.position }}
          />
        ) : null}
      </motion.div>

      <motion.div
        className="flex flex-col px-6 md:px-12 lg:px-16 py-8 md:py-10"
        variants={column}
        initial="hidden"
        animate="shown"
      >
        <motion.span variants={rise} className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-ink" />
          <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </motion.span>

        <div className="flex-1 flex flex-col justify-center max-w-[460px] py-10">
          <motion.h1 variants={rise} className="font-display text-display text-ink">
            {tx.t('intro.title')}
          </motion.h1>
          <motion.p variants={rise} className="mt-4 text-body text-ink-3 max-w-[44ch]">
            {tx.t(isCloud() ? 'intro.cloudBody' : 'intro.body')}
          </motion.p>

          <ul className="mt-10 space-y-6">
            {POINTS.map((p) => (
              <motion.li key={p.icon} variants={rise} className="flex gap-4">
                <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-surface-sunken text-ink">
                  <Icon name={p.icon} className="text-[20px]" />
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block font-sans text-title-sm text-ink">{tx.t(p.title)}</span>
                  <span className="block mt-1 text-body-sm text-ink-3">{tx.t(p.body)}</span>
                </span>
              </motion.li>
            ))}
          </ul>

          <motion.div variants={rise} className="mt-12 flex items-center gap-4">
            <Button variant="primary" size="lg" className="min-w-[160px]" onClick={onStart}>
              {tx.t('intro.start')}
            </Button>
            <span className="text-meta text-ink-4">{tx.t('intro.time')}</span>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
