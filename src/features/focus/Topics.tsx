import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Fold } from '../../components/ui/Fold';
import { Icon } from '../../components/ui/Icon';
import { bandOf, scaleColor } from '../../domain/scale';
import { cleanName, nextStatus, subjectRatio, subjectsOf } from '../../domain/study';
import type { Topic } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

/**
 * What is being studied: subjects, and the topics under each.
 *
 * The list is the person's, not the day's: a topic stays, done or not, until it is removed
 * (the owner, October 2026). Finished ones used to drop off at midnight, and a list that
 * cleared itself was a list that could not be trusted to hold anything.
 *
 * A topic moves through three states by pressing its label — to study, studying, done.
 * The one Studying is the one the focus timer credits, as well as the day, so a subject
 * ends up knowing how long it actually took; one topic is studied at a time. (A separate
 * Focus switch on the right used to choose this, and next to the status it read as a
 * second, different idea — the owner had it removed.) A subject's bar is the ramp,
 * because finishing every topic in it is a goal.
 */
export function Topics() {
  const topics = useAppStore((s) => s.data.topics);
  const activeTopic = useAppStore((s) => s.data.activeTopic);
  const addTopic = useAppStore((s) => s.addTopic);
  const setTopicStatus = useAppStore((s) => s.setTopicStatus);
  const removeTopic = useAppStore((s) => s.removeTopic);
  const tx = useI18n();

  const shown = topics;
  const subjects = subjectsOf(shown);
  // On a fresh list, the subject last studied is still the likeliest one.
  const [subject, setSubject] = useState(
    () => subjects[0]?.name ?? cleanName(topics[topics.length - 1]?.subject ?? ''),
  );
  const [name, setName] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    addTopic(subject.trim() || tx.t('topics.general'), name);
    setName('');
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-label={tx.t('topics.title')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">{tx.t('topics.title')}</h2>
        <p className="text-meta text-ink-3">
          {tx.t('topics.doneCount', {
            done: shown.filter((t) => t.status === 'done').length,
            total: shown.length,
          })}
        </p>
      </div>

      <form
        onSubmit={submit}
        className="mt-5 grid gap-2.5 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)_auto]"
      >
        <TextInput
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={tx.t('topics.subjectPh')}
          aria-label={tx.t('topics.subject')}
          maxLength={32}
        />
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={tx.t('topics.topicPh')}
          aria-label={tx.t('topics.topic')}
          maxLength={60}
        />
        <Button type="submit" variant="primary" icon="add" disabled={!name.trim()}>
          {tx.t('topics.add')}
        </Button>
      </form>
      {/* Nothing here appears or goes in one frame (the owner: a topic added or removed
          used to land or vanish at once). The subject chips, a subject, a topic, and the
          empty line each open from nothing and fold back to nothing (`Fold`), so what is
          below moves with them, and the card grows and shrinks as they do. The spacing is
          padding inside each fold, never a margin between them, which would stay behind
          when a fold reached nought. */}
      <AnimatePresence initial={false}>
        {subjects.length > 1 ? (
          <Fold key="chips" className="pt-2.5">
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((s) => {
                const on = s.name.toLowerCase() === subject.trim().toLowerCase();
                return (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSubject(s.name)}
                    className={`pressable h-7 px-2.5 rounded font-ui text-button-sm ${
                      on
                        ? 'bg-action text-on-action'
                        : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </Fold>
        ) : null}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {subjects.length ? (
          <Fold key="list">
            <AnimatePresence initial={false}>
              {subjects.map((s) => {
                const ratio = subjectRatio(s);
                return (
                  <Fold key={s.name} className="pt-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h3 className="font-sans text-title-sm text-ink">{s.name}</h3>
                      <span className="text-meta text-ink-3">
                        {tx.t('topics.subjectLine', {
                          done: s.done,
                          total: s.topics.length,
                          band: tx.t(`scale.${bandOf(ratio)}`).toLowerCase(),
                          time: tx.duration(Math.round(s.minutes)),
                        })}
                      </span>
                      <div className="flex-1 min-w-[120px] h-[5px] rounded-sm bg-surface-sunken overflow-hidden">
                        <motion.div
                          className="h-full rounded-sm"
                          initial={false}
                          animate={{ width: `${ratio * 100}%`, backgroundColor: scaleColor(ratio) }}
                          transition={smooth}
                        />
                      </div>
                    </div>
                    <ul className="mt-2">
                      <AnimatePresence initial={false}>
                        {s.topics.map((t) => (
                          <TopicRow
                            key={t.id}
                            topic={t}
                            active={activeTopic === t.id}
                            onStatus={() => {
                              const next = nextStatus(t.status);
                              setTopicStatus(t.id, next);
                              if (next === 'doing')
                                toast.done(tx.t('topics.focusGoes', { name: t.name }));
                            }}
                            onRemove={() => removeTopic(t.id)}
                          />
                        ))}
                      </AnimatePresence>
                    </ul>
                  </Fold>
                );
              })}
            </AnimatePresence>
          </Fold>
        ) : (
          <Fold key="empty" className="pt-6">
            <p className="text-body-sm text-ink-4">{tx.t('topics.empty')}</p>
          </Fold>
        )}
      </AnimatePresence>
    </section>
  );
}

type TopicRowProps = {
  topic: Topic;
  /** The topic focus time goes to — the one being studied. */
  active: boolean;
  onStatus: () => void;
  onRemove: () => void;
};

/**
 * A topic. It opens in and folds out (`Fold`), and slides when its place in the list moves.
 * The row's padding and rule are on the inner box, so a folding row takes its rule with it.
 */
function TopicRow({ topic, active, onStatus, onRemove }: TopicRowProps) {
  const tx = useI18n();
  const done = topic.status === 'done';
  return (
    <Fold
      as="li"
      position
      outerClassName="group/row"
      className={`group flex items-center gap-3 py-2 border-b border-hairline group-last/row:border-0 ${
        active ? '-mx-3 px-3 rounded bg-surface-sunken border-transparent' : ''
      }`}
    >
      <motion.button
        type="button"
        onClick={onStatus}
        whileTap={{ scale: 0.95 }}
        transition={snappy}
        title={tx.t('topics.changeStatus')}
        className={`shrink-0 w-[92px] h-7 inline-flex items-center justify-center gap-1 rounded font-ui text-button-sm transition-colors duration-2 ease-out ${
          done
            ? 'bg-action text-on-action'
            : topic.status === 'doing'
              ? 'text-ink shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink))]'
              : 'bg-surface-sunken text-ink-3 hover:text-ink'
        }`}
      >
        {done ? <Icon name="check" className="text-[14px]" /> : null}
        {tx.t(`status.${topic.status}`)}
      </motion.button>
      <span
        className={`min-w-0 flex-1 truncate text-body-sm ${done ? 'text-ink-3 line-through decoration-ink-4' : 'text-ink'}`}
      >
        {topic.name}
      </span>
      <span className="figure text-num-sm text-ink-3 shrink-0">
        {topic.minutes >= 1 ? tx.duration(Math.round(topic.minutes)) : ''}
      </span>
      {/* Asks once: a topic carries the focus time spent on it. */}
      <ConfirmButton
        size="sm"
        icon="close"
        label={tx.t('topics.remove', { name: topic.name })}
        confirm={tx.t('common.remove')}
        onConfirm={onRemove}
        className="shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100"
      />
    </Fold>
  );
}
