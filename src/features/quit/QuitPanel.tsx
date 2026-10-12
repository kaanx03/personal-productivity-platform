import { useRef, useState } from 'react';
import { quitPhoto } from '../../assets/backgrounds';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Field, Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Stepper } from '../../components/ui/Stepper';
import { addDays, daysFrom, dkey, pkey, today as todayFn } from '../../domain/dates';
import { NAME_MAX } from '../../domain/profile';
import { COST_MAX, SINCE_MAX_DAYS, quitStats } from '../../domain/quit';
import { money, moneySign } from '../../domain/format';
import {
  CURRENCIES,
  QUIT_KINDS,
  type Currency,
  type Quit,
  type QuitKind,
} from '../../domain/types';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

/**
 * Adding something given up, or changing one. What it is is picked from photographs of
 * the common kinds, or typed (the owner's request, October 2026); a kind fills in the name,
 * which can still be changed. The day it stopped is counted back from today — "3 days
 * ago" — with the date it lands on said under it: a date picker would be the browser's
 * own, and a quit is almost always today or a few days back.
 *
 * Editing moves the current run only; the earlier runs are listed and kept as they were.
 */
export function QuitPanel({ quit, onClose }: { quit: Quit | null; onClose: () => void }) {
  const tx = useI18n();
  const addQuit = useAppStore((s) => s.addQuit);
  const updateQuit = useAppStore((s) => s.updateQuit);
  const removeQuit = useAppStore((s) => s.removeQuit);
  const setCurrency = useAppStore((s) => s.setCurrency);
  const [currency, setDraftCurrency] = useState<Currency>(useAppStore.getState().data.currency);
  const resets = useAppStore((s) => s.data.quitResets);
  const today = todayFn();
  const [kind, setKind] = useState<QuitKind | null>(quit?.kind ?? null);
  const [name, setName] = useState(quit?.name ?? '');
  const [ago, setAgo] = useState(quit ? Math.max(0, daysFrom(quit.since, dkey(today))) : 0);
  const [cost, setCost] = useState(quit?.dailyCost ?? 0);
  const [missing, setMissing] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const since = dkey(addDays(today, -ago));
  const runs = quit ? quitStats(quit, resets, today).runs : [];

  /** A kind picked: its name goes in, unless one of the person's own is already there. */
  function pick(next: QuitKind | null) {
    const kindName = (k: QuitKind | null) => (k ? tx.t(`quitKind.${k}`) : '');
    if (!name.trim() || name.trim() === kindName(kind)) setName(kindName(next));
    setKind(next);
    if (next === null) nameField.current?.focus();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    const draft = { name, since, dailyCost: cost || null, kind };
    setCurrency(currency);
    if (quit) {
      updateQuit(quit.id, draft);
      toast.done(tx.t('quit.savedToast'));
    } else {
      addQuit(draft);
      toast.done(tx.t('quit.added', { name: name.trim() }));
    }
    onClose();
  }

  return (
    <Panel
      title={quit ? tx.t('quit.editTitle') : tx.t('quit.add')}
      onClose={onClose}
      footer={
        <>
          {quit ? (
            <ConfirmButton
              className="mr-auto"
              onConfirm={() => {
                removeQuit(quit.id);
                toast(tx.t('app.habitDeleted', { name: quit.name }), 'neutral', 'delete');
                onClose();
              }}
            >
              {tx.t('common.delete')}
            </ConfirmButton>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            {tx.t('common.cancel')}
          </Button>
          <Button variant="primary" form="quit-form" type="submit">
            {quit ? tx.t('common.save') : tx.t('common.add')}
          </Button>
        </>
      }
    >
      <form id="quit-form" onSubmit={submit} className="space-y-7">
        <div>
          <p id="quit-kinds" className="font-ui text-label uppercase text-ink-3 mb-2">
            {tx.t('quit.kinds')}
          </p>
          <div role="radiogroup" aria-labelledby="quit-kinds" className="grid grid-cols-3 gap-2">
            {QUIT_KINDS.map((k) => (
              <KindTile
                key={k}
                on={kind === k}
                photo={quitPhoto(k)}
                label={tx.t(`quitKind.${k}`)}
                onClick={() => pick(k)}
              />
            ))}
            <KindTile
              on={kind === null && name.trim() !== ''}
              icon="edit"
              label={tx.t('quit.custom')}
              onClick={() => pick(null)}
            />
          </div>
        </div>

        <Field
          label={tx.t('quit.name')}
          error={missing && !name.trim() ? tx.t('habit.nameMissing') : undefined}
        >
          {(id, describedBy) => (
            <TextInput
              ref={nameField}
              id={id}
              aria-describedby={describedBy}
              value={name}
              maxLength={NAME_MAX}
              placeholder={tx.t('quit.namePh')}
              invalid={missing && !name.trim()}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>

        <div className="max-w-[280px]">
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('quit.stopped')}</p>
          <Stepper
            label={tx.t('quit.daysAgo')}
            value={ago}
            step={1}
            min={0}
            max={SINCE_MAX_DAYS}
            onChange={(v) => setAgo(Math.round(v))}
            format={(v) =>
              v === 0
                ? tx.t('common.today')
                : v === 1
                  ? tx.t('common.yesterday')
                  : tx.tn('quit.ago', v)
            }
            editUnit={tx.t('quit.agoUnit')}
          />
          <p className="mt-2 text-meta text-ink-4">
            {tx.t('quit.since', { date: tx.longDate(pkey(since)) })}
          </p>
        </div>

        <div className="max-w-[360px]">
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('quit.cost')}</p>
          <Stepper
            label={tx.t('quit.cost')}
            value={cost}
            step={1}
            min={0}
            max={COST_MAX}
            onChange={setCost}
            format={(v) => (v > 0 ? money(v, currency) : '–')}
            editUnit={moneySign(currency)}
          />
          <div className="mt-3">
            <Segmented
              label={tx.t('quit.currency')}
              value={currency}
              onChange={setDraftCurrency}
              options={CURRENCIES.map((c) => ({
                value: c,
                label: `${moneySign(c)} ${tx.t(`currency.${c}`)}`,
              }))}
            />
          </div>
          <p className="mt-2 text-meta text-ink-4">{tx.t('quit.costHint')}</p>
        </div>

        {runs.length ? (
          <div>
            <p className="font-ui text-label uppercase text-ink-3 mb-1">{tx.t('quit.runs')}</p>
            <ul className="divide-y divide-hairline">
              {runs.map((r) => (
                <li key={`${r.started}-${r.ended}`} className="flex items-baseline gap-3 py-2">
                  <span className="min-w-0 flex-1 text-body-sm text-ink-2">
                    {tx.t('quit.run', {
                      from: tx.shortDate(pkey(r.started).getTime()),
                      to: tx.shortDate(pkey(r.ended).getTime()),
                    })}
                  </span>
                  <span className="figure text-meta text-ink-3">{tx.tn('count.day', r.days)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </form>
    </Panel>
  );
}

/**
 * One kind: its photograph (320px, CLAUDE.md rule 14) with its name under it on
 * paper, so the name never sits on the picture. Picked, it takes the ink outline and a tick,
 * like the setup's answer cards; nothing shrinks.
 */
function KindTile({
  on,
  photo,
  icon,
  label,
  onClick,
}: {
  on: boolean;
  photo?: string;
  icon?: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`relative rounded-md p-1.5 pb-2 text-left transition-[background-color,box-shadow] duration-1 ease-out ${
        on
          ? 'bg-surface shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink))]'
          : 'bg-surface-sunken hover:bg-surface-sunken-hover'
      }`}
    >
      <span className="block aspect-[4/3] rounded overflow-hidden bg-surface-sunken-hover">
        {photo ? (
          <img src={photo} alt="" width={320} height={240} className="w-full h-full object-cover" />
        ) : (
          <span className="grid place-items-center w-full h-full text-ink-3">
            <Icon name={icon ?? 'add'} className="text-[22px]" />
          </span>
        )}
      </span>
      <span className="mt-1.5 block px-0.5 font-ui text-button-sm text-ink truncate">{label}</span>
      {on ? (
        <span className="absolute top-2.5 right-2.5 grid place-items-center w-5 h-5 rounded-full bg-action text-on-action">
          <Icon name="check" className="text-[14px]" />
        </span>
      ) : null}
    </button>
  );
}
