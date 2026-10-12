import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Panel } from '../../components/ui/Panel';
import { SettingRow } from '../../components/ui/SettingRow';
import { Stepper } from '../../components/ui/Stepper';
import { TIMER_LIMITS, type TimerSettings } from '../../domain/pomodoro';
import { useI18n } from '../../i18n';
import { useTimerSettings } from '../../lib/timerPref';

/**
 * The timer's settings, opened from Timer settings under it. They were a row in Settings
 * until the owner had every page's settings put on its own page (October 2026): Settings
 * keeps only what is about the whole app.
 *
 * Each field writes straight through, as Settings does: a sheet with its own Save would be
 * a second, quieter notion of "saved".
 */
export function TimerPanel({ onClose }: { onClose: () => void }) {
  const tx = useI18n();
  const timer = useTimerSettings((s) => s.settings);
  const setTimer = useTimerSettings((s) => s.set);
  const edit = (patch: Partial<TimerSettings>) => setTimer({ ...timer, ...patch });

  return (
    <Panel
      title={tx.t('timer.settings')}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {tx.t('common.done')}
        </Button>
      }
    >
      <SettingRow
        title={tx.t('settings.phases')}
        body={tx.t('settings.timerBody', { n: timer.interval })}
      >
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">
          <Minutes
            label={tx.t('phase.focus')}
            value={timer.focus}
            limits={TIMER_LIMITS.focus}
            onChange={(focus) => edit({ focus })}
          />
          <Minutes
            label={tx.t('phase.short')}
            value={timer.short}
            limits={TIMER_LIMITS.short}
            onChange={(short) => edit({ short })}
          />
          <Minutes
            label={tx.t('phase.long')}
            value={timer.long}
            limits={TIMER_LIMITS.long}
            onChange={(long) => edit({ long })}
          />
          <div className="min-w-0">
            <p className="font-ui text-label uppercase text-ink-3 mb-2">
              {tx.t('settings.longAfter')}
            </p>
            <Stepper
              label={tx.t('settings.sessionsBefore')}
              value={timer.interval}
              step={1}
              min={TIMER_LIMITS.interval.min}
              max={TIMER_LIMITS.interval.max}
              onChange={(interval) => edit({ interval })}
              format={(n) => tx.tn('count.session', n)}
            />
          </div>
        </div>
      </SettingRow>

      <SettingRow title={tx.t('settings.autoBreaks')} body={tx.t('settings.autoBreaksHint')}>
        <div className="max-w-[240px]">
          <Segmented
            label={tx.t('settings.autoBreaks')}
            value={timer.autoStartBreaks ? 'on' : 'off'}
            onChange={(v) => edit({ autoStartBreaks: v === 'on' })}
            options={[
              { value: 'on', label: tx.t('common.on') },
              { value: 'off', label: tx.t('common.off') },
            ]}
          />
        </div>
      </SettingRow>
    </Panel>
  );
}

/** A phase length. Shown as a duration, typed as minutes — same rule as a time habit. */
function Minutes({
  label,
  value,
  limits,
  onChange,
}: {
  label: string;
  value: number;
  limits: { min: number; max: number };
  onChange: (next: number) => void;
}) {
  const tx = useI18n();
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-ink-3 mb-2">{label}</p>
      <Stepper
        label={tx.t('settings.length', { label })}
        value={value}
        step={value >= 60 ? 15 : 5}
        min={limits.min}
        max={limits.max}
        onChange={onChange}
        format={tx.duration}
        editUnit={tx.t('common.min')}
      />
    </div>
  );
}
