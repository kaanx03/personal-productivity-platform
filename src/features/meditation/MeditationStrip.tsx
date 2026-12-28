import { memo } from 'react';
import { stripImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button, IconButton } from '../../components/ui/Button';
import { dkey, timeOfDay, today as todayFn } from '../../domain/dates';
import { meditationDays, meditationOn } from '../../domain/meditation';
import { useI18n } from '../../i18n';
import { useMinute } from '../../lib/useMinute';
import { useAppStore } from '../../store/useAppStore';
import { useMeditationMinutes } from '../habits/useHabitLogs';
import { useMeditation } from './session';

/**
 * Meditation, across the top of the day: what was sat today, the last seven days as a line
 * of dashes, and Begin. The length is the one last chosen on the Meditation page.
 *
 * The photograph behind it follows the clock, dawn to night. A summary, not a scoreboard:
 * no streak, and a day with none is drawn like any other.
 */
function MeditationStripInner({ onOpen }: { onOpen: () => void }) {
  const minutes = useMeditationMinutes();
  const length = useAppStore((s) => s.data.prefs.meditationMinutes);
  const begin = useMeditation((s) => s.begin);
  const tx = useI18n();
  const now = useMinute();
  const t = todayFn();
  const today = meditationOn(minutes, dkey(t));
  const days = meditationDays(minutes, t, 7);
  const backdrop = stripImage(timeOfDay(new Date(now)));

  return (
    <section
      className="on-dark relative isolate overflow-hidden rounded-md shadow-card px-4 md:px-7 py-4 md:py-6"
      aria-labelledby="meditation-strip"
    >
      {backdrop ? (
        <img
          key={backdrop}
          src={backdrop}
          alt=""
          aria-hidden="true"
          className="fade-in absolute inset-0 -z-10 w-full h-full object-cover"
        />
      ) : null}
      {/* Rounded itself, not only clipped: after a habit was archived, Chromium drew it square. */}
      <div
        className="absolute inset-0 -z-10 rounded-[inherit]"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(90deg, rgba(12,13,16,0.76) 0%, rgba(12,13,16,0.62) 45%, rgba(12,13,16,0.56) 100%)',
        }}
      />

      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1">
          <h2 id="meditation-strip" className="font-ui text-label uppercase text-white/80">
            {tx.t('nav.meditation')}
          </h2>
          <p className="mt-1 font-sans text-title-md text-white truncate">
            {today > 0 ? (
              <>
                <AnimatedNumber value={today} step={1} format={tx.duration} />{' '}
                {tx.t('meditation.todayWord')}
              </>
            ) : (
              tx.t('meditation.nothingToday')
            )}
          </p>
        </div>

        {/* The last seven days, oldest first; today is the brighter one at the end. */}
        <div
          role="img"
          aria-label={tx.t('meditation.weekAria', {
            n: days.filter((d) => d.minutes > 0).length,
            days: days.length,
          })}
          className="order-last md:order-none w-full md:w-[220px] flex gap-1.5"
        >
          {days.map((d) => (
            <span
              key={d.key}
              className="flex-1 min-w-0 py-1.5 -my-1.5"
              title={`${d.current ? tx.t('common.today') : tx.longDate(d.date)} · ${
                d.minutes > 0 ? tx.duration(d.minutes) : tx.t('meditation.none')
              }`}
            >
              <span
                className={`block h-1 rounded-full transition-colors duration-2 ease-out ${
                  d.minutes > 0 ? (d.current ? 'bg-white' : 'bg-white/70') : 'bg-white/20'
                }`}
              />
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="onPhotoSolid" icon="play_arrow" onClick={() => begin(length)}>
            {tx.t('meditation.beginFor', { time: tx.duration(length) })}
          </Button>
          <IconButton
            variant="onPhoto"
            icon="arrow_forward"
            label={tx.t('meditation.open')}
            onClick={onOpen}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. It reads the
 * store itself, so its own figures still move.
 */
export const MeditationStrip = memo(MeditationStripInner);
