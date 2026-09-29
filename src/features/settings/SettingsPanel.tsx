import { useEffect, useState } from 'react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Select } from '../../components/ui/Select';
import { Stepper } from '../../components/ui/Stepper';
import { TIMER_LIMITS, type TimerSettings } from '../../domain/pomodoro';
import { today as todayFn } from '../../domain/dates';
import { ageFrom } from '../../domain/plan';
import { BURN_LIMITS, EAT_LIMITS, NAME_MAX } from '../../domain/profile';
import type { Profile, Section } from '../../domain/types';
import { useI18n, type I18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { useThemeMode } from '../../lib/themePref';
import { useTimerSettings } from '../../lib/timerPref';
import { dataDir, listCopies, openFolder, type CopyInfo } from '../../lib/platform';
import { toast } from '../../lib/toast';
import { exportRecord, restoreRecord } from '../../db/client';
import { clearSample, hasStash, loadSampleData, restoreData, startOver } from '../../store/sample';
import { useAppStore } from '../../store/useAppStore';

/** The sections Settings can turn off, in header order. */
const SECTION_CHOICES: { section: Section; label: MessageKey }[] = [
  { section: 'study', label: 'nav.study' },
  { section: 'gym', label: 'nav.gym' },
  { section: 'mood', label: 'nav.mood' },
  { section: 'cycle', label: 'nav.cycle' },
  { section: 'quit', label: 'nav.quit' },
];

const clockOf = (ms: number): string => new Date(ms).toTimeString().slice(0, 5);

/** The details the plan is built from, in one line — or a word on what they are for. */
function detailsLine(p: Profile, tx: I18n): string {
  const parts = [
    p.sex ? tx.t(`setup.${p.sex}`) : null,
    p.birthYear !== null ? tx.t('setup.ageShort', { n: ageFrom(p.birthYear, todayFn()) }) : null,
    p.heightCm !== null ? `${tx.num(p.heightCm)}\u00a0cm` : null,
    p.activity ? tx.t(`activity.${p.activity}`) : null,
    p.goal
      ? p.targetKg !== null && p.goal !== 'maintain'
        ? `${tx.t(`goal.${p.goal}`)} (${tx.num(p.targetKg)}\u00a0kg)`
        : tx.t(`goal.${p.goal}`)
      : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : tx.t('setup.summaryNone');
}

/** What a copy is, in words: where it came from and when. */
function copyLabel(c: CopyInfo, tx: I18n): string {
  const kind =
    c.folder === 'exports'
      ? tx.t('settings.copyExported')
      : c.name === 'aura-before-restore.db'
        ? tx.t('settings.copyBefore')
        : tx.t('settings.copyDaily');
  return `${kind} · ${tx.shortDate(c.modified)}, ${clockOf(c.modified)}`;
}

/**
 * Settings is a panel, not a page: it is opened rarely. Rows, hairlines, no cards — and
 * the only coloured thing on it is the action that cannot be undone.
 *
 * animations are always on, and backup and sample data are gone — each was a choice
 * nobody here makes.
 */
export function SettingsPanel({
  onClose,
  onChangeDetails,
}: {
  onClose: () => void;
  /** Closes the sheet and opens the setup's questions again, from the body on. */
  onChangeDetails: () => void;
}) {
  const data = useAppStore((s) => s.data);
  const setArchived = useAppStore((s) => s.setArchived);
  const removeHabit = useAppStore((s) => s.removeHabit);
  const setProfile = useAppStore((s) => s.setProfile);
  const setSections = useAppStore((s) => s.setSections);
  const setGoals = useAppStore((s) => s.setGoals);
  const archived = habits.filter((h) => h.archived);
  // Read on each render: loading the sample sets a stash, restoring removes it.
  const stashed = hasStash();
  // Where the database file is — only in the desktop app; a browser has no such folder.
  const [dir, setDir] = useState<string | null>(null);
  useEffect(() => {
    void dataDir().then(setDir);
  }, []);
  const timer = useTimerSettings((s) => s.settings);
  const setTimer = useTimerSettings((s) => s.set);
  const themeMode = useThemeMode((s) => s.mode);
  const setThemeMode = useThemeMode((s) => s.set);
  // The fields keep what is typed, spaces and all; the stored name is tidied.
  const [firstDraft, setFirstDraft] = useState(() => data.profile.firstName);
  const [lastDraft, setLastDraft] = useState(() => data.profile.lastName);
  // The copies to restore from, once asked for; null while the list is closed.
  const [copies, setCopies] = useState<CopyInfo[] | null>(null);
  const tx = useI18n();

  // Each field writes straight through — a panel with its own Save button would be a
  // second, quieter notion of "saved" sitting next to the habit sheet's.
  const edit = (patch: Partial<TimerSettings>) => setTimer({ ...timer, ...patch });

  const toggleSection = (section: Section) => setSections({ [section]: !sections[section] });

  return (
    <Panel title={tx.t('settings.title')} onClose={onClose}>
      <div className="space-y-0">
        <Row title={tx.t('settings.you')} body={tx.t('settings.youBody')}>
          <div className="grid grid-cols-2 gap-3 max-w-[440px]">
            <TextInput
              value={firstDraft}
              maxLength={NAME_MAX}
              placeholder={tx.t('settings.firstName')}
              aria-label={tx.t('settings.firstName')}
              onChange={(e) => {
                setFirstDraft(e.target.value);
                setProfile({ firstName: e.target.value });
              }}
            />
            <TextInput
              value={lastDraft}
              maxLength={NAME_MAX}
              placeholder={tx.t('settings.lastName')}
              aria-label={tx.t('settings.lastName')}
              onChange={(e) => {
                setLastDraft(e.target.value);
                setProfile({ lastName: e.target.value });
              }}
            />
          </div>
          <div className="mt-5">
            <p className="font-ui text-label uppercase text-ink-3">{tx.t('setup.summary')}</p>
            <p className="mt-1.5 text-body-sm text-ink-2">{detailsLine(data.profile, tx)}</p>
            <div className="mt-3">
              <Button size="sm" variant="secondary" icon="tune" onClick={onChangeDetails}>
                {tx.t('setup.change')}
              </Button>
            </div>
          </div>
        </Row>

        <Row title={tx.t('settings.sections')} body={tx.t('settings.sectionsBody')}>
          <div className="flex flex-wrap gap-2">
            {/* The cycle is not offered to a man — the setup does not ask him either. */}
            {SECTION_CHOICES.filter(
              (c) => c.section !== 'cycle' || data.profile.sex !== 'male',
            ).map(({ section, label }) => (
              <Chip
                key={section}
                on={sections[section]}
                label={tx.t(label)}
                onClick={() => toggleSection(section)}
              />
            ))}
          </div>
        </Row>

        <Row title={tx.t('settings.appearance')} body={tx.t('settings.appearanceBody')}>
          <div className="max-w-[360px]">
            <Segmented
              label={tx.t('settings.appearance')}
              value={themeMode}
              onChange={setThemeMode}
              options={[
                { value: 'light', label: tx.t('settings.light') },
                { value: 'dark', label: tx.t('settings.dark') },
                { value: 'system', label: tx.t('settings.system') },
              ]}
            />
          </div>
        </Row>

          <>
              <div>
                <p className="font-ui text-label uppercase text-ink-3 mb-2">
                </p>
                <Select
                  icon="location_on"
                />
              </div>
            </Row>

              <div className="max-w-[240px]">
                <Segmented
                  onChange={(v) => setRemind(v === 'on')}
                  options={[
                    { value: 'on', label: tx.t('common.on') },
                    { value: 'off', label: tx.t('common.off') },
                  ]}
                />
              </div>
            </Row>
          </>
        ) : null}

        {sections.gym ? (
          <Row title={tx.t('kcal.title')} body={tx.t('settings.caloriesBody')}>
            <div className="grid grid-cols-2 gap-x-4">
              <div className="min-w-0">
                <p className="font-ui text-label uppercase text-ink-3 mb-2">
                  {tx.t('settings.eat')}
                </p>
                <Stepper
                  label={tx.t('settings.eatLabel')}
                  value={goals.eat}
                  step={50}
                  min={EAT_LIMITS.min}
                  max={EAT_LIMITS.max}
                  unit="kcal"
                  onChange={(eat) => setGoals({ eat })}
                />
              </div>
              <div className="min-w-0">
                <p className="font-ui text-label uppercase text-ink-3 mb-2">
                  {tx.t('settings.burn')}
                </p>
                <Stepper
                  label={tx.t('settings.burnLabel')}
                  value={goals.burn}
                  step={50}
                  min={BURN_LIMITS.min}
                  max={BURN_LIMITS.max}
                  unit="kcal"
                  onChange={(burn) => setGoals({ burn })}
                />
              </div>
            </div>
          </Row>
        ) : null}

        {sections.study ? (
          <Row title={tx.t('timer.label')} body={tx.t('settings.timerBody', { n: timer.interval })}>
            <div className="space-y-5">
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

              <div className="min-w-0">
                <p className="font-ui text-label uppercase text-ink-3 mb-2">
                  {tx.t('settings.autoBreaks')}
                </p>
                <Segmented
                  label={tx.t('settings.autoBreaks')}
                  value={timer.autoStartBreaks ? 'on' : 'off'}
                  onChange={(v) => edit({ autoStartBreaks: v === 'on' })}
                  options={[
                    { value: 'on', label: tx.t('common.on') },
                    { value: 'off', label: tx.t('common.off') },
                  ]}
                />
                <p className="mt-2 text-meta text-ink-4">{tx.t('settings.autoBreaksHint')}</p>
              </div>
            </div>
          </Row>
        ) : null}

        {dir ? (
          <Row title={tx.t('settings.data')} body={tx.t('settings.dataBody')}>
            <p className="font-mono text-meta text-ink-2 break-all">{dir}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon="folder_open"
                onClick={() => void openFolder('data')}
              >
                {tx.t('settings.openFolder')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon="download"
                onClick={() => {
                  void exportRecord().then((path) =>
                    path
                      ? toast.done(tx.t('settings.exported'))
                      : toast.fail(tx.t('settings.exportFailed')),
                  );
                }}
              >
                {tx.t('settings.export')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon="history"
                aria-expanded={copies !== null}
                onClick={() => {
                  if (copies) setCopies(null);
                  else void listCopies().then(setCopies);
                }}
              >
                {tx.t('settings.restoreFrom')}
              </Button>
            </div>
            <AutoHeight>
              {copies ? (
                copies.length ? (
                  <ul className="mt-4 divide-y divide-hairline max-h-[280px] overflow-y-auto">
                    {copies.map((c) => (
                      <li key={`${c.folder}/${c.name}`} className="flex items-center gap-3 py-2">
                        <span className="min-w-0 flex-1 text-body-sm text-ink truncate">
                          {copyLabel(c, tx)}
                        </span>
                        <span className="figure text-meta text-ink-3 shrink-0">
                          {Math.max(1, Math.round(c.bytes / 1024))} KB
                        </span>
                        <ConfirmButton
                          size="sm"
                          icon="restore"
                          label={tx.t('settings.restoreNamed', { name: copyLabel(c, tx) })}
                          confirm={tx.t('settings.restore')}
                          onConfirm={() => {
                            // On success the app starts again on the restored record.
                            void restoreRecord(c).then((ok) => {
                              if (!ok) toast.fail(tx.t('settings.restoreFailed'));
                            });
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-body-sm text-ink-3">{tx.t('settings.noCopies')}</p>
                )
              ) : null}
            </AutoHeight>
          </Row>
        ) : null}

        {archived.length ? (
          <Row title={tx.t('settings.archived')} body={tx.t('settings.archivedBody')}>
            <ul className="divide-y divide-hairline">
              {archived.map((h) => (
                <li key={h.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 text-body-sm text-ink truncate">{h.name}</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="unarchive"
                    onClick={() => {
                      setArchived(h.id, false);
                      toast.done(tx.t('settings.restored', { name: h.name }));
                    }}
                  >
                    {tx.t('settings.restore')}
                  </Button>
                  <ConfirmButton
                    size="sm"
                    icon="delete"
                    label={tx.t('workout.deleteNamed', { name: h.name })}
                    confirm={tx.t('common.delete')}
                    onConfirm={() => {
                      removeHabit(h.id);
                      toast(tx.t('app.habitDeleted', { name: h.name }), 'neutral', 'delete');
                    }}
                  />
                </li>
              ))}
            </ul>
          </Row>
        ) : null}

        <Row
          title={tx.t('settings.sample')}
          body={
            !data.sample
              ? tx.t('settings.sampleOff')
              : stashed
                ? tx.t('settings.sampleOn')
                : dir
                  ? tx.t('settings.sampleNoStash')
                  : tx.t('settings.sampleNoStashWeb')
          }
        >
          {data.sample ? (
            stashed ? (
              <Button
                variant="primary"
                icon="restore"
                onClick={() => {
                  if (restoreData()) toast.done(tx.t('settings.dataBack'));
                  else toast.fail(tx.t('settings.dataBackFailed'));
                }}
              >
                {tx.t('settings.restoreMine')}
              </Button>
            ) : (
              <ConfirmButton
                icon="delete_sweep"
                confirm={tx.t('settings.yesClear')}
                onConfirm={() => {
                  void clearSample().then((ok) =>
                    ok
                      ? toast(tx.t('settings.cleanStart'), 'neutral', 'delete_sweep')
                      : toast.fail(tx.t('settings.startOverFailed')),
                  );
                }}
              >
                {tx.t('settings.clearSample')}
              </ConfirmButton>
            )
          ) : (
            <ConfirmButton
              icon="dataset"
              confirm={tx.t('settings.replace')}
              onConfirm={() => {
                void loadSampleData().then((ok) => {
                  if (ok) toast.done(tx.t('settings.sampleLoaded'));
                  else toast.fail(tx.t('settings.sampleFailed'));
                });
              }}
            >
              {tx.t('settings.loadSample')}
            </ConfirmButton>
          )}
        </Row>

        <Row
          title={tx.t('settings.startOver')}
          body={dir ? tx.t('settings.startOverBody') : tx.t('settings.startOverBodyWeb')}
          danger
        >
          <ConfirmButton
            size="sm"
            icon="restart_alt"
            confirm={tx.t('settings.yesStartOver')}
            onConfirm={() => {
              void startOver().then((ok) => {
                if (!ok) {
                  toast.fail(tx.t('settings.startOverFailed'));
                  return;
                }
                onClose();
                toast(tx.t('settings.cleanStart'), 'neutral', 'restart_alt');
              });
            }}
          >
            {tx.t('settings.startOver')}
          </ConfirmButton>
        </Row>
      </div>
    </Panel>
  );
}

/** An on/off choice among several — a section. The tick says it is on. */
function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`pressable h-9 px-3.5 rounded flex items-center gap-1.5 font-ui text-button-sm ${
        on
          ? 'bg-action text-on-action hover:bg-action-hover'
          : 'bg-surface-sunken text-ink-2 hover:bg-surface-sunken-hover'
      }`}
    >
      <Icon name={on ? 'check' : 'add'} className="text-[15px]" />
      {label}
    </button>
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
