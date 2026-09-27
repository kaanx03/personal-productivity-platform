import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Stepper } from '../../components/ui/Stepper';
import { shortDate } from '../../domain/dates';
import { formatDuration } from '../../domain/duration';
import { TIMER_LIMITS, type TimerSettings } from '../../domain/pomodoro';
import { KCAL_LIMITS, resolveLocation, useDailyPref } from '../../lib/dailyPref';
import { useMotionPref, type MotionPref } from '../../lib/motionPref';
import { useTimerSettings } from '../../lib/timerPref';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

const systemReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Settings is a panel, not a screen: it is opened rarely and would otherwise be a tab
 * competing with the one screen that gets used daily. Rows, hairlines, no cards — and
 * the only coloured thing on it is the action that cannot be undone.
 */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const lastBackup = useAppStore((s) => s.data.lastBackup);
  const habits = useAppStore((s) => s.data.habits);
  const loadSample = useAppStore((s) => s.loadSample);
  const wipe = useAppStore((s) => s.wipe);
  const motionPref = useMotionPref((s) => s.pref);
  const setMotionPref = useMotionPref((s) => s.set);
  const timer = useTimerSettings((s) => s.settings);
  const setTimer = useTimerSettings((s) => s.set);
  const daily = useDailyPref((s) => s.pref);
  const setDaily = useDailyPref((s) => s.set);
  const here = resolveLocation(daily);
  const [confirming, setConfirming] = useState(false);

  // Each field writes straight through — a panel with its own Save button would be a
  // second, quieter notion of "saved" sitting next to the habit sheet's.
  const edit = (patch: Partial<TimerSettings>) => setTimer({ ...timer, ...patch });

  return (
    <Panel title="Settings" onClose={onClose}>
      <div className="space-y-0">
        <Row
          body="Times are computed on this machine from your location, so they work offline. They can sit a minute either side of a printed timetable — authorities round, and some add a margin of their own."
        >
          <div className="space-y-5">
            <div>
              <p className="font-ui text-label uppercase text-ink-3 mb-2">Location</p>
              <div className="flex flex-wrap gap-1.5">
                {/* Auto is first and is the default: it follows this computer's time zone,
                    which is the only thing that stays right when you travel. */}
                <button
                  type="button"
                  className={`pressable h-8 px-3 rounded font-ui text-button-sm transition-colors duration-150 ease-out ${
                      ? 'bg-action text-white'
                      : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                  }`}
                >
                  Auto · {here.label}
                </button>
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={selected}
                      className={`pressable h-8 px-3 rounded font-ui text-button-sm transition-colors duration-150 ease-out ${
                        selected
                          ? 'bg-action text-white'
                          : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              {/* Somewhere else entirely: nudge the coordinates directly. */}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Stepper
                  label="Latitude"
                  value={here.lat}
                  step={0.05}
                  min={-90}
                  max={90}
                  format={(v) => `${Math.abs(v).toFixed(2)}° ${v < 0 ? 'S' : 'N'}`}
                />
                <Stepper
                  label="Longitude"
                  value={here.lng}
                  step={0.05}
                  min={-180}
                  max={180}
                  format={(v) => `${Math.abs(v).toFixed(2)}° ${v < 0 ? 'W' : 'E'}`}
                />
              </div>
            </div>

            <div>
              <p className="font-ui text-label uppercase text-ink-3 mb-2">Calculation</p>
              <div className="flex flex-wrap gap-1.5">
                {METHODS.map((m) => {
                  const selected = daily.method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDaily({ method: m.id })}
                      className={`pressable h-8 px-3 rounded font-ui text-button-sm transition-colors duration-150 ease-out ${
                        selected
                          ? 'bg-action text-white'
                          : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Segmented
                options={[
                  { value: 'standard', label: 'Standard' },
                ]}
              />
            </div>
          </div>
        </Row>

        <Row
          title="Calories"
          body="The daily target the Calories card counts against. It is a line to see, not a limit the app enforces."
        >
          <div className="max-w-[220px]">
            <Stepper
              label="Daily calorie target"
              value={daily.kcalTarget}
              step={50}
              min={KCAL_LIMITS.min}
              max={KCAL_LIMITS.max}
              unit="kcal"
              onChange={(kcalTarget) => setDaily({ kcalTarget })}
            />
          </div>
        </Row>

        <Row
          title="Focus timer"
          body={`Phase lengths for the timer on the main screen. A long break follows every ${timer.interval} focus sessions.`}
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
          title="Animations"
          body={
            systemReduced()
              ? 'Windows currently has animation effects switched off system-wide. Aura overrides that by default — set this to Match system if you would rather it followed.'
              : 'Cards, panels and numbers move on springs. Turn it down if you prefer everything instant.'
          }
        >
          <Segmented
            label="Animations"
            value={motionPref}
            onChange={(v: MotionPref) => {
              setMotionPref(v);
              toast.done(
                v === 'full'
                  ? 'Animations on.'
                  : v === 'reduced'
                    ? 'Animations off.'
                    : 'Following system.',
              );
            }}
            options={[
              { value: 'full', label: 'On' },
              { value: 'system', label: 'Match system' },
              { value: 'reduced', label: 'Off' },
            ]}
          />
        </Row>

        <Row
          title="Backup"
          body={
            lastBackup
              ? `Last exported ${shortDate(lastBackup)}. Plain JSON you keep yourself.`
              : 'Export every habit and log to a JSON file. Arrives once data lives in SQLite.'
          }
        >
          <div className="flex gap-2">
            <Button size="sm" icon="download" disabled title="Arrives in phase 4">
              Export
            </Button>
            <Button size="sm" variant="ghost" icon="upload" disabled title="Arrives in phase 4">
              Import
            </Button>
          </div>
        </Row>

        <Row
          title="Sample data"
          body="Replace everything with the demo set — eight habits and ninety days of history."
        >
          <Button
            size="sm"
            onClick={() => {
              loadSample();
              toast.done('Sample data loaded.');
            }}
          >
            Load sample
          </Button>
        </Row>

        <Row
          title="Delete everything"
          body={
            habits.length
              ? `Removes all ${habits.length} habits and every day you have logged. This cannot be undone.`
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
              disabled={!habits.length}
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
