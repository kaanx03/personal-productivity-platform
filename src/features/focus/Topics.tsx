import { forwardRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { dkey, today as todayFn } from '../../domain/dates';
import { bandOf, scaleColor } from '../../domain/scale';
import { cleanName, nextStatus, subjectRatio, subjectsOf, topicsOn } from '../../domain/study';
import type { Topic } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

/**
 * What is being studied: subjects, and the topics under each.
 *
 * The list is the day's. A topic finished today stays until midnight and then drops off;
 * what is still open carries over (`topicsOn`). The page remounts when the date changes,
 * so no timer is needed — and nothing is deleted, the minutes are in the week already.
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

  const shown = topicsOn(topics, dkey(todayFn()));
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
      {subjects.length > 1 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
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
      ) : null}

      {subjects.length ? (
        <div className="mt-6 space-y-6">
          {subjects.map((s) => {
            const ratio = subjectRatio(s);
            return (
              <div key={s.name}>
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
                  <AnimatePresence initial={false} mode="popLayout">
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
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-6 text-body-sm text-ink-4">
          {topics.length ? tx.t('topics.emptyDone') : tx.t('topics.empty')}
        </p>
      )}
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

/** Forwards its ref: `AnimatePresence mode="popLayout"` measures the row it pops. */
const TopicRow = forwardRef<HTMLLIElement, TopicRowProps>(function TopicRow(
  { topic, active, onStatus, onRemove },
  ref,
) {
  const tx = useI18n();
  const done = topic.status === 'done';
  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 12 }}
      transition={smooth}
      className={`group flex items-center gap-3 py-2 border-b border-hairline last:border-0 ${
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
        className="shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100"
      />
    </motion.li>
  );
});
