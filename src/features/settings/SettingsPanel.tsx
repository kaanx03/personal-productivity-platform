import { useEffect, useState } from 'react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { SettingRow as Row } from '../../components/ui/SettingRow';
import { today as todayFn } from '../../domain/dates';
import { ageFrom } from '../../domain/plan';
import { NAME_MAX } from '../../domain/profile';
import type { Profile, Section } from '../../domain/types';
import { useI18n, type I18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { useThemeMode } from '../../lib/themePref';
import { dataDir } from '../../lib/platform';
import { toast } from '../../lib/toast';
import { clearSample, hasStash, restoreData } from '../../store/sample';
import { useAppStore } from '../../store/useAppStore';
import { isCloud } from '../../cloud/config';
import { AccountActions, TwoStepRow } from './AccountActions';
import { DangerZone } from './DangerZone';
import { DataSection } from './DataSection';
import { EncryptionRow } from './EncryptionRow';

const cloudOn = isCloud();

/** The sections Settings can turn off, in header order. */
const SECTION_CHOICES: { section: Section; label: MessageKey }[] = [
  { section: 'meditation', label: 'nav.meditation' },
  { section: 'study', label: 'nav.study' },
  { section: 'gym', label: 'nav.gym' },
  { section: 'calories', label: 'nav.calories' },
  { section: 'mood', label: 'nav.mood' },
  { section: 'cycle', label: 'nav.cycle' },
  { section: 'quit', label: 'nav.quit' },
];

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

/**
 * Settings is a panel, not a page: it is opened rarely. Rows and hairlines, and the only
 * coloured thing on it is the action that cannot be undone. Your data is the exception to
 * "no cards": its three actions are wide rows, the easiest thing here to find and press.
 *
 * **Only what is about the whole app** (the owner, October 2026): the person, the sections,
 * the look, and the record. Each page's own settings are on that page: how long to
 * sit on Meditation, the calorie goal on Calories, the timer and the Study background
 * on Study, the archived habits under the wall on Today.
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
  const setProfile = useAppStore((s) => s.setProfile);
  const setSections = useAppStore((s) => s.setSections);
  const { sections } = data;
  // Read on each render: restoring your own record removes the stash.
  const stashed = hasStash();
  // Where the database file is — only in the desktop app; a browser has no such folder.
  const [dir, setDir] = useState<string | null>(null);
  useEffect(() => {
    void dataDir().then(setDir);
  }, []);
  const themeMode = useThemeMode((s) => s.mode);
  const setThemeMode = useThemeMode((s) => s.set);
  // The fields keep what is typed, spaces and all; the stored name is tidied.
  const [firstDraft, setFirstDraft] = useState(() => data.profile.firstName);
  const [lastDraft, setLastDraft] = useState(() => data.profile.lastName);
  const tx = useI18n();

  const toggleSection = (section: Section) => setSections({ [section]: !sections[section] });

  return (
    <Panel title={tx.t('settings.title')} onClose={onClose}>
      <div className="space-y-0">
        <Row
          title={tx.t('settings.you')}
          body={tx.t(cloudOn ? 'settings.youBodyCloud' : 'settings.youBody')}
        >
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

        {/* Loading the sample was removed at the owner's request (October 2026). A record
            still showing it (loaded by an earlier version, or `?sample` in development)
            keeps its way back: your own record, or a clean one. */}
        {data.sample ? (
          <Row
            title={tx.t('settings.sample')}
            body={
              stashed
                ? tx.t('settings.sampleOn')
                : dir && !cloudOn
                  ? tx.t('settings.sampleNoStash')
                  : tx.t('settings.sampleNoStashWeb')
            }
          >
            {stashed ? (
              <Button
                variant="primary"
                icon="history"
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
            )}
          </Row>
        ) : null}

        {/* Near the end, at the owner's request: the desktop app's file and its copies (a
            browser in development has no file to keep). Connected, the record is the
            account's and nothing is kept on the device, so there is none of this (the owner
            had Your data taken out, October 2026). */}
        {!cloudOn && dir ? (
          <Row title={tx.t('settings.data')} body={tx.t('settings.dataBody')}>
            <DataSection dir={dir} />
          </Row>
        ) : null}

        {/* The account's own guards, before what removes it. */}
        {cloudOn ? <EncryptionRow /> : null}
        {cloudOn ? <TwoStepRow /> : null}

        <DangerZone desktop={dir !== null && !cloudOn} cloud={cloudOn} onDone={onClose} />

        {/* Signing out is the very last thing, under the Danger zone (the owner, October
            2026, on the phone and the desktop alike). */}
        {cloudOn ? (
          <Row title={tx.t('cloud.account')} body={tx.t('cloud.accountBody')}>
            <AccountActions />
          </Row>
        ) : null}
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
