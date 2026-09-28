import { forwardRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { dkey, today as todayFn } from '../../domain/dates';
import { formatDuration } from '../../domain/duration';
import { scaleColor, scaleLabel } from '../../domain/scale';
import {
  STATUS_LABEL,
  cleanName,
  nextStatus,
  subjectRatio,
  subjectsOf,
  topicsOn,
} from '../../domain/study';
import type { Topic } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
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
 * One topic at a time can be *on*: the focus timer credits its minutes there as well as
 * to the day, so a subject ends up knowing how long it actually took. A subject's bar is
 * the ramp, because finishing every topic in it is a goal.
 */
export function Topics() {
  const topics = useAppStore((s) => s.data.topics);
  const activeTopic = useAppStore((s) => s.data.activeTopic);
  const addTopic = useAppStore((s) => s.addTopic);
  const setTopicStatus = useAppStore((s) => s.setTopicStatus);
  const removeTopic = useAppStore((s) => s.removeTopic);
  const setActiveTopic = useAppStore((s) => s.setActiveTopic);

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
    addTopic(subject, name);
    setName('');
  }

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Topics">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Topics</h2>
        <p className="text-meta text-ink-3">
          {shown.filter((t) => t.status === 'done').length} of {shown.length} done
        </p>
      </div>

      <form
        onSubmit={submit}
        className="mt-5 grid gap-2.5 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)_auto]"
      >
        <TextInput
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject, e.g. Java"
          aria-label="Subject"
          maxLength={32}
        />
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Topic, e.g. Generics"
          aria-label="Topic"
          maxLength={60}
        />
        <Button type="submit" variant="primary" icon="add" disabled={!name.trim()}>
          Add topic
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
                    {s.done} of {s.topics.length} · {scaleLabel(ratio).toLowerCase()} ·{' '}
                    {formatDuration(Math.round(s.minutes))}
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
                        onStatus={() => setTopicStatus(t.id, nextStatus(t.status))}
                        onFocus={() => {
                          const on = activeTopic === t.id;
                          setActiveTopic(on ? null : t.id);
                          if (!on) toast.done(`Focus time now goes to ${t.name}.`);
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
          {topics.length
            ? 'Nothing on the list. Finished topics clear at midnight.'
            : 'No topics yet. Add a subject and the first thing to learn in it.'}
        </p>
      )}
    </section>
  );
}

type TopicRowProps = {
  topic: Topic;
  active: boolean;
  onStatus: () => void;
  onFocus: () => void;
  onRemove: () => void;
};

/** Forwards its ref: `AnimatePresence mode="popLayout"` measures the row it pops. */
const TopicRow = forwardRef<HTMLLIElement, TopicRowProps>(function TopicRow(
  { topic, active, onStatus, onFocus, onRemove },
  ref,
) {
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
        title="Change status"
        className={`shrink-0 w-[92px] h-7 inline-flex items-center justify-center gap-1 rounded font-ui text-button-sm transition-colors duration-2 ease-out ${
          done
            ? 'bg-action text-on-action'
            : topic.status === 'doing'
              ? 'text-ink shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink))]'
              : 'bg-surface-sunken text-ink-3 hover:text-ink'
        }`}
      >
        {done ? <Icon name="check" className="text-[14px]" /> : null}
        {STATUS_LABEL[topic.status]}
      </motion.button>
      <span
        className={`min-w-0 flex-1 truncate text-body-sm ${done ? 'text-ink-3 line-through decoration-ink-4' : 'text-ink'}`}
      >
        {topic.name}
      </span>
      <span className="figure text-num-sm text-ink-3 shrink-0">
        {topic.minutes >= 1 ? formatDuration(Math.round(topic.minutes)) : ''}
      </span>
      {done ? null : (
        <button
          type="button"
          onClick={onFocus}
          aria-pressed={active}
          title={active ? 'Stop crediting focus time here' : 'Credit focus time to this topic'}
          className={`pressable shrink-0 h-7 px-2 inline-flex items-center gap-1 rounded font-ui text-button-sm ${
            active ? 'text-ink' : 'text-ink-4 hover:text-ink hover:bg-action-soft'
          }`}
        >
          <Icon
            name={active ? 'radio_button_checked' : 'radio_button_unchecked'}
            className="text-[16px]"
          />
          {active ? 'On' : 'Focus'}
        </button>
      )}
      {/* Asks once: a topic carries the focus time spent on it. */}
      <ConfirmButton
        size="sm"
        icon="close"
        label={`Remove ${topic.name}`}
        confirm="Remove"
        onConfirm={onRemove}
        className="shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100"
      />
    </motion.li>
  );
});
