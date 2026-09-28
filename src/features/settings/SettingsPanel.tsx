import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Select } from '../../components/ui/Select';
import { Stepper } from '../../components/ui/Stepper';
import { formatDuration } from '../../domain/duration';
import { TIMER_LIMITS, type TimerSettings } from '../../domain/pomodoro';
import { BURN_LIMITS, EAT_LIMITS, useDailyPref } from '../../lib/dailyPref';
import { NAME_MAX, useProfile } from '../../lib/profilePref';
import { useThemeMode } from '../../lib/themePref';
import { useTimerSettings } from '../../lib/timerPref';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';


/**
 * Settings is a panel, not a page: it is opened rarely. Rows, hairlines, no cards — and
 * the only coloured thing on it is the action that cannot be undone.
 *
 * animations are always on, and backup and sample data are gone — each was a choice
 * nobody here makes.
 */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const data = useAppStore((s) => s.data);
  const wipe = useAppStore((s) => s.wipe);
  const timer = useTimerSettings((s) => s.settings);
  const setTimer = useTimerSettings((s) => s.set);
  const daily = useDailyPref((s) => s.pref);
  const setProfile = useProfile((s) => s.set);
  const themeMode = useThemeMode((s) => s.mode);
  const setThemeMode = useThemeMode((s) => s.set);
  const [nameDraft, setNameDraft] = useState(() => useProfile.getState().profile.name);
  const setDaily = useDailyPref((s) => s.set);
  const [confirming, setConfirming] = useState(false);
  const hasData =
    data.habits.length > 0 ||
    Object.keys(data.logs).length > 0 ||
    Object.keys(data.days).length > 0 ||
    data.workouts.length > 0;

  // Each field writes straight through — a panel with its own Save button would be a
  // second, quieter notion of "saved" sitting next to the habit sheet's.
  const edit = (patch: Partial<TimerSettings>) => setTimer({ ...timer, ...patch });

  return (
    <Panel title="Settings" onClose={onClose}>
      <div className="space-y-0">
        <Row title="You" body="Your name greets you on Today. It stays on this computer.">
          <TextInput
            value={nameDraft}
            maxLength={NAME_MAX}
            placeholder="Your name"
            aria-label="Your name"
            onChange={(e) => {
              // The field keeps what is typed, spaces and all; the stored name is tidied.
              setNameDraft(e.target.value);
              setProfile({ name: e.target.value, welcomed: true });
            }}
            className="max-w-[320px]"
          />
        </Row>

        <Row
          title="Appearance"
          body="Light, dark, or the same as the system. The Gym page stays dark either way."
        >
          <div className="max-w-[360px]">
            <Segmented
              label="Appearance"
              value={themeMode}
              onChange={setThemeMode}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>
        </Row>

        <Row
        >
          <div>
            <p className="font-ui text-label uppercase text-ink-3 mb-2">Location</p>
            <Select
              label="Location"
              icon="location_on"
            />
          </div>
        </Row>

        <Row
          title="Calories"
          body="Two daily goals, each with its own bar on the calorie card: what to eat and what to burn."
        >
          <div className="grid grid-cols-2 gap-x-4">
            <div className="min-w-0">
              <p className="font-ui text-label uppercase text-ink-3 mb-2">Eat</p>
              <Stepper
                label="Calories to eat each day"
                value={daily.eatTarget}
                step={50}
                min={EAT_LIMITS.min}
                max={EAT_LIMITS.max}
                unit="kcal"
                onChange={(eatTarget) => setDaily({ eatTarget })}
              />
            </div>
            <div className="min-w-0">
              <p className="font-ui text-label uppercase text-ink-3 mb-2">Burn</p>
              <Stepper
                label="Calories to burn each day"
                value={daily.burnTarget}
                step={50}
                min={BURN_LIMITS.min}
                max={BURN_LIMITS.max}
                unit="kcal"
                onChange={(burnTarget) => setDaily({ burnTarget })}
              />
            </div>
          </div>
        </Row>

        <Row
          title="Focus timer"
          body={`Phase lengths for the timer on the Study page. A long break follows every ${timer.interval} focus sessions.`}
        >
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              <Minutes
                label="Focus"
                value={timer.focus}
                limits={TIMER_LIMITS.focus}
                onChange={(focus) => edit({ focus })}
              />
              <Minutes
                label="Short break"
                value={timer.short}
                limits={TIMER_LIMITS.short}
                onChange={(short) => edit({ short })}
              />
              <Minutes
                label="Long break"
                value={timer.long}
                limits={TIMER_LIMITS.long}
                onChange={(long) => edit({ long })}
              />
              <div className="min-w-0">
                <p className="font-ui text-label uppercase text-ink-3 mb-2">Long break after</p>
                <Stepper
                  label="Sessions before a long break"
                  value={timer.interval}
                  step={1}
                  min={TIMER_LIMITS.interval.min}
                  max={TIMER_LIMITS.interval.max}
                  onChange={(interval) => edit({ interval })}
                  format={(n) => `${n} sessions`}
                />
              </div>
            </div>

            <div className="min-w-0">
              <p className="font-ui text-label uppercase text-ink-3 mb-2">Auto-start breaks</p>
              <Segmented
                label="Auto-start breaks"
                value={timer.autoStartBreaks ? 'on' : 'off'}
                onChange={(v) => edit({ autoStartBreaks: v === 'on' })}
                options={[
                  { value: 'on', label: 'On' },
                  { value: 'off', label: 'Off' },
                ]}
              />
              <p className="mt-2 text-meta text-ink-4">
                Breaks begin by themselves. Going back to focus always waits for you.
              </p>
            </div>
          </div>
        </Row>

        <Row
          title="Delete everything"
          body={
            hasData
              : 'Nothing to delete yet.'
          }
          danger
        >
          {confirming ? (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  wipe();
                  setConfirming(false);
                  onClose();
                  toast('Clean slate.', 'neutral', 'restart_alt');
                }}
              >
                Yes, delete
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              icon="delete"
              disabled={!hasData}
              className="text-danger"
              onClick={() => setConfirming(true)}
            >
              Delete
            </Button>
          )}
        </Row>
      </div>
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
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-ink-3 mb-2">{label}</p>
      <Stepper
        label={`${label} length`}
        value={value}
        step={value >= 60 ? 15 : 5}
        min={limits.min}
        max={limits.max}
        onChange={onChange}
        format={formatDuration}
        editUnit="min"
      />
    </div>
  );
}

function Row({
  title,
  body,
  danger = false,
  children,
}: {
  title: string;
  body: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="py-6 border-b border-hairline last:border-0">
      <h3
        className={`font-sans text-title-sm flex items-center gap-2 ${
          danger ? 'text-danger-ink' : 'text-ink'
        }`}
      >
        {danger ? <Icon name="warning" className="text-[16px] text-danger" /> : null}
        {title}
      </h3>
      <p className="text-body-sm text-ink-3 mt-1.5">{body}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}
